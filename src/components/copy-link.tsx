"use client";

import { useState } from "react";
import { useMessages } from "@/i18n/client";

export function CopyLink({ path, label }: { path: string; label: string }) {
  const { common } = useMessages();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary"
      aria-live="polite"
      onClick={async () => {
        const url = window.location.origin + path;
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt(common.copyThisLink, url);
        }
      }}
    >
      {copied ? common.copied : label}
    </button>
  );
}
