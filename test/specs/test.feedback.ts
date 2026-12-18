import { beforeEach, describe, expect, it, vi } from 'vitest'

const composeMail = vi.hoisted(() => vi.fn())
vi.mock('@capawesome/capacitor-mail-composer', () => ({ MailComposer: { composeMail } }))

import {
  composeContact,
  composeFeedback,
  contactHref,
  feedbackAttachments,
  feedbackHref,
  type FeedbackInfo,
} from '../../src/lib/feedback'
import type { Race } from '../../src/models/race'

const info: FeedbackInfo = { runMode: 'native', platform: 'ios', userAgent: 'UA/1', appVersion: '1.2 (34)' }
const race = {
  raceType: 'sprint', id: 'r1', name: 'Cowbell', raceDate: '2026-11-06', createdAt: new Date('2026-11-06T17:12:57.128Z'), tests: [],
} as unknown as Race

const parse = (href: string) => {
  const url = new URL(href)
  return { to: url.pathname, subject: url.searchParams.get('subject'), body: url.searchParams.get('body') }
}

const decode = (data: string) => new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)))

describe('feedback mails', () => {
  it('contact (Home and About) carries diagnostics and no card', () => {
    const { to, subject, body } = parse(contactHref(info))
    expect(to).toBe('scorecard@photagonist.com')
    expect(subject).toBe('Enduro Score Cards feedback')
    expect(body).toContain('Platform: ios')
    expect(body).toContain('App version: 1.2 (34)')
    expect(body).toContain('User agent: UA/1')
    expect(body).not.toContain('schemaVersion')
  })

  it('card feedback carries the card', () => {
    const { body } = parse(feedbackHref(info, race))
    expect(body).toContain('Run mode: native')
    expect(body).toContain('"schemaVersion"')
    expect(body).toContain('"name":"Cowbell"')
  })
})

describe('feedback attachments', () => {
  it('without a card, is the diagnostics alone', () => {
    const attachments = feedbackAttachments(info)
    expect(attachments.map((a) => a.name)).toEqual(['diagnostics.txt'])
    const text = decode(attachments[0]!.data!)
    expect(text).toContain('Run mode: native')
    expect(text).toContain('Platform: ios')
    expect(text).toContain('App version: 1.2 (34)')
    expect(text).toContain('User agent: UA/1')
    expect(text).not.toContain('Please keep everything below this line')
  })

  it('with a card, adds it as the database stores it', () => {
    const attachments = feedbackAttachments(info, race)
    expect(attachments.map((a) => a.name)).toEqual(['diagnostics.txt', 'Cowbell-2026-11-06.json'])
    const json = decode(attachments[1]!.data!)
    expect(JSON.parse(json).schemaVersion).toBeTypeOf('number')
    expect(json).toContain('"name":"Cowbell"')
  })

  it('keeps non-ASCII text intact', () => {
    const attachments = feedbackAttachments({ ...info, userAgent: 'Café ✓' })
    expect(decode(attachments[0]!.data!)).toContain('User agent: Café ✓')
  })
})

describe('composing feedback', () => {
  beforeEach(() => {
    composeMail.mockReset()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })

  it('sends to us with an empty body and the attachments', async () => {
    composeMail.mockResolvedValue({ status: 'unknown' })
    const attachments = [{ name: 'a.txt', data: 'YQ==' }, { path: 'file:///cache/mail/a.png' }]
    await composeFeedback(attachments, 'mailto:unused')
    expect(composeMail).toHaveBeenCalledWith({
      to: ['scorecard@photagonist.com'],
      subject: 'Enduro Score Cards feedback',
      body: '',
      attachments,
    })
  })

  it('Home and About send the diagnostics alone', async () => {
    composeMail.mockResolvedValue({ status: 'unknown' })
    await composeContact(info)
    expect(composeMail).toHaveBeenCalledOnce()
    expect(composeMail.mock.calls[0]![0].attachments.map((a: { name: string }) => a.name)).toEqual(['diagnostics.txt'])
  })

  it('opens the mailto: link instead when the composer fails', async () => {
    composeMail.mockRejectedValue(new Error('COMPOSE_FAILED'))
    const location = { href: '' }
    vi.stubGlobal('window', { location })
    try {
      await composeFeedback([], 'mailto:scorecard@photagonist.com?subject=x')
    } finally {
      vi.unstubAllGlobals()
    }
    expect(location.href).toBe('mailto:scorecard@photagonist.com?subject=x')
  })
})
