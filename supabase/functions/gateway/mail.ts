// Mail for Srjan. NOTHING IS SENT unless the secret MAIL_ENABLED is exactly "true". The owner approves go live separately.
// The provider is any service with a simple JSON email API. Set MAIL_API_URL, MAIL_API_KEY and MAIL_FROM.
export type Mail = { subject: string; text: string };

export async function mail(to: string, m: Mail, env: (name: string) => string | undefined, fetch: typeof globalThis.fetch): Promise<void> {
  if (!to) return;
  if (env('MAIL_ENABLED') !== 'true') { console.log('mail is switched off, nothing was sent'); return; }
  const url = env('MAIL_API_URL'), key = env('MAIL_API_KEY'), from = env('MAIL_FROM');
  if (!url || !key || !from) { console.error('mail is enabled but not configured'); return; }
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ from, to: [to], subject: m.subject, text: m.text }) });
    if (!r.ok) console.error('mail failed', r.status);
  } catch (e) { console.error('mail error', e instanceof Error ? e.name : ''); }
}

const sign = '\nSrjan\nThe Act of Creation';
export const tplApplicantReceived = (name: string, ref: string): Mail => ({
  subject: `Srjan: we received your application (${ref})`,
  text: `Dear ${name},\n\nThank you. Srjan has received your application. Your reference is ${ref}.\nOur team reviews every application before anything is published. We will write to you again when the review is complete.\nYou may ask us to remove your application at any time by replying to this email.\n${sign}`,
});
export const tplAdminAlert = (title: string, name: string, ref: string): Mail => ({
  subject: `Srjan: new application ${ref}`,
  text: `A new application is waiting for review.\n\nTitle: ${title}\nBy: ${name}\nReference: ${ref}\n\nOpen the admin page to review it.`,
});
export const tplEnquiryAdmin = (work: string, exhibition: string, name: string): Mail => ({
  subject: `Srjan: request for an introduction to ${work}`,
  text: `${name} asked for an introduction to the work "${work}" in the exhibition "${exhibition}".\nOpen the admin page to read the message and pass it on to the creator.`,
});
export const tplApproved = (name: string, title: string): Mail => ({
  subject: `Srjan: your exhibition "${title}" has been approved`,
  text: `Dear ${name},\n\nWe are pleased to tell you that your exhibition "${title}" has been approved and is now shown on Srjan.\nIf you would like anything changed or removed, reply to this email.\n${sign}`,
});
export const tplRejected = (name: string, title: string): Mail => ({
  subject: `Srjan: your application "${title}"`,
  text: `Dear ${name},\n\nThank you for applying. We are not able to show "${title}" on Srjan at this time. The pictures you uploaded have been deleted from our storage.\nYou are welcome to apply again.\n${sign}`,
});
