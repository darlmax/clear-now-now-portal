"use client";
import { useState, useSyncExternalStore } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type W = Window & { __cnnInstall?: PromptEvent };

const subscribe = (cb: () => void) => {
  window.addEventListener("cnn-install-ready", cb);
  window.addEventListener("appinstalled", cb);
  return () => {
    window.removeEventListener("cnn-install-ready", cb);
    window.removeEventListener("appinstalled", cb);
  };
};
const snapshot = () => (window.matchMedia("(display-mode: standalone)").matches ? "standalone" : (window as W).__cnnInstall ? "ready" : "none");

/** One-tap install where the browser allows it (Android Chrome, desktop Chrome and Edge). */
export function InstallButton() {
  const status = useSyncExternalStore(subscribe, snapshot, () => "none");
  const [installed, setInstalled] = useState(false);
  if (status === "standalone") return <p className="rounded-xl bg-green/10 px-4 py-3 text-sm font-bold text-green">You&apos;re already using the app.</p>;
  if (installed) return <p className="rounded-xl bg-green/10 px-4 py-3 text-sm font-bold text-green">Installed. Look for the Clear Now Now icon on your home screen.</p>;
  if (status !== "ready") return null;
  return (
    <button
      className="btn-primary text-base"
      onClick={async () => {
        const e = (window as W).__cnnInstall;
        if (!e) return;
        await e.prompt();
        const r = await e.userChoice.catch(() => null);
        (window as W).__cnnInstall = undefined;
        window.dispatchEvent(new Event("cnn-install-ready"));
        if (r?.outcome === "accepted") setInstalled(true);
      }}
    >
      Install app
    </button>
  );
}
