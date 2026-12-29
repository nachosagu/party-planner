"use client";

import type { ReactElement } from "react";
import { useMessages } from "@/i18n/client";

interface UploadStatusProps {
  readonly isUploading: boolean;
  readonly failed: ReadonlyArray<File>;
  readonly onRetry: () => void;
}

export function UploadStatus({ isUploading, failed, onRetry }: UploadStatusProps): ReactElement | null {
  const { payments: t } = useMessages();
  if (isUploading) return <p role="status" className="py-2 text-sm text-muted">{t.uploading}</p>;
  if (failed.length === 0) return null;
  return (
    <div role="alert" className="py-2 text-danger">
      <p className="break-words">{t.notUploaded(failed.map((file) => file.name).join(", "))}</p>
      <button type="button" className="btn-secondary mt-2" onClick={onRetry}>
        {t.retry}
      </button>
    </div>
  );
}
