import { createServer as createTcpServer, Server as TcpServer } from 'net';
import { createServer as createHttpServer, Server as HttpServer } from 'http';
import { AddressInfo } from 'net';
import {
  BuiltInEngine,
  ClamavEngine,
  CloudmersiveEngine,
  ScanUnavailableError,
  riskyPdfReason,
  scanEngineFromEnv,
} from '../../backend/src/organizations/document-scanner';

const pdf = (body: string) => Buffer.from(`%PDF-1.7\n${body}\n%%EOF`);

describe('built-in PDF check', () => {
  it('passes a plain PDF and images', () => {
    expect(riskyPdfReason(pdf('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj'))).toBeNull();
    expect(riskyPdfReason(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x2f, 0x4a, 0x53]))).toBeNull();
  });

  it('finds scripts, launch actions, attached files and media', () => {
    expect(riskyPdfReason(pdf('<< /S /JavaScript /JS (app.alert(1)) >>'))).toBe('scripts');
    expect(riskyPdfReason(pdf('<< /OpenAction << /S /Launch /F (cmd.exe) >> >>'))).toMatch(/opens other programs/);
    expect(riskyPdfReason(pdf('<< /Names << /EmbeddedFiles 5 0 R >> >>'))).toBe('attached files');
    expect(riskyPdfReason(pdf('<< /Type /RichMedia >>'))).toBe('embedded media');
  });

  it('sees through #xx escapes in names', () => {
    expect(riskyPdfReason(pdf('<< /S /J#61va#53cript >>'))).toBe('scripts');
    expect(riskyPdfReason(pdf('<< /S /#4C#61unch >>'))).toMatch(/opens other programs/);
  });

  it('does not trip on look-alike names', () => {
    expect(riskyPdfReason(pdf('<< /JavaScriptX 1 /LaunchPad 2 /JS 3 >>'))).toBeNull();
  });
});

describe('picking a scanner from settings', () => {
  it('uses ClamAV first, then Cloudmersive, else none', () => {
    expect(scanEngineFromEnv({ CLAMAV_HOST: 'clam', CLOUDMERSIVE_API_KEY: 'k' } as any)?.name).toBe('clamav');
    expect(scanEngineFromEnv({ CLOUDMERSIVE_API_KEY: 'k' } as any)?.name).toBe('cloudmersive');
    expect(scanEngineFromEnv({ CLOUDMERSIVE_API_KEY: '  ' } as any)?.name).toBe('built-in');
    expect(scanEngineFromEnv({} as any)?.name).toBe('built-in');
    expect(scanEngineFromEnv({ DOCUMENT_SCAN_REQUIRED: 'true' } as any)).toBeNull();
  });

  it('the built-in check passes plain files and blocks risky PDFs', async () => {
    const engine = new BuiltInEngine();
    await expect(engine.scan(pdf('<< /Type /Catalog >>'))).resolves.toEqual({ verdict: 'clean', engine: 'built-in' });
    await expect(engine.scan(pdf('<< /S /JavaScript >>'))).resolves.toMatchObject({ verdict: 'blocked', detail: 'The file contains scripts' });
  });
});

/** A stand-in clamd that reads one INSTREAM and answers like the real one. */
function fakeClamd(answer: (file: Buffer) => string | null): Promise<{ server: TcpServer; port: number; received: Buffer[] }> {
  const received: Buffer[] = [];
  const server = createTcpServer((sock) => {
    let buf = Buffer.alloc(0);
    sock.on('data', (d) => {
      buf = Buffer.concat([buf, d]);
      const cmd = 'zINSTREAM\0';
      if (buf.length < cmd.length) return;
      expect(buf.subarray(0, cmd.length).toString()).toBe(cmd);
      let i = cmd.length;
      const parts: Buffer[] = [];
      while (i + 4 <= buf.length) {
        const n = buf.readUInt32BE(i);
        if (n === 0) {
          const file = Buffer.concat(parts);
          received.push(file);
          const reply = answer(file);
          if (reply !== null) sock.end(`${reply}\0`);
          return;
        }
        if (i + 4 + n > buf.length) return;
        parts.push(buf.subarray(i + 4, i + 4 + n));
        i += 4 + n;
      }
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: (server.address() as AddressInfo).port, received })));
}

