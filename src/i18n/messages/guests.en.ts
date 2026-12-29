import { count } from "../plural";
import type { guestsEs } from "./guests.es";

export const guestsEn: typeof guestsEs = {
  title: "Guests",
  nobody: "Nobody yet",
  summary: (coming, waiting) => `${coming} coming, ${waiting} yet to reply`,
  expected: (people, coming, waiting) =>
    `${count(people, "person", "people")} expected · ${coming} confirmed${waiting > 0 ? ` · ${waiting} yet to reply` : ""}`,
  copyOpenLink: "Copy open invite link",
  copyLink: "Copy link",
  linkHint: "Share the open link with a group, or copy a guest’s own link to invite them by name.",
  partyOf: (n) => `(party of ${n})`,
  replyFrom: (name) => `Reply from ${name}`,
  status: { pending: "No reply yet", yes: "Coming", maybe: "Maybe", no: "Not coming" },
  name: "Guest name",
  add: "Add guest",
  rsvp: {
    pageTitle: "You’re invited",
    opening: "Opening your invitation…",
    invited: "You’re invited to",
    invitedNamed: (name) => `${name}, you’re invited to`,
    saved: "Your reply is saved. Keep this page’s link if you want to change it later.",
    failed: "We couldn’t save your reply. Check the form and try again.",
    yourName: "Your name",
    coming: "Are you coming?",
    replies: { yes: "I’ll be there", maybe: "Maybe", no: "Can’t make it" },
    howMany: "How many people, including you?",
    note: "Note for the host (optional)",
    noteHint: "Allergies, arrival time…",
    send: "Send reply",
    sending: "Sending…",
  },
};
