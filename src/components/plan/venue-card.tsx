import type { ReactElement } from "react";
import { removePlace, setItemPrice } from "@/app/events/actions";
import { getMessages } from "@/i18n/server";
import type { EventRow, PlannedItem } from "@/lib/database.types";
import { guestsOf } from "@/utils/guest-count";
import { venueLoss } from "@/utils/venue-loss";
import { IdeaItems } from "../agreed/idea-items";
import { AutoPrice } from "../auto-submit";
import { ConfirmDelete } from "../contacts/confirm-delete";
import { MapLink } from "../map-link";
import { SubmitButton } from "../submit-button";

interface VenueCardProps {
  readonly event: EventRow;
  /** The idea for the party's place. */
  readonly item: PlannedItem;
  readonly hasPayments: boolean;
}

/** The party's venue, shown among its ideas. What it charges is a single price, or items that replace it. */
export async function VenueCard({ event, item, hasPayments }: VenueCardProps): Promise<ReactElement> {
  const { common, party } = await getMessages();
  const { place: t, decide } = party;
  const { id, name, price, agreed } = item;
  const remove = removePlace.bind(null, event.id);
  const removeLabel = common.removeNamed(name);
  const loss = venueLoss(item, hasPayments);
  return (
    <li className="card relative grid min-w-0 gap-2">
      <div>
        <p className="text-sm text-muted">{t.label}</p>
        <h3 className="text-lg font-semibold break-words">{name}</h3>
      </div>
      <IdeaItems
        idea={{ id, eventId: event.id, label: name }}
        currency={event.currency}
        guests={guestsOf(event)}
        agreed={agreed}
        estimate={price}
        header={
          agreed.length === 0 && (
            <form action={setItemPrice.bind(null, id)}>
              <label className="field">
                {t.price(event.currency)}
                <AutoPrice
                  className="input w-full"
                  name="price"
                  savedValue={price}
                  placeholder={t.priceHint}
                  aria-label={decide.priceOf(name)}
                />
              </label>
            </form>
          )
        }
        actions={
          loss === "nothing" ? (
            <form action={remove}>
              <SubmitButton className="btn-link">{removeLabel}</SubmitButton>
            </form>
          ) : (
            <ConfirmDelete action={remove} question={t.confirmRemove[loss](name)} label={removeLabel} text={removeLabel} />
          )
        }
      />
      {/* Above the button that covers the card. */}
      <div className="relative z-10 justify-self-start">
        <MapLink location={event.location} placeId={event.location_place_id} />
      </div>
    </li>
  );
}
