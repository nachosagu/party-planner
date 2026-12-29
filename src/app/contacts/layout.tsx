import { AppShell } from "@/components/app-shell";

export default function ContactsLayout({ children }: LayoutProps<"/contacts">) {
  return <AppShell>{children}</AppShell>;
}
