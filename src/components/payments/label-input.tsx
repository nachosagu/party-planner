"use client";

import { useId, useState, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import { cleanLabels, MAX_LABEL_LENGTH, MAX_LABELS } from "@/utils/payments";

interface LabelInputProps {
  /** Labels already used in this party. */
  readonly known: ReadonlyArray<string>;
  /** Labels the payment already has. */
  readonly saved?: ReadonlyArray<string> | undefined;
}

/** Labels to choose or type. A label left in the field counts too, because it is sent like the chosen ones. */
export function LabelInput({ known, saved = [] }: LabelInputProps): ReactElement {
  const { payments: t } = useMessages();
  const id = useId();
  const [chosen, setChosen] = useState(saved);
  const [text, setText] = useState("");
  const isFull = chosen.length >= MAX_LABELS;
  const suggestions = cleanLabels([...t.suggestions, ...known]).filter((label) => !chosen.includes(label));

  const add = (label: string): void => setChosen((labels) => cleanLabels([...labels, label]).slice(0, MAX_LABELS));
  const addTyped = (): void => {
    add(text);
    setText("");
  };

  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {t.labels}
      </label>
      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chosen.map((label) => (
            <button
              key={label}
              type="button"
              className="btn min-w-11 max-w-full gap-2 text-sm"
              aria-label={t.removeLabel(label)}
              onClick={() => setChosen((labels) => labels.filter((other) => other !== label))}
            >
              <span className="min-w-0 break-words">{label}</span>
              <span aria-hidden="true">×</span>
              <input type="hidden" name="label" value={label} />
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          className="input w-full min-w-0 flex-1"
          name="label"
          value={text}
          placeholder={t.labelHint}
          maxLength={MAX_LABEL_LENGTH}
          disabled={isFull}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return;
            event.preventDefault();
            addTyped();
          }}
        />
        <button type="button" className="btn-secondary min-w-11" aria-label={t.addLabel} disabled={isFull} onClick={addTyped}>
          +
        </button>
      </div>
      {!isFull && (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((label) => (
            <button key={label} type="button" className="btn-secondary min-w-11 max-w-full text-sm" onClick={() => add(label)}>
              <span className="min-w-0 break-words">{label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
