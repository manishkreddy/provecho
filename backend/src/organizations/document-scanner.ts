import { Injectable, Logger } from '@nestjs/common';
import { connect } from 'net';

/**
 * Virus scanning for verification documents.
 *
 * Render's free plan has 512 MB of memory, and a ClamAV daemon needs over a
 * gigabyte for its virus list, so it can't run next to the API there. Two
 * scanners are supported, picked by environment variables:
 *
 *   CLAMAV_HOST (+ CLAMAV_PORT, default 3310)  a clamd you run somewhere else
 *   CLOUDMERSIVE_API_KEY                        Cloudmersive's scan API (free plan: 600 scans a month)
 *
 * ClamAV wins when both are set. With neither, the built-in check is used: it
 * accepts only real PDF/JPG/PNG files and refuses PDFs with scripts, launch
 * actions, attached files or embedded media, but it does not look for other
 * viruses. Set DOCUMENT_SCAN_REQUIRED=true to refuse to open any document
 * until a real scanner is set up instead.
 */

export type ScanVerdict = { verdict: 'clean' | 'blocked'; engine: string; detail?: string };

export interface ScanEngine {
  readonly name: string;
  scan(file: Buffer, fileName: string): Promise<ScanVerdict>;
}

/** A scan that could not finish (scanner down, key refused, timeout). The document stays pending. */
export class ScanUnavailableError extends Error {}

const short = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 280);

// ---------------------------------------------------------------- built-in PDF check

/** Decodes #xx escapes in PDF names, so /J#61vaScript is seen as /JavaScript. */
function decodePdfNames(text: string): string {
  return text.replace(/\/([^\s/<>\[\]()%{}]*)/g, (_m, name: string) =>
    '/' + name.replace(/#([0-9a-fA-F]{2})/g, (_x, hex: string) => String.fromCharCode(parseInt(hex, 16))),
  );
}

const RISKY_PDF_PARTS: Array<[RegExp, string]> = [
  // Only the long name: the two letters "/JS" turn up by chance in compressed image data.
  [/\/JavaScript(?![A-Za-z0-9])/, 'scripts'],
  [/\/Launch(?![A-Za-z0-9])/, 'a command that opens other programs'],
  [/\/EmbeddedFiles?(?![A-Za-z0-9])/, 'attached files'],
  [/\/RichMedia(?![A-Za-z0-9])/, 'embedded media'],
];

/**
 * Looks for the parts of a PDF that malware uses: scripts, launch actions and
 * attached files. A registration certificate or licence needs none of them.
 * Runs at upload, before any virus scanner, and needs no key. It only sees
 * what isn't packed inside compressed object streams, so it is a first filter,
 * not a replacement for a scanner.
 */
export function riskyPdfReason(file: Buffer): string | null {
  if (file.subarray(0, 5).toString('latin1') !== '%PDF-') return null;
  const text = decodePdfNames(file.toString('latin1'));
  for (const [pattern, what] of RISKY_PDF_PARTS) {
    if (pattern.test(text)) return what;
  }
  return null;
}

// ---------------------------------------------------------------- ClamAV (clamd INSTREAM)

export class ClamavEngine implements ScanEngine {
  readonly name = 'clamav';
  constructor(private readonly host: string, private readonly port = 3310, private readonly timeoutMs = 30_000) {}

  scan(file: Buffer): Promise<ScanVerdict> {
    return new Promise((resolve, reject) => {
      const socket = connect({ host: this.host, port: this.port });
      const chunks: Buffer[] = [];
      let settled = false;
      const finish = (fn: () => void) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        fn();
      };
      socket.setTimeout(this.timeoutMs, () => finish(() => reject(new ScanUnavailableError('ClamAV did not answer in time'))));
      socket.on('error', (err) => finish(() => reject(new ScanUnavailableError(`ClamAV: ${err.message}`))));
      socket.on('data', (d) => chunks.push(d));
      socket.on('end', () => finish(() => {
        const reply = Buffer.concat(chunks).toString('utf8').replace(/\0/g, '').trim();
        // "stream: OK" | "stream: Eicar-Test-Signature FOUND" | "INSTREAM size limit exceeded. ERROR"
        if (/:\s*OK$/.test(reply)) return resolve({ verdict: 'clean', engine: this.name });
        const found = reply.match(/:\s*(.+)\s+FOUND$/);
        if (found) return resolve({ verdict: 'blocked', engine: this.name, detail: short(`Virus found: ${found[1]}`) });
        reject(new ScanUnavailableError(short(`ClamAV error: ${reply || 'empty reply'}`)));
      }));
      socket.on('connect', () => {
        socket.write('zINSTREAM\0');
        const CHUNK = 64 * 1024;
        for (let i = 0; i < file.length; i += CHUNK) {
          const part = file.subarray(i, i + CHUNK);
          const len = Buffer.alloc(4);
          len.writeUInt32BE(part.length);
          socket.write(len);
          socket.write(part);
        }
        socket.write(Buffer.alloc(4)); // zero length = end of file
      });
    });
  }
}

