import type { commonEs } from "./common.es";

export const commonEn: typeof commonEs = {
  language: "Language",
  loading: "Loading…",
  cancel: "Cancel",
  done: "Done",
  close: "Close",
  remove: "Remove",
  removeNamed: (name) => `Remove ${name}`,
  edit: "Edit",
  editNamed: (name) => `Edit ${name}`,
  copied: "Copied",
  copyThisLink: "Copy this link",
  signOut: "Sign out",
  site: {
    description: "Guest list, RSVPs, tasks and budget for your parties.",
    headline: "Plan the party, not the spreadsheet",
    pitch: "Keep the guest list, to-dos, shopping and budget in one place. Guests reply from a link, with no account.",
    start: "Start planning",
  },
  error: {
    title: "Something went wrong",
    text: "Your last change may not have been saved. Reload the page and try again.",
    reload: "Reload",
  },
  notFound: {
    title: "We couldn’t find that",
    text: "The link may be incomplete, or what you’re looking for no longer exists.",
    home: "Go to the home page",
  },
  login: {
    title: "Sign in",
    noPassword: "No password needed.",
    email: "Email",
    sendLink: "Email me a link",
    google: "Continue with Google",
    orEmail: "or get a sign-in link by email",
    sent: "Check your email and open the link in this browser.",
    emailFailed: "We couldn’t send the email. Wait a minute and try again.",
    failed: "Sign-in didn’t complete. Please try again.",
  },
};
