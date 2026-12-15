import { ContactController, contactInbox, looksLikeSpam, renderContactEmail } from '../../backend/src/contact/contact.module';

const base = { name: 'Asha', email: 'asha@example.org', topic: 'donate', message: 'We have 40 meals every Friday.' };

describe('contact form', () => {
  it('flags bots by the hidden field or a too-fast send', () => {
    expect(looksLikeSpam({ website: 'http://spam' })).toBe(true);
    expect(looksLikeSpam({ elapsedMs: 500 })).toBe(true);
    expect(looksLikeSpam({ website: '', elapsedMs: 12_000 })).toBe(false);
    expect(looksLikeSpam({})).toBe(false);
  });

  it('sends to CONTACT_TO, falling back to the SMTP account', () => {
    expect(contactInbox({ CONTACT_TO: 'team@x.org', SMTP_USER: 'smtp@x.org' } as any)).toBe('team@x.org');
    expect(contactInbox({ SMTP_USER: 'smtp@x.org' } as any)).toBe('smtp@x.org');
    expect(contactInbox({} as any)).toBeNull();
  });

  it('escapes HTML and keeps the name on one line', () => {
    const m = renderContactEmail({ ...base, name: 'Eve\r\nBcc: x@y.z', message: '<script>hi</script>' });
    expect(m.subject).not.toMatch(/[\r\n]/);
    expect(m.html).toContain('&lt;script&gt;');
    expect(m.html).not.toContain('<script>');
  });

  it('emails the team with reply-to set to the visitor', async () => {
    const sent: any[] = [];
    const c = new ContactController();
    c.sender = { send: async (m) => void sent.push(m) };
    process.env.CONTACT_TO = 'team@x.org';
    await expect(c.send({ ...base, elapsedMs: 9000 })).resolves.toEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: 'team@x.org', replyTo: 'asha@example.org' });
    delete process.env.CONTACT_TO;
  });

  it('silently drops spam and refuses when email is not set up', async () => {
    const sent: any[] = [];
    const c = new ContactController();
    c.sender = { send: async (m) => void sent.push(m) };
    await expect(c.send({ ...base, website: 'bot' })).resolves.toEqual({ ok: true });
    expect(sent).toHaveLength(0);
    c.sender = null;
    await expect(c.send(base)).rejects.toThrow(/not available/);
  });
});
