"use client";

import type { ReactElement } from "react";
import { useOrigin } from "@/hooks/use-origin";
import { useMessages } from "@/i18n/client";
import { whatsappLink } from "@/utils/whatsapp-link";
import { CopyLink } from "../copy-link";

interface InviteCollaboratorsProps {
  readonly title: string;
  /** The path of the link to join. */
  readonly path: string;
}

export function InviteCollaborators({ title, path }: InviteCollaboratorsProps): ReactElement {
  const { collaborators } = useMessages();
  const link = useOrigin() + path;
  return (
    <div className="grid gap-3 sm:flex">
      <a className="btn" href={whatsappLink(collaborators.message(title, link))} target="_blank" rel="noreferrer">
        {collaborators.whatsapp}
      </a>
      <CopyLink path={path} label={collaborators.copy} />
    </div>
  );
}
