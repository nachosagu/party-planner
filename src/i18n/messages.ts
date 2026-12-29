import type { Language } from "./config";
import { agreedEn } from "./messages/agreed.en";
import { agreedEs } from "./messages/agreed.es";
import { commonEn } from "./messages/common.en";
import { collaboratorsEn } from "./messages/collaborators.en";
import { collaboratorsEs } from "./messages/collaborators.es";
import { commonEs } from "./messages/common.es";
import { contactsEn } from "./messages/contacts.en";
import { contactsEs } from "./messages/contacts.es";
import { guestsEn } from "./messages/guests.en";
import { guestsEs } from "./messages/guests.es";
import { moderationEn } from "./messages/moderation.en";
import { moderationEs } from "./messages/moderation.es";
import { partyEn } from "./messages/party.en";
import { partyEs } from "./messages/party.es";
import { paymentsEn } from "./messages/payments.en";
import { paymentsEs } from "./messages/payments.es";
import { vendorsEn } from "./messages/vendors.en";
import { vendorsEs } from "./messages/vendors.es";

// Spanish defines which texts exist. The type checker reports any that English is missing.
const es = {
  agreed: agreedEs,
  collaborators: collaboratorsEs,
  common: commonEs,
  contacts: contactsEs,
  guests: guestsEs,
  moderation: moderationEs,
  party: partyEs,
  payments: paymentsEs,
  vendors: vendorsEs,
};
export type Messages = typeof es;
const en: Messages = {
  agreed: agreedEn,
  collaborators: collaboratorsEn,
  common: commonEn,
  contacts: contactsEn,
  guests: guestsEn,
  moderation: moderationEn,
  party: partyEn,
  payments: paymentsEn,
  vendors: vendorsEn,
};

export const messagesFor = (language: Language): Messages => ({ es, en })[language];
