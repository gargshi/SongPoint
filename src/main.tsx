import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const isNativeCapacitor = Boolean(
  (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
);

async function cleanupLegacyServiceWorkersAndCaches(reloadIfControlled: boolean): Promise<boolean> {
  if (!('serviceWorker' in navigator)) return false;

  const wasControlled = Boolean(navigator.serviceWorker.controller);
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    const hadRegistrations = registrations.length > 0;
    await Promise.all(registrations.map((reg) => reg.unregister()));

    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((key) => window.caches.delete(key)));
    }

    if (reloadIfControlled && (wasControlled || hadRegistrations)) {
      const guardKey = 'songpoint_native_sw_cleaned';
      try {
        if (!window.sessionStorage.getItem(guardKey)) {
          window.sessionStorage.setItem(guardKey, '1');
          window.location.replace(window.location.href);
          return true;
        }
      } catch {
        // Ignore sessionStorage restrictions
      }
    }
  } catch {
    // Ignore cleanup errors and continue booting app
  }
  return false;
}

function setupWebPwaServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;

  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);
  let hasTriggeredReload = false;

  if (hadControllerAtBoot) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (hasTriggeredReload) return;
      hasTriggeredReload = true;
      const guardKey = 'songpoint_pwa_sw_reloaded_at';
      try {
        const lastReload = Number(window.sessionStorage.getItem(guardKey) || '0');
        if (Date.now() - lastReload < 15000) return;
        window.sessionStorage.setItem(guardKey, String(Date.now()));
      } catch {
        // Proceed with reload even if sessionStorage is unavailable
      }
      window.location.reload();
    });
  }

  registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (registration) {
        void registration.update();
      }
    },
  });
}

async function bootstrap(): Promise<void> {
  if (isNativeCapacitor) {
    const reloading = await cleanupLegacyServiceWorkersAndCaches(true);
    if (reloading) return;
  } else {
    setupWebPwaServiceWorker();
  }

  createRoot(document.getElementById('root')!).render(<App />);
}

void bootstrap();
