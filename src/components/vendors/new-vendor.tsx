"use client";

import { useRouter } from "next/navigation";
import type { ReactElement } from "react";
import { useCreateVendor } from "@/hooks/use-create-vendor";
import { VendorForm } from "./vendor-form";

/** Saves a new vendor and opens its page. */
export function NewVendor(): ReactElement {
  const router = useRouter();
  const { mutateAsync } = useCreateVendor();
  return <VendorForm action={async (form) => router.push(`/vendors/${await mutateAsync(form)}`)} />;
}
