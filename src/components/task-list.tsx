import type { ReactElement } from "react";
import { addTask, setTaskDone } from "@/app/events/actions";
import type { TaskKind, TaskRow } from "@/lib/database.types";
import { getMessages } from "@/i18n/server";
import { AutoCheckbox } from "./auto-submit";
import { FoldSection } from "./fold-section";
import { RemoveItem } from "./remove-item";
import { SubmitButton } from "./submit-button";

interface TaskListProps {
  readonly eventId: string;
  readonly kind: TaskKind;
  readonly tasks: ReadonlyArray<TaskRow>;
}

export async function TaskList({ eventId, kind, tasks }: TaskListProps): Promise<ReactElement> {
  const t = (await getMessages()).party.tasks;
  const itemLabel = kind === "todo" ? t.todoItem : t.shoppingItem;
  const items = tasks.filter((task) => task.kind === kind);
  return (
    <FoldSection
      heading={t[kind]}
      summary={items.length === 0 ? t.empty : t.done(items.filter((task) => task.done).length, items.length)}
      isEmpty={items.length === 0}
    >
      <ul className="mt-3 divide-y divide-line">
        {items.map((task) => (
          <li key={task.id} className="flex items-center gap-3 py-2">
            <form action={setTaskDone.bind(null, task.id)} className="min-w-0 flex-1">
              <label className="flex items-center gap-3">
                <AutoCheckbox key={String(task.done)} name="done" defaultChecked={task.done} className="size-5 shrink-0 accent-accent" />
                <span className={`min-w-0 break-words ${task.done ? "text-muted line-through" : ""}`}>
                  {task.title}
                  {task.assignee && <span className="text-sm text-muted"> · {task.assignee}</span>}
                </span>
              </label>
            </form>
            <RemoveItem table="tasks" id={task.id} name={task.title} />
          </li>
        ))}
      </ul>
      <form action={addTask.bind(null, eventId, kind)} className="mt-3 flex flex-wrap gap-2">
        <input
          className="input min-w-32 flex-2"
          name="title"
          aria-label={itemLabel}
          placeholder={itemLabel}
          maxLength={200}
          required
        />
        <input className="input min-w-24 flex-1" name="assignee" aria-label={t.who} placeholder={t.who} maxLength={100} />
        <SubmitButton className="btn-secondary">{t.add}</SubmitButton>
      </form>
    </FoldSection>
  );
}
