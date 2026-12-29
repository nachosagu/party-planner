import type { collaboratorsEs } from "./collaborators.es";

export const collaboratorsEn: typeof collaboratorsEs = {
  title: "Planning together",
  hint: "Anyone who joins with the link can edit the party, its lists and its budget.",
  owner: "Party creator",
  you: "(you)",
  shared: "Shared with you",
  whatsapp: "Invite by WhatsApp",
  copy: "Copy link",
  message: (title, link) => `Will you help me plan “${title}”? Join here: ${link}`,
  confirmRemove: (name) => `Remove ${name}? They will lose access, and the link to join will change.`,
  leave: "Leave party",
  confirmLeave: "Stop planning this party? You will lose access.",
  join: {
    pageTitle: "Help plan a party",
    intro: "You’re invited to help plan",
    signIn: "Sign in to join",
    yourName: "Your name",
    nameHint: "The other people planning the party will see it.",
    submit: "Join the party",
    failed: "You couldn’t join. The link may have changed, or the party may already have 20 collaborators.",
  },
};
