"use client";

import { useState } from "react";

export function CopyLink({ path, label }: { path: string; label: string }) {
  const [text, setText] = useState(label);
  return (
    <button
      type="button"
      className="btn-secondary"
      aria-live="polite"
      onClick={async () => {
        const url = window.location.origin + path;
        try {
          await navigator.clipboard.writeText(url);
          setText("Copied");
          setTimeout(() => setText(label), 2000);
        } catch {
          window.prompt("Copy this link", url);
        }
      }}
    >
      {text}
    </button>
  );
}
