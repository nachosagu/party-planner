"use client";

import { useEffect, useRef, type ReactElement, type ReactNode } from "react";
import { useMessages } from "@/i18n/client";

interface ModalProps {
  /** Read by screen readers. */
  readonly label: string;
  readonly heading: string;
  /** What its button says. "Done" unless closing loses what was typed. */
  readonly closeLabel?: string;
  /** Called once it closes, with its button or the Esc key. */
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/** Opens as soon as it is rendered. It fills small screens, and closing it gives the focus back to what opened it. */
export function Modal({ label, heading, closeLabel, onClose, children }: ModalProps): ReactElement {
  const { common } = useMessages();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-y-auto overscroll-contain bg-background text-foreground backdrop:bg-black/50 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-xl sm:rounded-xl"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-background px-4 py-2">
        <h2 className="min-w-0 text-lg font-semibold break-words">{heading}</h2>
        <button type="button" className="btn-secondary shrink-0" onClick={() => dialog.current?.close()}>
          {closeLabel ?? common.done}
        </button>
      </div>
      <div className="p-4">{children}</div>
    </dialog>
  );
}
