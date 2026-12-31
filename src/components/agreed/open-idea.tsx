"use client";

import { useState, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { IdeaModal, type IdeaModalProps } from "./idea-modal";

interface OpenIdeaProps extends Omit<IdeaModalProps, "onClose"> {
  /** Makes the whole card around it open the modal. That card must be positioned. */
  readonly coversCard?: boolean;
}

/** Opens the modal with the items of an idea. */
export function OpenIdea({ coversCard = false, ...idea }: OpenIdeaProps): ReactElement {
  const { agreed: t } = useMessages();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={coversCard ? "absolute inset-0 cursor-pointer rounded-xl" : "btn-link"}
        aria-label={t.open(idea.idea.label)}
        onClick={() => setIsOpen(true)}
      >
        {!coversCard && t.openShort}
      </button>
      {isOpen && <IdeaModal {...idea} onClose={() => setIsOpen(false)} />}
    </>
  );
}
