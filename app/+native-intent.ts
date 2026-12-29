/**
 * Stripe sends people back to jmn://donation-success or jmn://donation-cancel.
 * Those are not screens, so pass the result to the homepage, which checks it.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (/donation-success/i.test(path)) return '/?donationResult=success';
  if (/donation-cancel/i.test(path)) return '/?donationResult=cancel';
  return path;
}
