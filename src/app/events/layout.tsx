import { AppShell } from "@/components/app-shell";

export default function EventsLayout({ children }: LayoutProps<"/events">) {
  return <AppShell>{children}</AppShell>;
}
