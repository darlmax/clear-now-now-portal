"use client";
import { useEffect, useState } from "react";
import { BASE_PATH } from "@/lib/links";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "cnn-install-dismissed";

/**
 * Registers the service worker and offers "Install the app" on phones: the browser's own
 * install prompt on Android and desktop Chrome or Edge, and short Add to Home Screen steps on
 * iPhone Safari. Hidden once installed, or for 30 days after "Not now".
 */
export function InstallApp() {
  const [evt, setEvt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register(`${BASE_PATH}/sw.js`, { scope: `${BASE_PATH}/` }).catch(() => {});
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const dismissed = Number(localStorage.getItem(KEY) || 0) > Date.now() - 30 * 86_400_000;
    const banner = !standalone && !dismissed && !window.location.pathname.endsWith("/app");
    const ua = navigator.userAgent;
    const iPhone = /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios|edgios/i.test(ua);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      // Kept for the "Get the app" page's own Install button.
      (window as unknown as { __cnnInstall?: Event }).__cnnInstall = e;
      window.dispatchEvent(new Event("cnn-install-ready"));
      if (banner) {
        setEvt(e as PromptEvent);
        setShow(true);
      }
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    const t =
      banner && iPhone
        ? setTimeout(() => {
            setIos(true);
            setShow(true);
          }, 1500)
        : undefined;
    const done = () => setShow(false);
    window.addEventListener("appinstalled", done);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", done);
      if (t) clearTimeout(t);
    };
  }, []);

  if (!show) return null;
  const close = () => {
    localStorage.setItem(KEY, String(Date.now()));
    setShow(false);
  };
  return (
    <div className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-navy p-3 text-white shadow-lg ring-1 ring-white/25 print:hidden" role="dialog" aria-label="Install the Clear Now Now app">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${BASE_PATH}/icon-192.png`} alt="" className="size-11 rounded-xl" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-extrabold">Get the Clear Now Now app</p>
        {ios ? (
          <p className="text-xs text-white/75">
            Tap Share, then &ldquo;Add to Home Screen&rdquo;.{" "}
            <a href={`${BASE_PATH}/app`} className="font-bold text-green-2 underline">
              Show me
            </a>
          </p>
        ) : <p className="text-xs text-white/75">Track your shipments from your home screen.</p>}
      </div>
      {!ios && evt && (
        <button
          className="rounded-xl bg-green px-3 py-2 text-sm font-bold"
          onClick={async () => {
            await evt.prompt();
            await evt.userChoice.catch(() => null);
            setShow(false);
          }}
        >
          Install
        </button>
      )}
      <button className="px-1 text-xs font-bold text-white/70" onClick={close} aria-label="Not now">
        Not now
      </button>
    </div>
  );
}
