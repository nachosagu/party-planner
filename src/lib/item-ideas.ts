import type { EventItemRow, ItemCategory } from "./database.types";

export type PlanItem = Readonly<Pick<EventItemRow, "category" | "name">>;

export interface ItemIdea extends PlanItem {
  /** Other words people may search for. */
  readonly keywords: string;
}

interface CategoryInfo {
  readonly id: ItemCategory;
  readonly label: string;
  readonly icon: string;
}

export const ITEM_CATEGORIES: ReadonlyArray<CategoryInfo> = [
  { id: "food", label: "Food", icon: "🍕" },
  { id: "snack", label: "Snacks", icon: "🍿" },
  { id: "entertainment", label: "Entertainment", icon: "🎤" },
];

const idea = (category: ItemCategory, name: string, keywords = ""): ItemIdea => ({ category, name, keywords });

/** The first few of each category are shown before anything is searched, so the most popular go first. */
export const ITEM_IDEAS: ReadonlyArray<ItemIdea> = [
  idea("food", "Pizza", "italian"),
  idea("food", "Birthday cake", "dessert sweet"),
  idea("food", "Barbecue", "bbq grill meat burgers"),
  idea("food", "Tacos", "mexican"),
  idea("food", "Burgers", "grill meat"),
  idea("food", "Hot dogs", "grill kids"),
  idea("food", "Sandwiches", "cold easy"),
  idea("food", "Paella", "rice spanish"),
  idea("food", "Sushi", "japanese fish"),
  idea("food", "Pasta", "italian"),
  idea("food", "Salad", "vegetarian vegan healthy"),
  idea("food", "Veggie skewers", "vegetarian vegan grill"),
  idea("food", "Catering", "buffet service"),
  idea("snack", "Chips and dips", "crisps guacamole salsa hummus"),
  idea("snack", "Popcorn", "movie kids"),
  idea("snack", "Cheese board", "charcuterie ham"),
  idea("snack", "Cupcakes", "dessert sweet cake"),
  idea("snack", "Fruit platter", "healthy vegan"),
  idea("snack", "Nuts and olives", "salty"),
  idea("snack", "Cookies", "dessert sweet"),
  idea("snack", "Candy table", "sweets kids"),
  idea("snack", "Mini quiches", "appetizer finger food"),
  idea("snack", "Nachos", "mexican cheese"),
  idea("snack", "Ice cream", "dessert sweet summer"),
  idea("entertainment", "Music playlist", "songs dance speaker"),
  idea("entertainment", "Karaoke", "music singing"),
  idea("entertainment", "Party games", "kids charades"),
  idea("entertainment", "Piñata", "kids candy"),
  idea("entertainment", "DJ", "music dance"),
  idea("entertainment", "Live band", "music dance"),
  idea("entertainment", "Photo booth", "pictures props"),
  idea("entertainment", "Magician", "kids magic show"),
  idea("entertainment", "Bouncy castle", "kids inflatable"),
  idea("entertainment", "Face painting", "kids"),
  idea("entertainment", "Board games", "cards"),
  idea("entertainment", "Quiz night", "trivia questions"),
  idea("entertainment", "Movie screening", "film projector"),
  idea("entertainment", "Treasure hunt", "kids outdoor"),
];