describe('ClamAV', () => {
  it('sends the whole file in chunks and reads a clean answer', async () => {
    const { server, port, received } = await fakeClamd(() => 'stream: OK');
    try {
      const big = Buffer.alloc(200 * 1024, 7);
      await expect(new ClamavEngine('127.0.0.1', port).scan(big)).resolves.toEqual({ verdict: 'clean', engine: 'clamav' });
      expect(received[0].equals(big)).toBe(true);
    } finally {
      server.close();
    }
  });

  it('blocks a file with a virus', async () => {
    const { server, port } = await fakeClamd(() => 'stream: Eicar-Test-Signature FOUND');
    try {
      await expect(new ClamavEngine('127.0.0.1', port).scan(Buffer.from('x'))).resolves.toEqual({
        verdict: 'blocked',
        engine: 'clamav',
        detail: 'Virus found: Eicar-Test-Signature',
      });
    } finally {
      server.close();
    }
  });

  it('treats errors, silence and a closed port as "could not scan"', async () => {
    const err = await fakeClamd(() => 'INSTREAM size limit exceeded. ERROR');
    const silent = await fakeClamd(() => null);
    try {
      await expect(new ClamavEngine('127.0.0.1', err.port).scan(Buffer.from('x'))).rejects.toBeInstanceOf(ScanUnavailableError);
      await expect(new ClamavEngine('127.0.0.1', silent.port, 300).scan(Buffer.from('x'))).rejects.toBeInstanceOf(ScanUnavailableError);
    } finally {
      err.server.close();
      silent.server.close();
    }
    await expect(new ClamavEngine('127.0.0.1', 1).scan(Buffer.from('x'))).rejects.toBeInstanceOf(ScanUnavailableError);
  });
});

describe('Cloudmersive', () => {
  let server: HttpServer;
  let base: string;
  let reply: { status: number; body: any };
  let lastHeaders: Record<string, any> = {};
  let lastBody = '';

  beforeAll(async () => {
    server = createHttpServer((req, res) => {
      lastHeaders = req.headers;
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        lastBody = Buffer.concat(chunks).toString('latin1');
        expect(req.url).toBe('/virus/scan/file/advanced');
        res.writeHead(reply.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(reply.body));
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => server.close());

  it('sends the file with the key and strict settings, and reads a clean answer', async () => {
    reply = { status: 200, body: { CleanResult: true, FoundViruses: null } };
    const engine = new CloudmersiveEngine('secret-key', base);
    await expect(engine.scan(Buffer.from('%PDF-1.4 hello'), 'cert.pdf')).resolves.toEqual({ verdict: 'clean', engine: 'cloudmersive' });
    expect(lastHeaders.apikey).toBe('secret-key');
    expect(lastHeaders.allowscripts).toBe('false');
    expect(lastHeaders.allowexecutables).toBe('false');
    expect(lastHeaders.restrictfiletypes).toBe('.pdf,.jpg,.jpeg,.png');
    expect(lastBody).toContain('name="inputFile"');
    expect(lastBody).toContain('%PDF-1.4 hello');
  });

  it('blocks viruses and risky content, saying why', async () => {
    const engine = new CloudmersiveEngine('k', base);
    reply = { status: 200, body: { CleanResult: false, FoundViruses: [{ FileName: 'a.pdf', VirusName: 'EICAR-Test' }] } };
    await expect(engine.scan(Buffer.from('x'), 'a.pdf')).resolves.toMatchObject({ verdict: 'blocked', detail: 'Virus found: EICAR-Test' });
    reply = { status: 200, body: { CleanResult: false, ContainsScript: true, ContainsPasswordProtectedFile: true } };
    await expect(engine.scan(Buffer.from('x'), 'a.pdf')).resolves.toMatchObject({
      verdict: 'blocked',
      detail: 'The file contains scripts, a password',
    });
  });

  it('a refused key, a limit or a broken answer leaves the file unscanned', async () => {
    const engine = new CloudmersiveEngine('k', base);
    for (const r of [{ status: 401, body: {} }, { status: 429, body: {} }, { status: 500, body: {} }, { status: 200, body: { odd: 1 } }]) {
      reply = r;
      await expect(engine.scan(Buffer.from('x'), 'a.pdf')).rejects.toBeInstanceOf(ScanUnavailableError);
    }
  });
});
