import { Suspense, type ReactElement } from "react";
import { AppShell } from "@/components/app-shell";
import { EventNav } from "@/components/event-nav";

type EventLayoutProps = LayoutProps<"/[lang]/events/[id]">;

export default function EventLayout({ children, params }: EventLayoutProps): ReactElement {
  return (
    <AppShell
      sidenav={
        <Suspense>
          <PartyNav params={params} />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}

async function PartyNav({ params }: Pick<EventLayoutProps, "params">): Promise<ReactElement> {
  const { id } = await params;
  return <EventNav eventId={id} />;
}
