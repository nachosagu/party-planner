import type { ReactElement } from "react";
import { leaveEvent, removeCollaborator } from "@/app/events/collaborator-actions";
import { getMessages } from "@/i18n/server";
import type { CollaboratorRow, EventRow } from "@/lib/database.types";
import { ConfirmDelete } from "../contacts/confirm-delete";
import { InviteCollaborators } from "./invite-collaborators";

interface CollaboratorListProps {
  readonly event: Pick<EventRow, "id" | "title" | "owner_id" | "collaborator_token">;
  readonly collaborators: ReadonlyArray<CollaboratorRow>;
  /** Who is looking at the party. */
  readonly userId: string;
}

export async function CollaboratorList({ event, collaborators, userId }: CollaboratorListProps): Promise<ReactElement> {
  const { common, collaborators: t } = await getMessages();
  const isOwner = event.owner_id === userId;
  return (
    <section aria-labelledby="collaborators-heading">
      <h2 id="collaborators-heading" className="text-xl font-semibold">
        {t.title}
      </h2>
      <ul aria-labelledby="collaborators-heading" className="mt-2 divide-y divide-line">
        <li className="flex min-h-11 items-center">
          {t.owner} {isOwner && t.you}
        </li>
        {collaborators.map(({ user_id, name }) => (
          <li key={user_id} className="flex min-h-11 items-center justify-between gap-3">
            <span className="min-w-0 break-words">
              {name} {user_id === userId && t.you}
            </span>
            {isOwner && (
              <ConfirmDelete
                action={removeCollaborator.bind(null, event.id, user_id)}
                question={t.confirmRemove(name)}
                label={common.removeNamed(name)}
              />
            )}
            {user_id === userId && (
              <ConfirmDelete
                action={leaveEvent.bind(null, event.id)}
                question={t.confirmLeave}
                label={t.leave}
                text={t.leave}
              />
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 mb-3 text-sm text-muted">{t.hint}</p>
      <InviteCollaborators title={event.title} path={`/join/${event.collaborator_token}`} />
    </section>
  );
}
