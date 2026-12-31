// The Feedback menu item: a mail to us carrying what we need to debug, including the open card.
// With the native composer the diagnostics and the card are attachments; without it (the web, or a phone
// with no mail account) they are in the body of a mailto: link. See DESIGN.md "Feedback".
// Also the recovery page's mail, which carries a database the app can't read (sendUnreadableFile).
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { MailComposer, type MailAttachment } from '@capawesome/capacitor-mail-composer';
import { serializeForExport } from '../db/database';
import { store } from '../db/store';
import type { Race } from '../models/race';
import { getRunMode } from '../platform';
import { alertDialog } from './dialogs.svelte';
import { mail } from './mail.svelte';
import { resetCacheFolder } from './share/cacheFile';
import { scoreCardFileName } from './share/scoreCardFileName';
import { shareFile } from './share/shareImage';

export const FEEDBACK_EMAIL = 'scorecard@photagonist.com';

export interface FeedbackInfo {
  runMode: string;
  platform: string;
  userAgent: string;
  /** Native only: the web build has no version. */
  appVersion?: string;
}

export function baseFeedbackInfo(): FeedbackInfo {
  return {
    runMode: getRunMode(),
    platform: Capacitor.getPlatform(),
    userAgent: navigator.userAgent,
  };
}

export async function getFeedbackInfo(): Promise<FeedbackInfo> {
  const info = baseFeedbackInfo();
  if (!Capacitor.isNativePlatform()) {
    return info;
  }
  try {
    const { version, build } = await CapApp.getInfo();
    return { ...info, appVersion: `${version} (${build})` };
  } catch (error) {
    console.warn('could not read the app version', error);
    return info;
  }
}

const SUBJECT = 'Enduro Score Cards feedback';

function mailto(body: string): string {
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(SUBJECT)}&body=${encodeURIComponent(body)}`;
}

function diagnosticFields(info: FeedbackInfo): string[] {
  return [
    `Run mode: ${info.runMode}`,
    `Platform: ${info.platform}`,
    ...(info.appVersion ? [`App version: ${info.appVersion}`] : []),
    `User agent: ${info.userAgent}`,
  ];
}

function diagnosticsLines(info: FeedbackInfo): string[] {
  return ['', '', '', '--- Please keep everything below this line ---', ...diagnosticFields(info)];
}

/** A mailto: link. The card goes in as the database stores it, so `unwrapDB` can load it. */
export function feedbackHref(info: FeedbackInfo, race: Race): string {
  return mailto([...diagnosticsLines(info), '', serializeForExport([race])].join('\r\n'));
}

/** Feedback from Home and About: diagnostics, but no card. */
export function contactHref(info: FeedbackInfo): string {
  return mailto(diagnosticsLines(info).join('\r\n'));
}

function utf8Base64(text: string): string {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/**
 * The text attachments of a composer mail: the diagnostics, and with a card, the card as the database
 * stores it (so `unwrapDB` can load it). The images are made by the caller, which has the canvas and the photo.
 */
export function feedbackAttachments(info: FeedbackInfo, race?: Race): MailAttachment[] {
  return [
    { name: 'diagnostics.txt', data: utf8Base64(diagnosticFields(info).join('\n') + '\n') },
    ...(race
      ? [{ name: scoreCardFileName(race, 'json'), data: utf8Base64(serializeForExport([race])) }]
      : []),
  ];
}

let composing = false;

/** Opens the native composer with an empty body. Throws if it can't. */
async function compose(attachments: MailAttachment[]): Promise<void> {
  // A double tap must not stack two composers.
  if (composing) {
    return;
  }
  composing = true;
  try {
    await MailComposer.composeMail({
      to: [FEEDBACK_EMAIL],
      subject: SUBJECT,
      body: '',
      attachments,
    });
  } finally {
    composing = false;
  }
}

/**
 * Opens the native composer with the attachments and an empty body. If it can't (a plugin error), `fallback`,
 * the mailto: link for the same feedback, opens instead, so the feedback can still be sent.
 */
export async function composeFeedback(
  attachments: MailAttachment[],
  fallback: string,
): Promise<void> {
  try {
    await compose(attachments);
  } catch (error) {
    console.warn('the mail composer failed, falling back to mailto:', error);
    window.location.href = fallback;
  }
}

/** Feedback from Home and About through the composer: the diagnostics, no card. */
export function composeContact(info: FeedbackInfo): Promise<void> {
  return composeFeedback(feedbackAttachments(info), contactHref(info));
}

/**
 * Native only: sends us a database the app can't read, as it is on disk. If the composer can't be used,
 * the share sheet opens instead, since a mailto: link can't carry a file. Never throws.
 */
export async function sendUnreadableFile(): Promise<void> {
  const info = await getFeedbackInfo();
  let uri: string;
  try {
    await resetCacheFolder('mail');
    uri = await store.copyToCache('mail/races.json');
  } catch (error) {
    console.warn('could not copy the database', error);
    await alertDialog({
      title: "Couldn't attach the file",
      message: 'The file could not be copied. You can still email us about the problem.',
    });
    if (mail.canCompose) {
      await composeContact(info);
    } else {
      window.location.href = contactHref(info);
    }
    return;
  }
  if (mail.canCompose) {
    try {
      await compose([...feedbackAttachments(info), { path: uri }]);
      return;
    } catch (error) {
      console.warn('the mail composer failed, falling back to the share sheet', error);
    }
  }
  try {
    await shareFile(uri, SUBJECT);
  } catch (error) {
    console.warn('could not share the database', error);
    await alertDialog({ title: 'Share failed', message: 'The file could not be shared.' });
  }
}
