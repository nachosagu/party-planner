"use client";

import { useEffect, useState, type ReactElement } from "react";
import type { ItemCategory } from "@/lib/database.types";
import { ITEM_CATEGORIES, ITEM_IDEAS, type PlanItem } from "@/lib/item-ideas";
import { matchesSearch } from "@/utils/matches-search";
import { PlaceInput } from "../place-input";
import { SubmitButton } from "../submit-button";
import { IdeaList } from "./idea-list";

interface IdeaSearchProps {
  /** What is already in the plan. */
  readonly items: ReadonlyArray<PlanItem>;
  readonly hasPlace: boolean;
  readonly addItem: (category: ItemCategory, name: string) => Promise<void>;
  readonly setPlace: (form: FormData) => Promise<void>;
}

type Filter = "all" | ItemCategory | "place";

const IDEAS_BEFORE_SEARCH = 4;

const isNamed = (name: string) => (item: PlanItem) => item.name.toLowerCase() === name.toLowerCase();

export function IdeaSearch({ items, hasPlace, addItem, setPlace }: IdeaSearchProps): ReactElement {
  const [search, setSearch] = useState("");
  const [chosenFilter, setFilter] = useState<Filter>("all");
  const [added, setAdded] = useState("");
  // Next.js keeps visited pages alive but hidden, so reset on leaving to start fresh on the next visit.
  useEffect(
    () => () => {
      setSearch("");
      setFilter("all");
      setAdded("");
    },
    [],
  );

  // Once the party has a place, there is nothing left to look for there.
  const filter = hasPlace && chosenFilter === "place" ? "all" : chosenFilter;

  const typed = search.trim();
  const categories = ITEM_CATEGORIES.filter(({ id }) => filter === "all" || filter === id);
  const ideas = ITEM_IDEAS.filter(
    ({ category, name, keywords }) =>
      categories.some(({ id }) => id === category) &&
      !items.some((item) => item.category === category && isNamed(name)(item)) &&
      matchesSearch(typed, [name, keywords]),
  );
  const isPlanned = items.some(isNamed(typed));
  const canAddTyped = typed !== "" && !isPlanned && !ideas.some(isNamed(typed));

  async function add({ category, name }: PlanItem): Promise<void> {
    await addItem(category, name);
    setAdded(name);
  }

  const filters: ReadonlyArray<{ readonly id: Filter; readonly label: string }> = [
    { id: "all", label: "All" },
    ...ITEM_CATEGORIES,
    ...(hasPlace ? [] : [{ id: "place", label: "Places" } as const]),
  ];

  return (
    <div className="grid gap-4">
      <div role="group" aria-label="Kind of idea" className="flex flex-wrap gap-2">
        {filters.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            className={filter === id ? "btn" : "btn-secondary"}
            aria-pressed={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {filter === "place" ? (
        <form action={setPlace} className="grid gap-3">
          <PlaceInput defaultValue={typed} searchOnOpen />
          <SubmitButton className="btn justify-self-start">Set place</SubmitButton>
        </form>
      ) : (
        <>
          <input
            className="input w-full"
            type="search"
            aria-label="Search ideas"
            placeholder="Try “cake”, “music” or “kids”"
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <IdeaList ideas={ideas} limit={typed || filter !== "all" ? Infinity : IDEAS_BEFORE_SEARCH} onAdd={add} />
          {isPlanned && <p className="text-sm text-muted">Already in your plan.</p>}
          {typed && (
            <div className="flex flex-wrap gap-2">
              {canAddTyped &&
                categories.map(({ id, label }) => (
                  <form
                    key={id}
                    className="max-w-full"
                    action={async () => {
                      await add({ category: id, name: typed });
                      setSearch("");
                    }}
                  >
                    <SubmitButton className="btn-secondary max-w-full py-2">
                      <span className="min-w-0 break-words">
                        Add “{typed}” to {label}
                      </span>
                    </SubmitButton>
                  </form>
                ))}
              {!hasPlace && filter === "all" && (
                <button type="button" className="btn-secondary max-w-full py-2" onClick={() => setFilter("place")}>
                  <span className="min-w-0 break-words">Search places for “{typed}”</span>
                </button>
              )}
            </div>
          )}
        </>
      )}
      <p role="status" className="text-sm text-muted empty:hidden">
        {added && `Added ${added}`}
      </p>
    </div>
  );
}
