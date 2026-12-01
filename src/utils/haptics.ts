export type HapticType = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

function isNative(): boolean {
  try {
    const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    return Boolean(cap?.isNativePlatform?.());
  } catch {
    return false;
  }
}

export function triggerHaptic(type: HapticType = 'light'): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem('mds_disable_haptics') === 'true') return;
  } catch {
    return;
  }

  // Native haptics via Capacitor when running as an iOS/Android app.
  // window.Capacitor is injected by the native bridge only in the app.
  if (isNative()) {
    void import('@capacitor/haptics').then(async ({ Haptics, ImpactStyle, NotificationType }) => {
      try {
        switch (type) {
          case 'light':
            await Haptics.impact({ style: ImpactStyle.Light });
            break;
          case 'medium':
            await Haptics.impact({ style: ImpactStyle.Medium });
            break;
          case 'heavy':
            await Haptics.impact({ style: ImpactStyle.Heavy });
            break;
          case 'success':
            await Haptics.notification({ type: NotificationType.Success });
            break;
          case 'warning':
            await Haptics.notification({ type: NotificationType.Warning });
            break;
          case 'error':
            await Haptics.notification({ type: NotificationType.Error });
            break;
        }
      } catch {
        // Ignore haptic failures in the native shell.
      }
    }).catch(() => undefined);
    return;
  }

  // Web fallback: navigator.vibrate (Android Chrome / PWA).
  if (!('navigator' in window) || !navigator.vibrate) return;
  try {
    switch (type) {
      case 'light':
        navigator.vibrate(8);
        break;
      case 'medium':
        navigator.vibrate(18);
        break;
      case 'heavy':
        navigator.vibrate(35);
        break;
      case 'success':
        navigator.vibrate([10, 30, 15]);
        break;
      case 'warning':
        navigator.vibrate([20, 40, 20]);
        break;
      case 'error':
        navigator.vibrate([40, 60, 40]);
        break;
    }
  } catch {
    // Ignore environments where vibration is restricted
  }
}

export function setHapticsEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  if (enabled) {
    localStorage.removeItem('mds_disable_haptics');
  } else {
    localStorage.setItem('mds_disable_haptics', 'true');
  }
}
