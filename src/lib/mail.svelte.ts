// Whether Feedback can open the native mail composer (and so carry attachments). Where it can't, Feedback
// is a mailto: link, as before: it is never greyed out. See DESIGN.md "Feedback".
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { MailComposer } from '@capawesome/capacitor-mail-composer';

export const mail = $state({ canCompose: false });

async function refresh(): Promise<void> {
  try {
    mail.canCompose = (await MailComposer.canComposeMail()).canCompose;
  } catch (error) {
    console.warn('could not ask whether mail can be composed', error);
    mail.canCompose = false;
  }
}

/**
 * Native only: the web has no attachments, so it keeps mailto:. iOS answers true only with a Mail account
 * set up, so ask again when the app comes back to the front: the user may have just added one.
 */
export function initMail(): void {
  if (!Capacitor.isNativePlatform()) {
    return;
  }
  void refresh();
  void CapApp.addListener('resume', () => {
    void refresh();
  });
}