// ---------------------------------------------------------------- Cloudmersive

const CLOUDMERSIVE_FLAGS: Array<[string, string]> = [
  ['ContainsExecutable', 'a program'],
  ['ContainsInvalidFile', 'a damaged or disguised file'],
  ['ContainsScript', 'scripts'],
  ['ContainsPasswordProtectedFile', 'a password'],
  ['ContainsRestrictedFileFormat', 'a file type that is not PDF, JPG or PNG'],
  ['ContainsMacros', 'macros'],
  ['ContainsXmlExternalEntities', 'unsafe XML'],
  ['ContainsInsecureDeserialization', 'unsafe data'],
  ['ContainsHtml', 'web page code'],
];

export class CloudmersiveEngine implements ScanEngine {
  readonly name = 'cloudmersive';
  constructor(
    private readonly apiKey: string,
    private readonly baseUrl = 'https://api.cloudmersive.com',
    private readonly timeoutMs = 45_000,
  ) {}

  async scan(file: Buffer, fileName: string): Promise<ScanVerdict> {
    const form = new FormData();
    form.append('inputFile', new Blob([new Uint8Array(file)]), fileName || 'document');
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl.replace(/\/$/, '')}/virus/scan/file/advanced`, {
        method: 'POST',
        headers: {
          Apikey: this.apiKey,
          allowExecutables: 'false',
          allowInvalidFiles: 'false',
          allowScripts: 'false',
          allowPasswordProtectedFiles: 'false',
          allowMacros: 'false',
          allowXmlExternalEntities: 'false',
          allowInsecureDeserialization: 'false',
          allowHtml: 'false',
          restrictFileTypes: '.pdf,.jpg,.jpeg,.png',
        },
        body: form,
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err: any) {
      throw new ScanUnavailableError(`Cloudmersive: ${err?.name === 'TimeoutError' ? 'no answer in time' : err?.message ?? err}`);
    }
    if (res.status === 401 || res.status === 403) throw new ScanUnavailableError('Cloudmersive refused the API key');
    if (res.status === 429) throw new ScanUnavailableError('Cloudmersive monthly or per-second limit reached');
    if (!res.ok) throw new ScanUnavailableError(`Cloudmersive answered ${res.status}`);
    const body: any = await res.json().catch(() => null);
    if (!body || typeof body.CleanResult !== 'boolean') throw new ScanUnavailableError('Cloudmersive sent an unreadable answer');
    if (body.CleanResult) return { verdict: 'clean', engine: this.name };

    const viruses: string[] = Array.isArray(body.FoundViruses)
      ? body.FoundViruses.map((v: any) => String(v?.VirusName ?? '')).filter(Boolean)
      : [];
    const flags = CLOUDMERSIVE_FLAGS.filter(([key]) => body[key] === true).map(([, what]) => what);
    const detail = viruses.length
      ? `Virus found: ${viruses.join(', ')}`
      : flags.length
        ? `The file contains ${flags.join(', ')}`
        : 'The file did not pass the virus check';
    return { verdict: 'blocked', engine: this.name, detail: short(detail) };
  }
}

// ---------------------------------------------------------------- built-in only

/** Used when no virus scanner is set up: the structural checks, no virus signatures. */
export class BuiltInEngine implements ScanEngine {
  readonly name = 'built-in';

  async scan(file: Buffer): Promise<ScanVerdict> {
    const risky = riskyPdfReason(file);
    if (risky) return { verdict: 'blocked', engine: this.name, detail: short(`The file contains ${risky}`) };
    return { verdict: 'clean', engine: this.name };
  }
}

// ---------------------------------------------------------------- picking one

export function scanEngineFromEnv(env: NodeJS.ProcessEnv = process.env): ScanEngine | null {
  const clamHost = env.CLAMAV_HOST?.trim();
  if (clamHost) {
    const port = Number(env.CLAMAV_PORT) || 3310;
    return new ClamavEngine(clamHost, port);
  }
  const key = env.CLOUDMERSIVE_API_KEY?.trim();
  if (key) return new CloudmersiveEngine(key, env.CLOUDMERSIVE_BASE_URL?.trim() || undefined);
  if (env.DOCUMENT_SCAN_REQUIRED === 'true') return null;
  return new BuiltInEngine();
}

@Injectable()
export class DocumentScanner {
  private readonly logger = new Logger(DocumentScanner.name);
  engine: ScanEngine | null = scanEngineFromEnv();

  get engineName(): string | null {
    return this.engine?.name ?? null;
  }

  /** Throws ScanUnavailableError when there is no scanner or it could not finish. */
  async scan(file: Buffer, fileName: string): Promise<ScanVerdict> {
    if (!this.engine) throw new ScanUnavailableError('No virus scanner is set up');
    const result = await this.engine.scan(file, fileName);
    if (result.verdict === 'blocked') this.logger.warn(`Blocked a document: ${result.detail}`);
    return result;
  }
}
