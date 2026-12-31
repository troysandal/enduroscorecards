import { beforeEach, describe, expect, it, vi } from 'vitest';

const composeMail = vi.hoisted(() => vi.fn());
vi.mock('@capawesome/capacitor-mail-composer', () => ({ MailComposer: { composeMail } }));

const store = vi.hoisted(() => ({ copyToCache: vi.fn() }));
vi.mock('../../src/db/store', () => ({ store }));
const resetCacheFolder = vi.hoisted(() => vi.fn());
vi.mock('../../src/lib/share/cacheFile', () => ({ resetCacheFolder }));
const shareFile = vi.hoisted(() => vi.fn());
vi.mock('../../src/lib/share/shareImage', () => ({ shareFile }));
const alertDialog = vi.hoisted(() => vi.fn());
vi.mock('../../src/lib/dialogs.svelte', () => ({ alertDialog }));

import {
  composeContact,
  composeFeedback,
  contactHref,
  feedbackAttachments,
  feedbackHref,
  sendUnreadableFile,
  type FeedbackInfo,
} from '../../src/lib/feedback';
import { mail } from '../../src/lib/mail.svelte';
import type { Race } from '../../src/models/race';

const info: FeedbackInfo = {
  runMode: 'native',
  platform: 'ios',
  userAgent: 'UA/1',
  appVersion: '1.2 (34)',
};
const race = {
  raceType: 'sprint',
  id: 'r1',
  name: 'Cowbell',
  raceDate: '2026-11-06',
  createdAt: new Date('2026-11-06T17:12:57.128Z'),
  tests: [],
} as unknown as Race;

const parse = (href: string) => {
  const url = new URL(href);
  return {
    to: url.pathname,
    subject: url.searchParams.get('subject'),
    body: url.searchParams.get('body'),
  };
};

const decode = (data: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));

describe('feedback mails', () => {
  it('contact (Home and About) carries diagnostics and no card', () => {
    const { to, subject, body } = parse(contactHref(info));
    expect(to).toBe('scorecard@photagonist.com');
    expect(subject).toBe('Enduro Score Cards feedback');
    expect(body).toContain('Platform: ios');
    expect(body).toContain('App version: 1.2 (34)');
    expect(body).toContain('User agent: UA/1');
    expect(body).not.toContain('schemaVersion');
  });

  it('card feedback carries the card', () => {
    const { body } = parse(feedbackHref(info, race));
    expect(body).toContain('Run mode: native');
    expect(body).toContain('"schemaVersion"');
    expect(body).toContain('"name":"Cowbell"');
  });
});

describe('feedback attachments', () => {
  it('without a card, is the diagnostics alone', () => {
    const attachments = feedbackAttachments(info);
    expect(attachments.map((a) => a.name)).toEqual(['diagnostics.txt']);
    const text = decode(attachments[0]!.data!);
    expect(text).toContain('Run mode: native');
    expect(text).toContain('Platform: ios');
    expect(text).toContain('App version: 1.2 (34)');
    expect(text).toContain('User agent: UA/1');
    expect(text).not.toContain('Please keep everything below this line');
  });

  it('with a card, adds it as the database stores it', () => {
    const attachments = feedbackAttachments(info, race);
    expect(attachments.map((a) => a.name)).toEqual(['diagnostics.txt', 'Cowbell-2026-11-06.json']);
    const json = decode(attachments[1]!.data!);
    expect(JSON.parse(json).schemaVersion).toBeTypeOf('number');
    expect(json).toContain('"name":"Cowbell"');
  });

  it('keeps non-ASCII text intact', () => {
    const attachments = feedbackAttachments({ ...info, userAgent: 'Café ✓' });
    expect(decode(attachments[0]!.data!)).toContain('User agent: Café ✓');
  });
});

