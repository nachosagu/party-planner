import type { ReactElement } from "react";
import { AppShell } from "@/components/app-shell";

export default function ModerationLayout({ children }: LayoutProps<"/[lang]/moderation">): ReactElement {
  return <AppShell>{children}</AppShell>;
}
