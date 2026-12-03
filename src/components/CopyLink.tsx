"use client";
import { useState } from "react";

export function CopyLink() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-ghost"
      onClick={async () => {
        const url = window.location.href.replace(/\?.*$/, "");
        if (navigator.share) await navigator.share({ title: "My Clear Now Now quote", url }).catch(() => {});
        else await navigator.clipboard.writeText(url);
        setDone(true);
      }}
    >
      {done ? "Link ready to share" : "Share this quote"}
    </button>
  );
}
