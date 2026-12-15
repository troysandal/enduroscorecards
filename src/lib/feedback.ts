// The Feedback menu item: a mail to us carrying what we need to debug, including the open card.
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { serializeForExport } from '../db/database'
import type { Race } from '../models/race'
import { getRunMode } from '../platform'

export const FEEDBACK_EMAIL = 'scorecard@photagonist.com'

export interface FeedbackInfo {
  runMode: string
  platform: string
  userAgent: string
  /** Native only: the web build has no version. */
  appVersion?: string
}

export function baseFeedbackInfo(): FeedbackInfo {
  return { runMode: getRunMode(), platform: Capacitor.getPlatform(), userAgent: navigator.userAgent }
}

export async function getFeedbackInfo(): Promise<FeedbackInfo> {
  const info = baseFeedbackInfo()
  if (!Capacitor.isNativePlatform()) return info
  try {
    const { version, build } = await CapApp.getInfo()
    return { ...info, appVersion: `${version} (${build})` }
  } catch (error) {
    console.warn('could not read the app version', error)
    return info
  }
}

/** A mailto: link. The card goes in as the database stores it, so `unwrapDB` can load it. */
export function feedbackHref(info: FeedbackInfo, race: Race): string {
  const body = [
    '',
    '',
    '',
    '--- Please keep everything below this line ---',
    `Run mode: ${info.runMode}`,
    `Platform: ${info.platform}`,
    ...(info.appVersion ? [`App version: ${info.appVersion}`] : []),
    `User agent: ${info.userAgent}`,
    '',
    serializeForExport([race]),
  ].join('\r\n')
  const subject = 'Enduro Score Cards feedback'
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
