import { describe, expect, it } from 'vitest'
import { contactHref, feedbackHref, type FeedbackInfo } from '../../src/lib/feedback'
import type { Race } from '../../src/models/race'

const info: FeedbackInfo = { runMode: 'native', platform: 'ios', userAgent: 'UA/1', appVersion: '1.2 (34)' }
const race = {
  raceType: 'sprint', id: 'r1', name: 'Cowbell', createdAt: new Date('2026-11-06T17:12:57.128Z'), tests: [],
} as unknown as Race

const parse = (href: string) => {
  const url = new URL(href)
  return { to: url.pathname, subject: url.searchParams.get('subject'), body: url.searchParams.get('body') }
}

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
