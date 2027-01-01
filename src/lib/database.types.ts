// Mirrors supabase/migrations. Regenerate with `supabase gen types typescript`.
import type { ItemPricing } from "@/utils/item-pricing";
import type { Pricing } from "@/utils/pricing";

export type RsvpStatus = "pending" | "yes" | "maybe" | "no";
export type TaskKind = "todo" | "shopping";
export type ContactKind = "adult" | "child";
export type PartyStep = "ideas" | "deciding" | "planning";
export type VendorStatus = "to_contact" | "contacted" | "booked";
export type VendorField =
  | "name"
  | "city"
  | "phone"
  | "email"
  | "website"
  | "instagram"
  | "address"
  | "hours"
  | "description";
export type ChangeStatus = "applied" | "pending" | "rejected" | "undone";
export type ProposalStatus = "pending" | "approved" | "rejected";
export type VendorSource = "store" | "community";
export type PaymentMethod = "cash" | "transfer";
export type PaymentStatus = "paid" | "lost";
export type CommissionSource = "bank" | "store" | "other";

export type EventRow = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  location: string;
  location_place_id: string;
  /** A venue from Google Maps, which is also an idea. False for addresses and typed places. */
  location_is_venue: boolean;
  starts_at: string;
  currency: string;
  budget: number;
  rsvp_token: string;
  collaborator_token: string;
  step: PartyStep;
  /** No longer used, and always null: the venue's price is in its idea. */
  place_price: number | null;
  /** Adults and kids. What prices per person or by group size are calculated with. */
  expected_guests: number | null;
  /** How many of the expected guests are kids. */
  expected_kids: number;
  created_at: string;
};
export type CollaboratorRow = {
  event_id: string;
  user_id: string;
  name: string;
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
  /** Null until a moderator approves the vendor's proposed type. */
  type_id: string | null;
  /** The category it was added under, when that was new. It stays after a moderator decides. */
  proposal_id: string | null;
  proposed_by: string | null;
  name: string;
  /** Typed by the planners. It wins over the vendor's pricing. */
  price: number | null;
  quantity: number;
  /** The vendor's, as it was when the item was added. */
  pricing: Pricing | null;
  pricing_currency: string | null;
  kept: boolean;
  vendor_id: string | null;
  vendor_name: string;
  vendor_contact: string;
  vendor_status: VendorStatus;
  /** The idea for the party's venue, at most one. Only `set_event_place` and `remove_event_place` change it. */
  is_place: boolean;
  created_at: string;
};
/** A category that waits for a moderator. */
export type ItemProposal = { readonly id: string; readonly name: string };
/** Something planned for an idea, or agreed on with its vendor, in the party's currency. */
export type AgreedItemRow = {
  id: string;
  event_id: string;
  item_id: string;
  description: string;
  quantity: number;
  /** What each one costs. Null until it is known, or when `pricing` says it. */
  price: number | null;
  /** For prices that depend on the guests. */
  pricing: ItemPricing | null;
  /** Asked once on top of the price, however many there are, and given back after the party. */
  deposit: number;
  created_at: string;
};
/** An idea with its items. */
export type PlannedItem = EventItemRow & { readonly agreed: ReadonlyArray<AgreedItemRow> };
/** `created_by` and `google_place_id` exist too, and `added_by` in offers, but only the database can read them. */
export type VendorRow = {
  id: string;
  source: VendorSource;
  name: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  instagram: string;
  address: string;
  hours: string;
  description: string;
  currency: string;
  recommendations: number;
  promoted_until: string | null;
  hidden: boolean;
  created_at: string;
};
export type VendorOfferRow = {
  id: string;
  vendor_id: string;
  type_id: string | null;
  name: string;
  /** From before there was exact pricing. */
  price_from: number | null;
  pricing: Pricing | null;
  created_at: string;
};
export type VendorTypeRow = {
  id: string;
  name_es: string;
  name_en: string;
  is_basic: boolean;
  /** The one type that venues get. */
  is_place: boolean;
  created_at: string;
};
export type TypeProposalRow = { id: string; name: string; status: ProposalStatus; people: number; vendors: number };
export type VendorChangeRow = {
  id: string;
  vendor_id: string;
  vendor_name: string;
  field: VendorField | "offer";
  old_value: string;
  new_value: string;
  status: ChangeStatus;
};
/** Only reachable by moderators through functions. */
type VendorTypeProposalRow = { id: string; name: string; status: ProposalStatus; type_id: string | null; created_at: string };
export type VendorSearchRow = Pick<VendorRow, "city" | "currency" | "source" | "promoted_until" | "recommendations"> &
  Pick<VendorOfferRow, "vendor_id" | "type_id" | "name" | "price_from" | "pricing"> & { offer_id: string; vendor_name: string };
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
export type PaymentRow = {
  id: string;
  event_id: string;
  item_id: string;
  amount: number;
  /** On top of the amount. */
  commission: number;
  commission_by: CommissionSource | null;
  method: PaymentMethod;
  paid_on: string;
  labels: string[];
  /** The part of the amount that comes back after the party. */
  deposit: number;
  /** How much of the deposit came back. Null while waiting for it. */
  deposit_returned: number | null;
  status: PaymentStatus;
  created_at: string;
};
/** Its file is in storage, at `<event_id>/<payment_id>/<id>`. */
export type PaymentAttachmentRow = { id: string; event_id: string; payment_id: string; name: string; created_at: string };
export type Invitation = Pick<EventRow, "title" | "description" | "location" | "location_place_id" | "starts_at"> & {
  guest: Pick<GuestRow, "name" | "status" | "party_size" | "note"> | null;
};

