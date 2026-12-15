import { Body, Controller, HttpCode, Logger, Module, Post, ServiceUnavailableException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsIn, IsNumber, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { EmailSender, smtpSender } from '../notifications/email.service';

export const CONTACT_TOPICS = ['general', 'donate', 'receive', 'volunteer', 'partnership', 'problem'] as const;

export class ContactDto {
  @IsString() @MinLength(2) @MaxLength(100) name!: string;
  @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @IsIn(CONTACT_TOPICS as unknown as string[]) topic?: string;
  @IsString() @MinLength(10) @MaxLength(3000) message!: string;
  /** Hidden field people never see. Bots that fill every box fill this one too. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
  /** Milliseconds the form was open before sending. Real people take more than a few seconds. */
  @IsOptional() @IsNumber() elapsedMs?: number;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
/** Strips line breaks so a name can't add extra email headers. */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

/** Where contact messages go: CONTACT_TO, else the SMTP account itself. */
export function contactInbox(env = process.env): string | null {
  return env.CONTACT_TO?.trim() || env.SMTP_USER?.trim() || null;
}

/** True when the message looks like a bot: hidden field filled, or sent too fast. */
export function looksLikeSpam(dto: Pick<ContactDto, 'website' | 'elapsedMs'>): boolean {
  if (dto.website && dto.website.trim() !== '') return true;
  if (typeof dto.elapsedMs === 'number' && dto.elapsedMs < 3000) return true;
  return false;
}

export function renderContactEmail(dto: ContactDto) {
  const name = oneLine(dto.name);
  const topic = dto.topic ?? 'general';
  const subject = `[Provecho contact] ${topic}: ${name}`.slice(0, 150);
  const text = `From: ${name} <${dto.email}>\nTopic: ${topic}\n\n${dto.message}\n\n--\nSent from the contact form. Reply to this email to answer ${name}.`;
  const html =
    `<div style="font-family:Arial,sans-serif;max-width:560px;color:#1c241f">` +
    `<p><b>From:</b> ${esc(name)} &lt;${esc(dto.email)}&gt;<br><b>Topic:</b> ${esc(topic)}</p>` +
    `<p style="white-space:pre-wrap;font-size:15px;line-height:1.5">${esc(dto.message)}</p>` +
    `<p style="font-size:12px;color:#5b665f">Sent from the Provecho contact form. Reply to this email to answer ${esc(name)}.</p></div>`;
  return { subject, text, html };
}

@ApiTags('contact')
@Controller('contact')
export class ContactController {
  private readonly logger = new Logger(ContactController.name);
  sender: EmailSender | null = smtpSender();

  /** Public: send a message to the Provecho team. At most 5 messages in 10 minutes from one address. */
  @Post()
  @HttpCode(202)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  async send(@Body() dto: ContactDto) {
    // Pretend a bot's message went through, so it has no reason to try again.
    if (looksLikeSpam(dto)) return { ok: true };
    const to = contactInbox();
    if (!this.sender || !to) throw new ServiceUnavailableException('The contact form is not available right now. Please email us instead.');
    try {
      await this.sender.send({ to, replyTo: dto.email, ...renderContactEmail(dto) });
    } catch (err: any) {
      this.logger.warn(`Contact email failed: ${err?.message ?? err}`);
      throw new ServiceUnavailableException('Your message could not be sent. Please try again or email us.');
    }
    return { ok: true };
  }
}

@Module({ controllers: [ContactController] })
export class ContactModule {}
