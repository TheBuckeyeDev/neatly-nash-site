/** True inside the installed Neatly OS app. The browser copy is false. */
export function isNativeApp(): boolean {
  const phone = (globalThis as { __DAYBOOK_PHONE__?: boolean }).__DAYBOOK_PHONE__;
  if (phone) return true;
  const cap = (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}
