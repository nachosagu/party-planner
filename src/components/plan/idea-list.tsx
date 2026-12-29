import type { ReactElement } from "react";
import { ITEM_CATEGORIES, type PlanItem } from "@/lib/item-ideas";
import { SubmitButton } from "../submit-button";

interface IdeaListProps {
  readonly ideas: ReadonlyArray<PlanItem>;
  /** The most ideas to show per category. */
  readonly limit: number;
  readonly onAdd: (item: PlanItem) => Promise<void>;
}

export function IdeaList({ ideas, limit, onAdd }: IdeaListProps): ReactElement {
  return (
    <>
      {ITEM_CATEGORIES.map(({ id, label, icon }) => {
        const shown = ideas.filter((idea) => idea.category === id).slice(0, limit);
        if (shown.length === 0) return null;
        return (
          <div key={id}>
            <h3 className="text-sm font-medium text-muted">
              <span aria-hidden="true">{icon}</span> {label}
            </h3>
            <ul aria-label={label} className="mt-2 flex flex-wrap gap-2">
              {shown.map((idea) => (
                <li key={idea.name}>
                  <form action={() => onAdd(idea)}>
                    <SubmitButton className="btn-secondary" aria-label={`Add ${idea.name}`}>
                      <span aria-hidden="true" className="mr-2 text-accent">
                        +
                      </span>
                      {idea.name}
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </>
  );
}