/** What a visitor sees before joining a party as a collaborator. */
export type Collaboration = Pick<EventRow, "title" | "starts_at">;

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
      event_collaborators: Table<CollaboratorRow, "event_id" | "user_id" | "name">;
      guests: Table<GuestRow, "event_id" | "name">;
      contacts: Table<ContactRow, "name">;
      contact_groups: Table<ContactGroupRow, "name">;
      contact_group_members: Table<ContactGroupMemberRow, "group_id" | "contact_id">;
      event_items: Table<EventItemRow, "event_id" | "name">;
      agreed_items: Table<AgreedItemRow, "event_id" | "item_id" | "description">;
      vendors: Table<VendorRow, "name" | "city">;
      vendor_offers: Table<VendorOfferRow, "vendor_id" | "name">;
      vendor_types: Table<VendorTypeRow, "name_es" | "name_en">;
      vendor_type_proposals: Table<VendorTypeProposalRow, "name">;
      vendor_changes: Table<{ id: string }, "id">;
      moderators: Table<{ user_id: string; created_at: string }, "user_id">;
      moderator_emails: Table<{ email_hash: string; label: string; created_at: string }, "email_hash" | "label">;
      tasks: Table<TaskRow, "event_id" | "title">;
      expenses: Table<ExpenseRow, "event_id" | "label">;
      payments: Table<PaymentRow, "event_id" | "item_id" | "amount" | "method" | "paid_on">;
      payment_attachments: Table<PaymentAttachmentRow, "event_id" | "payment_id" | "name">;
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
      get_collaboration: { Args: { p_token: string }; Returns: Collaboration | null };
      join_event: { Args: { p_token: string; p_name: string }; Returns: string };
      remove_collaborator: { Args: { p_event_id: string; p_user_id: string }; Returns: undefined };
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
      group_guests: {
        Args: { p_event_id: string; p_name: string; p_guest_ids: string[] };
        Returns: string;
      };
      save_guest_group: {
        Args: {
          p_event_id: string;
          p_group_id: string;
          p_name: string;
          p_contact_ids: string[];
          p_new_members: { name: string; kind: ContactKind }[];
        };
        Returns: undefined;
      };
      set_event_place: {
        Args: {
          p_event_id: string;
          p_location: string;
          p_place_id: string;
          /** Empty unless a venue was just chosen. */
          p_name: string;
          p_address: string;
          p_city: string;
        };
        Returns: undefined;
      };
      remove_event_place: { Args: { p_event_id: string }; Returns: undefined };
      cancel_item: { Args: { p_item_id: string }; Returns: undefined };
      add_item_from_category: {
        Args: {
          p_event_id: string;
          p_name: string;
          p_contact: string;
          p_type_id: string | null;
          p_proposed_type: string | null;
        };
        Returns: boolean;
      };
      my_item_proposals: { Args: Record<never, never>; Returns: ItemProposal[] };
      is_my_vendor: { Args: { p_vendor_id: string }; Returns: boolean };
      create_vendor: {
        Args: {
          p_source: VendorSource;
          p_name: string;
          p_city: string;
          p_phone: string;
          p_email: string;
          p_currency: string;
          p_offer: string;
          p_pricing: Pricing | null;
          p_type_id: string | null;
          p_proposed_type: string | null;
        };
        Returns: string;
      };
      save_vendor_detail: {
        Args: { p_vendor_id: string; p_field: VendorField; p_value: string };
        Returns: ChangeStatus;
      };
      add_vendor_offer: {
        Args: {
          p_vendor_id: string;
          p_offer: string;
          p_pricing: Pricing | null;
          p_type_id: string | null;
          p_proposed_type: string | null;
        };
        Returns: string;
      };
      editable_offers: { Args: { p_vendor_id: string }; Returns: string[] };
      set_offer_pricing: { Args: { p_offer_id: string; p_pricing: Pricing | null }; Returns: undefined };
      list_vendor_changes: { Args: Record<never, never>; Returns: VendorChangeRow[] };
      decide_vendor_change: { Args: { p_change_id: string; p_accept: boolean }; Returns: undefined };
      undo_vendor_change: { Args: { p_change_id: string }; Returns: undefined };
      search_vendor_offers: { Args: { p_query: string; p_type_id: string | null }; Returns: VendorSearchRow[] };
      vendor_types_by_use: {
        Args: Record<never, never>;
        Returns: (Pick<VendorTypeRow, "id" | "name_es" | "name_en" | "is_basic" | "is_place"> & { vendors: number })[];
      };
      my_type_proposals: { Args: { p_vendor_id: string }; Returns: { offer_id: string; name: string }[] };
      is_moderator: { Args: Record<never, never>; Returns: boolean };
      list_type_proposals: { Args: Record<never, never>; Returns: TypeProposalRow[] };
      approve_type_proposal: { Args: { p_proposal_id: string; p_name_es: string; p_name_en: string }; Returns: string };
      merge_type_proposal: { Args: { p_proposal_id: string; p_type_id: string }; Returns: undefined };
      reject_type_proposal: { Args: { p_proposal_id: string }; Returns: undefined };
      recommend_vendor: { Args: { p_vendor_id: string }; Returns: string };
      get_recommendation: { Args: { p_token: string }; Returns: Pick<VendorRow, "name" | "city"> | null };
      open_recommendation: { Args: { p_token: string }; Returns: string | null };
    };
    Enums: { rsvp_status: RsvpStatus; task_kind: TaskKind; contact_kind: ContactKind; proposal_status: ProposalStatus; change_status: ChangeStatus; party_step: PartyStep; vendor_status: VendorStatus; vendor_source: VendorSource; payment_method: PaymentMethod; payment_status: PaymentStatus; commission_source: CommissionSource };
    CompositeTypes: Record<never, never>;
  };
};
