import { count } from "../plural";
import type { agreedEs } from "./agreed.es";

export const agreedEn: typeof agreedEs = {
  title: "Items",
  titleOf: (item) => `Items for ${item}`,
  hint: "What you have in mind or already agreed on, even if it’s not on the vendor’s list. The price can wait.",
  inDeposits: (amount) => `${amount} deposit`,
  noPrice: "No price yet",
  soFar: (amount) => `Items add up to ${amount} so far`,
  totalOf: (n) => `Total of ${count(n, "item", "items")}`,
  add: "Add item",
  description: "Description",
  descriptionHint: "For example, tacos for 50 people",
  price: (currency) => `Price (${currency})`,
  priceHint: "Leave blank if you don’t know it yet",
  hasDeposit: "Requires a security deposit",
  depositHint: "On top of the price. You get it back after the party.",
  deposit: (currency) => `Security deposit (${currency})`,
  depositOf: (amount) => `${amount} security deposit`,
  save: "Save item",
  invalid: "Check the description and the amounts.",
  notSaved: "The item wasn’t saved. Try again.",
  confirmRemove: (item) => `Remove ${item} from the items?`,
  confirmRemoveIdea: (idea, n) => `Remove ${idea} and its ${count(n, "item", "items")}?`,
};
