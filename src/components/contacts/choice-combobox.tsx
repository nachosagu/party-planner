"use client";

import { useId, type ReactElement, type Ref } from "react";
import type { GuestChoice, GuestSearch } from "@/hooks/use-guest-search";
import { useMessages } from "@/i18n/client";

interface ChoiceComboboxProps {
  readonly label: string;
  readonly search: GuestSearch;
  readonly detailOf: (choice: GuestChoice) => string;
  readonly onChoose: (choice: GuestChoice) => void;
  readonly onType?: () => void;
  readonly isBusy?: boolean;
  /** Shows the list over what follows, instead of moving it down. */
  readonly floating?: boolean;
  readonly inputRef?: Ref<HTMLInputElement>;
}

/** A search field with the matching contacts and groups below it. */
export function ChoiceCombobox(props: ChoiceComboboxProps): ReactElement {
  const { label, search, detailOf, onChoose, onType, isBusy = false, floating = false, inputRef } = props;
  const id = useId();
  const t = useMessages().guests.search;
  const { text, choices, total, active, showList } = search;
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          className="input w-full"
          value={text}
          maxLength={100}
          placeholder={t.hint}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={`${id}-list`}
          aria-activedescendant={showList && active >= 0 ? `${id}-${active}` : undefined}
          aria-busy={isBusy}
          onBlur={search.close}
          onKeyDown={search.onKeyDown}
          onChange={(event) => {
            search.type(event.target.value);
            onType?.();
          }}
        />
        <div hidden={!showList} className={`card mt-1 p-1 ${floating ? "absolute inset-x-0 top-full z-10 shadow-lg" : ""}`}>
          <ul id={`${id}-list`} role="listbox" aria-label={t.list} className="max-h-72 overflow-y-auto">
            {showList &&
              choices.map((choice, i) => {
                const isInvited = choice.kind !== "new" && choice.isInvited;
                const detail = detailOf(choice);
                return (
                  <li
                    key={choice.id}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    aria-disabled={isInvited}
                    className={`flex min-h-11 flex-col justify-center rounded-lg px-3 py-2 break-words ${isInvited ? "text-muted" : "cursor-pointer"} ${i === active ? "bg-line" : ""}`}
                    onMouseEnter={() => search.setActive(i)}
                    // Keeps focus in the field, so blur doesn't close the list before the click.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onChoose(choice)}
                  >
                    <span>{choice.kind === "new" ? t.createNamed(choice.name) : choice.name}</span>
                    {detail && <span className="font-normal text-muted">{detail}</span>}
                  </li>
                );
              })}
          </ul>
          {total > choices.length && <p className="px-3 py-2 font-normal text-muted">{t.more(choices.length, total)}</p>}
        </div>
      </div>
    </>
  );
}
