"use client";

import { useEffect, useState } from "react";

const INSTALL_DISMISSED_KEY = "bd_bill_install_dismissed_v1";

export default function PwaControls() {
  const [isOffline, setIsOffline] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIosPopup, setShowIosPopup] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Standalone / already-installed check
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    setIsStandalone(standalone);

    const wasDismissed = window.localStorage.getItem(INSTALL_DISMISSED_KEY) === "1";
    setDismissed(wasDismissed);

    // 2. Offline status
    setIsOffline(!window.navigator.onLine);
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    // 3. Android/Desktop beforeinstallprompt + appinstalled
    const onBeforeInstall = (e) => {
      e.preventDefault();
      if (!standalone) {
        setInstallPrompt(e);
      }
    };
    const onAppInstalled = () => {
      setIsStandalone(true);
      setInstallPrompt(null);
      setShowIosPopup(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    // 4. iOS Safari popup (only if iOS Safari, not installed, and not dismissed)
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (isIos && isSafari && !standalone && !wasDismissed) {
      setShowIosPopup(true);
    }

    // 5. Register Service Worker & listen for updates
    let refreshing = false;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          if (reg.waiting) {
            setWaitingWorker(reg.waiting);
          }
          reg.addEventListener("updatefound", () => {
            const nextWorker = reg.installing;
            if (!nextWorker) return;
            nextWorker.addEventListener("statechange", () => {
              if (nextWorker.state === "installed" && navigator.serviceWorker.controller) {
                setWaitingWorker(nextWorker);
              }
            });
          });
        })
        .catch(() => {
          // Ignore SW registration errors in unsupported environments
        });

      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!refreshing) {
          refreshing = true;
          window.location.reload();
        }
      });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === "accepted") {
      setInstallPrompt(null);
      setIsStandalone(true);
    }
  };

  const handleDismissPopup = () => {
    setDismissed(true);
    setShowIosPopup(false);
    try {
      window.localStorage.setItem(INSTALL_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  const handleUpdateReload = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: "SKIP_WAITING" });
    }
  };

  const showInstallPopup = !isStandalone && !dismissed && (Boolean(installPrompt) || showIosPopup);

  return (
    <>
      {/* Offline Indicator Strip */}
      {isOffline && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs shadow-sm">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500" />
          <span className="font-medium text-slate-700">
            No internet — calculator still works offline
          </span>
        </div>
      )}

      {/* Responsive Install App Popup (Bottom sheet on phone, floating card on tablet/desktop) */}
      {showInstallPopup && (
        <div
          role="dialog"
          aria-label="Install Application"
          className="no-print fixed inset-x-3 bottom-20 z-50 mx-auto max-w-md rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xl ring-1 ring-slate-900/5 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-96 lg:bottom-6"
        >
          <div className="flex items-start gap-3">
            <img
              src="/logo.svg"
              alt="BD Bill Calc"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 rounded-xl shadow-sm"
            />
            <div className="flex-1">
              <h3 className="text-sm font-bold text-slate-900">Install BD Bill Calculator</h3>
              {installPrompt ? (
                <p className="mt-0.5 text-xs text-slate-600">
                  Add to your home screen for instant offline access—even in airplane mode.
                </p>
              ) : (
                <p className="mt-0.5 text-xs text-slate-600">
                  On iPhone/iPad: tap <strong>Share</strong> then{" "}
                  <strong>Add to Home Screen</strong> to install offline.
                </p>
              )}
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleDismissPopup}
              className="min-h-[44px] rounded-xl px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Not now
            </button>
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstall}
                className="min-h-[44px] rounded-xl bg-emerald-700 px-4 text-xs font-semibold text-white shadow-sm hover:bg-emerald-800"
              >
                Install App
              </button>
            )}
          </div>
        </div>
      )}

      {/* Update Available Toast */}
      {waitingWorker && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-4 z-40 flex items-center gap-3 rounded-xl border border-emerald-700 bg-slate-900 px-4 py-3 text-xs text-white shadow-lg sm:bottom-6"
        >
          <span>New version available</span>
          <button
            type="button"
            onClick={handleUpdateReload}
            className="min-h-[36px] rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
          >
            Refresh
          </button>
        </div>
      )}
    </>
  );
}
