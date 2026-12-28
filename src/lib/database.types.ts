// Mirrors supabase/migrations. Regenerate with `supabase gen types typescript`.
export type RsvpStatus = "pending" | "yes" | "maybe" | "no";
export type TaskKind = "todo" | "shopping";

export type EventRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  location: string;
  location_place_id: string;
  starts_at: string;
  currency: string;
  budget: number;
  rsvp_token: string;
  created_at: string;
};
export type GuestRow = {
  id: string;
  event_id: string;
  name: string;
  status: RsvpStatus;
  party_size: number;
  note: string;
  invite_token: string;
  created_at: string;
};
export type TaskRow = {
  id: string;
  event_id: string;
  kind: TaskKind;
  title: string;
  assignee: string;
  done: boolean;
  created_at: string;
};
export type ExpenseRow = {
  id: string;
  event_id: string;
  label: string;
  planned: number;
  actual: number | null;
  created_at: string;
};
export type Invitation = Pick<EventRow, "title" | "description" | "location" | "location_place_id" | "starts_at"> & {
  guest: Pick<GuestRow, "name" | "status" | "party_size" | "note"> | null;
};

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Partial<Row> & Pick<Row, Required>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      events: Table<EventRow, "title" | "starts_at">;
      guests: Table<GuestRow, "event_id" | "name">;
      tasks: Table<TaskRow, "event_id" | "title">;
      expenses: Table<ExpenseRow, "event_id" | "label">;
    };
    Views: Record<never, never>;
    Functions: {
      get_invitation: { Args: { p_token: string }; Returns: Invitation | null };
      submit_rsvp: {
        Args: {
          p_token: string;
          p_name: string;
          p_status: RsvpStatus;
          p_party_size: number;
          p_note: string;
        };
        Returns: string;
      };
    };
    Enums: { rsvp_status: RsvpStatus; task_kind: TaskKind };
    CompositeTypes: Record<never, never>;
  };
};
