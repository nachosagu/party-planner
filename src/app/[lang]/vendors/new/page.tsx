import type { Metadata } from "next";
import type { ReactElement } from "react";
import { NewVendor } from "@/components/vendors/new-vendor";
import { getMessages } from "@/i18n/server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getMessages()).vendors.form.title });

export default async function NewVendorPage(): Promise<ReactElement> {
  const { form } = (await getMessages()).vendors;
  return (
    <div className="max-w-xl">
      <h1 className="text-3xl font-bold">{form.title}</h1>
      <p className="mt-1 mb-6 text-muted">{form.intro}</p>
      <NewVendor />
    </div>
  );
}