describe('composing feedback', () => {
  beforeEach(() => {
    composeMail.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('sends to us with an empty body and the attachments', async () => {
    composeMail.mockResolvedValue({ status: 'unknown' });
    const attachments = [{ name: 'a.txt', data: 'YQ==' }, { path: 'file:///cache/mail/a.png' }];
    await composeFeedback(attachments, 'mailto:unused');
    expect(composeMail).toHaveBeenCalledWith({
      to: ['scorecard@photagonist.com'],
      subject: 'Enduro Score Cards feedback',
      body: '',
      attachments,
    });
  });

  it('Home and About send the diagnostics alone', async () => {
    composeMail.mockResolvedValue({ status: 'unknown' });
    await composeContact(info);
    expect(composeMail).toHaveBeenCalledOnce();
    expect(composeMail.mock.calls[0]![0].attachments.map((a: { name: string }) => a.name)).toEqual([
      'diagnostics.txt',
    ]);
  });

  it('opens the mailto: link instead when the composer fails', async () => {
    composeMail.mockRejectedValue(new Error('COMPOSE_FAILED'));
    const location = { href: '' };
    vi.stubGlobal('window', { location });
    try {
      await composeFeedback([], 'mailto:scorecard@photagonist.com?subject=x');
    } finally {
      vi.unstubAllGlobals();
    }
    expect(location.href).toBe('mailto:scorecard@photagonist.com?subject=x');
  });
});

describe('sending a database that cannot be read', () => {
  const URI = 'file:///cache/mail/races.json';

  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    composeMail.mockResolvedValue(undefined);
    store.copyToCache.mockResolvedValue(URI);
    mail.canCompose = true;
  });

  const attached = () =>
    composeMail.mock.calls[0]![0].attachments as { name?: string; path?: string }[];

  it('mails a copy of the file with the diagnostics', async () => {
    await sendUnreadableFile();

    expect(resetCacheFolder).toHaveBeenCalledWith('mail');
    expect(store.copyToCache).toHaveBeenCalledWith('mail/races.json');
    expect(attached().map((a) => a.path ?? a.name)).toEqual(['diagnostics.txt', URI]);
    expect(shareFile).not.toHaveBeenCalled();
    expect(alertDialog).not.toHaveBeenCalled();
  });

  it('opens the share sheet when the phone cannot compose mail', async () => {
    mail.canCompose = false;
    await sendUnreadableFile();

    expect(shareFile).toHaveBeenCalledExactlyOnceWith(URI, expect.any(String));
    expect(composeMail).not.toHaveBeenCalled();
  });

  it('opens the share sheet when the composer fails, so the file is not lost', async () => {
    composeMail.mockRejectedValue(new Error('x'));
    await sendUnreadableFile();

    expect(shareFile).toHaveBeenCalledExactlyOnceWith(URI, expect.any(String));
  });

  it('says so when the share sheet fails', async () => {
    mail.canCompose = false;
    shareFile.mockRejectedValue(new Error('x'));
    await sendUnreadableFile();

    expect(alertDialog).toHaveBeenCalledOnce();
  });

  it('says the file is missing, then mails the diagnostics alone, when it cannot be copied', async () => {
    store.copyToCache.mockRejectedValue(new Error('x'));
    await sendUnreadableFile();

    expect(alertDialog).toHaveBeenCalledOnce();
    expect(attached().map((a) => a.name)).toEqual(['diagnostics.txt']);
    expect(alertDialog.mock.invocationCallOrder[0]!).toBeLessThan(
      composeMail.mock.invocationCallOrder[0]!,
    );
  });
  it('falls back to the mailto: link when it cannot be copied and the phone cannot compose', async () => {
    mail.canCompose = false;
    store.copyToCache.mockRejectedValue(new Error('x'));
    const location = { href: '' };
    vi.stubGlobal('window', { location });
    try {
      await sendUnreadableFile();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(alertDialog).toHaveBeenCalledOnce();
    expect(location.href).toMatch(/^mailto:scorecard@photagonist\.com/);
    expect(shareFile).not.toHaveBeenCalled();
  });
});
