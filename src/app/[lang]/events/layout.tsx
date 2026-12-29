import { AppShell } from "@/components/app-shell";

export default function EventsLayout({ children }: LayoutProps<"/[lang]/events">) {
  return <AppShell>{children}</AppShell>;
}
