import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { AppUpdate, AppUpdateAvailability } from "@capawesome/capacitor-app-update";
import { Badge } from "@capawesome/capacitor-badge";

/**
 * Native-Android-only wiring with no web equivalent, so none of this runs
 * outside the Capacitor Android build:
 *
 * - Hardware/gesture back button: Capacitor's default is to exit the app
 *   from any screen. Wire it to real back-navigation instead, using the
 *   `canGoBack` Capacitor itself reports on the event - it reflects the
 *   WebView's actual navigation stack (what `window.history` sees), which
 *   TanStack Router's browser history is built on top of. The router's own
 *   `history.canGoBack()` tracks a separate internal index that can drift
 *   from that real stack (e.g. after a hard reload resets it to zero while
 *   the WebView itself still has entries to go back to), so it isn't used
 *   here as the source of truth.
 * - Status bar: matched to the app's own light or dark chrome instead of
 *   the OS default - see setStatusBarTheme(), called by lib/theme.ts.
 * - Updates: a new version on Google Play is offered as soon as the app
 *   opens or comes back - see promptForUpdate().
 */
export function setupNativeAndroid(): void {
  if (Capacitor.getPlatform() !== "android") return;

  CapacitorApp.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) {
      // window.history.back(), not router.history.back(): TanStack's
      // history wrapper is a thin layer over the browser's own, and going
      // through the browser API directly keeps this in step with whatever
      // canGoBack actually measured.
      window.history.back();
    } else {
      CapacitorApp.exitApp();
    }
  });

  void promptForUpdate();
  CapacitorApp.addListener("resume", () => void promptForUpdate());
}

/** At most one Play check an hour when the app comes back; always on launch. */
const UPDATE_CHECK_EVERY_MS = 60 * 60 * 1000;
let lastUpdateCheck = 0;

/**
 * A newer version on Google Play: Play's own full-screen "Update available"
 * screen, the one other apps show, which downloads and restarts into the
 * new version. Closing it just asks again next time. Only an install from
 * Play can be updated this way - a sideloaded or debug build says no
 * update and nothing shows.
 */
async function promptForUpdate(): Promise<void> {
  const now = Date.now();
  if (now - lastUpdateCheck < UPDATE_CHECK_EVERY_MS) return;
  lastUpdateCheck = now;
  try {
    const info = await AppUpdate.getAppUpdateInfo();
    const ready =
      info.updateAvailability === AppUpdateAvailability.UPDATE_AVAILABLE ||
      // Started earlier and the app was closed mid-way: carry on.
      info.updateAvailability === AppUpdateAvailability.UPDATE_IN_PROGRESS;
    if (ready && info.immediateUpdateAllowed) await AppUpdate.performImmediateUpdate();
  } catch {
    // Not installed from Play, or Play unreachable: try again later.
  }
}

/**
 * Status bar to match the app's theme: dark icons on white in light mode,
 * light icons on the dark page colour in dark mode.
 */
export function setStatusBarTheme(dark: boolean): void {
  if (Capacitor.getPlatform() !== "android") return;
  StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
  StatusBar.setBackgroundColor({ color: dark ? "#0b1220" : "#ffffff" }).catch(() => {});
}

/**
 * Unread count on the launcher icon (the small red number, like Messenger).
 * Android has no badge API of its own, so the plugin uses each launcher's
 * vendor support (Samsung, Xiaomi, Huawei, OnePlus, ...); launchers with no
 * support simply ignore it. Zero clears the badge.
 */
export function setAppBadge(count: number): void {
  if (Capacitor.getPlatform() !== "android") return;
  const n = Math.max(0, Math.floor(count));
  Badge.isSupported()
    .then(({ isSupported }) => {
      if (!isSupported) return;
      return Badge.requestPermissions().then(() => (n > 0 ? Badge.set({ count: n }) : Badge.clear()));
    })
    .catch(() => {});
}
