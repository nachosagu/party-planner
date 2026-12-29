// Mirrors supabase/migrations. Regenerate with `supabase gen types typescript`.
export type RsvpStatus = "pending" | "yes" | "maybe" | "no";
export type TaskKind = "todo" | "shopping";
export type ContactKind = "adult" | "child";
export type PartyStep = "ideas" | "deciding" | "planning";
export type VendorStatus = "to_contact" | "contacted" | "booked";
export type ItemCategory = "food" | "snack" | "entertainment";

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
  step: PartyStep;
  place_price: number | null;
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
  contact_id: string | null;
  group_id: string | null;
  created_at: string;
};
export type ContactRow = {
  id: string;
  owner_id: string;
  name: string;
  phone: string;
  email: string;
  kind: ContactKind;
  google_id: string | null;
  created_at: string;
};
export type ContactGroupRow = {
  id: string;
  owner_id: string;
  name: string;
  created_at: string;
};
export type ContactGroupMemberRow = {
  group_id: string;
  contact_id: string;
  owner_id: string;
};
export type EventItemRow = {
  id: string;
  event_id: string;
  category: ItemCategory;
  name: string;
  price: number | null;
  kept: boolean;
  vendor_name: string;
  vendor_contact: string;
  vendor_status: VendorStatus;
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
      contacts: Table<ContactRow, "name">;
      contact_groups: Table<ContactGroupRow, "name">;
      contact_group_members: Table<ContactGroupMemberRow, "group_id" | "contact_id">;
      event_items: Table<EventItemRow, "event_id" | "category" | "name">;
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
      save_contact_group: {
        Args: {
          p_id: string | null;
          p_name: string;
          p_contact_ids: string[];
          p_new_members: { name: string; kind: ContactKind }[];
        };
        Returns: string;
      };
      invite_contacts: {
        Args: { p_event_id: string; p_group_ids: string[]; p_contact_ids: string[] };
        Returns: undefined;
      };
    };
    Enums: { rsvp_status: RsvpStatus; task_kind: TaskKind; contact_kind: ContactKind; item_category: ItemCategory; party_step: PartyStep; vendor_status: VendorStatus };
    CompositeTypes: Record<never, never>;
  };
};
