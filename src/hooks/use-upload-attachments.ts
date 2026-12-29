"use client";

import { useMutation, type UseMutationResult } from "@tanstack/react-query";
import { prepareUpload, saveAttachment } from "@/app/events/payment-actions";

export interface PaymentFiles {
  readonly paymentId: string;
  readonly files: ReadonlyArray<File>;
}

async function upload(paymentId: string, file: File): Promise<void> {
  const { id, url } = await prepareUpload(paymentId, file.type, file.size);
  const response = await fetch(url, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!response.ok) throw new Error(`Upload failed: ${response.status}`);
  await saveAttachment(paymentId, id, file.name);
}

/** Uploads files one by one and returns the ones that failed, so they can be tried again. */
export function useUploadAttachments(): UseMutationResult<ReadonlyArray<File>, Error, PaymentFiles> {
  return useMutation({
    mutationFn: async ({ paymentId, files }: PaymentFiles) => {
      const failed: File[] = [];
      for (const file of files) {
        try {
          await upload(paymentId, file);
        } catch (error) {
          console.error("Could not upload a file:", error);
          failed.push(file);
        }
      }
      return failed;
    },
  });
}
