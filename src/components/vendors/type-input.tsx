"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { useVendorTypes } from "@/hooks/use-vendor-types";
import { useLanguage, useMessages } from "@/i18n/client";
import { matchCustomTypes, matchTypes } from "@/utils/match-types";

interface TypeInputProps {
  /** True after trying to save without a choice. */
  readonly showError: boolean;
  /** Offers only what people created, with the names that wait for a moderator, and calls it a category. */
  readonly custom?: { readonly pending: ReadonlyArray<string> };
}

/** What the vendor is: an approved type, or a new name that a moderator will review. */
type Choice = { readonly kind: "type"; readonly id: string } | { readonly kind: "proposal"; readonly name: string };
type Option = Choice & { readonly key: string; readonly label: string; readonly value: string };

/** Submits `type_id` or `proposed_type`. Both are empty while the text is neither chosen nor proposed. */
export function TypeInput({ showError, custom }: TypeInputProps): ReactElement {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const language = useLanguage();
  const { party, vendors } = useMessages();
  const t = custom ? { ...vendors.type, ...party.category.type } : vendors.type;
  const { data, isError, refetch } = useVendorTypes();
  const [text, setText] = useState("");
  const [choice, setChoice] = useState<Choice | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const matches = custom
    ? matchCustomTypes(data ?? [], custom.pending, text)
    : { ...matchTypes(data ?? [], text), pending: [] };
  const options: ReadonlyArray<Option> = data
    ? [
        ...matches.types.map(({ id: typeId, name }): Option => {
          return { kind: "type", id: typeId, key: typeId, label: name[language], value: name[language] };
        }),
        ...matches.pending.map((name): Option => {
          return { kind: "proposal", name, key: `pending-${name}`, label: name, value: name };
        }),
        ...(matches.proposal === null
          ? []
          : [
              {
                kind: "proposal",
                name: matches.proposal,
                key: "proposal",
                label: t.propose(matches.proposal),
                value: matches.proposal,
              } as const,
            ]),
      ]
    : [];
  const showList = open && options.length > 0;

  function close(): void {
    setOpen(false);
    setActive(-1);
  }

  function choose(option: Option): void {
    setText(option.value);
    setChoice(option);
    close();
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.nativeEvent.isComposing || options.length === 0) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : active < 0 ? 0 : -1;
      setActive((active + step + options.length) % options.length);
    } else if (event.key === "Enter" && showList) {
      const option = options[active];
      if (!option) return;
      event.preventDefault();
      choose(option);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{t.label}</label>
      <input type="hidden" name="type_id" value={choice?.kind === "type" ? choice.id : ""} />
      <input type="hidden" name="proposed_type" value={choice?.kind === "proposal" ? choice.name : ""} />
      <div className="relative">
        <input
          ref={input}
          id={id}
          className="input w-full"
          value={text}
          maxLength={40}
          placeholder={t.hint}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-describedby={`${id}-note`}
          aria-invalid={showError && !choice}
          aria-activedescendant={showList && active >= 0 ? `${id}-${active}` : undefined}
          onFocus={() => setOpen(choice === null)}
          onBlur={close}
          onKeyDown={onKeyDown}
          onChange={(event) => {
            // Edited text is no longer what was chosen.
            setText(event.target.value);
            setChoice(null);
            setActive(-1);
            setOpen(true);
          }}
        />
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={t.list}
          hidden={!showList}
          className="card absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto p-1 shadow-lg"
        >
          {showList &&
            options.map((option, i) => (
              <li
                key={option.key}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                className={`flex min-h-11 cursor-pointer items-center rounded-lg px-3 py-2 ${i === active ? "bg-line" : ""}`}
                onMouseEnter={() => setActive(i)}
                // Keeps focus in the field, so blur doesn't close the list before the click.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                <span className="min-w-0 break-words">{option.label}</span>
              </li>
            ))}
        </ul>
      </div>
      <div id={`${id}-note`} className="font-normal text-muted empty:hidden">
        {choice?.kind === "proposal" && <p>{t.willReview(choice.name)}</p>}
        {open && !data && !isError && <p>{t.loading}</p>}
        {isError && (
          <div className="flex flex-wrap items-center gap-3">
            <p>{t.failed}</p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                void refetch();
                input.current?.focus();
              }}
            >
              {vendors.search.retry}
            </button>
          </div>
        )}
      </div>
      {showError && !choice && (
        <p role="alert" className="font-normal text-danger">
          {t.required}
        </p>
      )}
    </div>
  );
}
