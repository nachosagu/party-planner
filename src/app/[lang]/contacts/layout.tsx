import { AppShell } from "@/components/app-shell";

export default function ContactsLayout({ children }: LayoutProps<"/[lang]/contacts">) {
  return <AppShell>{children}</AppShell>;
}
