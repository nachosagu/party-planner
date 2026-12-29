"use client";

import { useRef, useState, type ReactElement } from "react";
import { removeAttachment } from "@/app/events/payment-actions";
import { useUploadAttachments } from "@/hooks/use-upload-attachments";
import { useMessages } from "@/i18n/client";
import { fileProblems } from "@/utils/file-problems";
import { FILE_TYPES, type Payment } from "@/utils/payments";
import { SubmitButton } from "../submit-button";
import { UploadStatus } from "./upload-status";

/** The files of a payment, with a button to add more. */
export function AttachmentList({ id, attachments }: Pick<Payment, "id" | "attachments">): ReactElement {
  const messages = useMessages();
  const { common, payments: t } = messages;
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<ReadonlyArray<string>>([]);
  const { mutate, isPending, data: failed = [] } = useUploadAttachments();

  const choose = (files: ReadonlyArray<File>): void => {
    const found = fileProblems(files, messages);
    setProblems(found);
    if (files.length > 0 && found.length === 0) mutate({ paymentId: id, files });
  };

  return (
    <div>
      {attachments.length > 0 && (
        <ul>
          {attachments.map((file) => (
            <li key={file.id} className="flex items-center justify-between gap-3">
              <a
                href={`/api/attachments/${file.id}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 min-w-11 items-center underline"
              >
                <span className="min-w-0 break-all">{file.name}</span>
              </a>
              <form action={removeAttachment.bind(null, file.id)}>
                <SubmitButton className="btn-link" aria-label={common.removeNamed(file.name)}>
                  {common.remove}
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        accept={FILE_TYPES.join(",")}
        aria-label={t.addFiles}
        onChange={(event) => {
          choose([...(event.target.files ?? [])]);
          // Otherwise choosing the same file again does nothing.
          event.target.value = "";
        }}
      />
      <button type="button" className="btn-link" disabled={isPending} onClick={() => input.current?.click()}>
        {t.addFiles}
      </button>
      {problems.length > 0 && (
        <p role="alert" className="break-words text-danger">
          {problems.join(" ")}
        </p>
      )}
      <UploadStatus isUploading={isPending} failed={failed} onRetry={() => mutate({ paymentId: id, files: failed })} />
    </div>
  );
}
