import type { ReactElement } from "react";
import { AppShell } from "@/components/app-shell";

export default function VendorsLayout({ children }: LayoutProps<"/[lang]/vendors">): ReactElement {
  return <AppShell>{children}</AppShell>;
}
