import { Capacitor } from '@capacitor/core';

/** Native-only setup: status bar, keyboard resize, splash screen. No-op on web. */
export async function initNative(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const { StatusBar, Style } = await import('@capacitor/status-bar');
    await StatusBar.setBackgroundColor({ color: '#090d16' }).catch(() => undefined);
    await StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
  } catch {
    // Status bar plugin unavailable -- continue without it.
  }
  try {
    const { Keyboard, KeyboardResize } = await import('@capacitor/keyboard');
    await Keyboard.setResizeMode({ mode: KeyboardResize.Body }).catch(() => undefined);
  } catch {
    // Keyboard plugin unavailable -- continue without it.
  }
  try {
    const { SplashScreen } = await import('@capacitor/splash-screen');
    await SplashScreen.hide().catch(() => undefined);
  } catch {
    // Splash screen already hidden or unavailable.
  }
}

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}
