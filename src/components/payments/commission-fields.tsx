"use client";

import { useState, type ReactElement } from "react";
import { useMessages } from "@/i18n/client";
import type { CommissionSource } from "@/lib/database.types";
import type { Payment } from "@/utils/payments";

interface CommissionFieldsProps {
  readonly saved?: Pick<Payment, "commission" | "commission_by"> | undefined;
}

const SOURCES: ReadonlyArray<CommissionSource> = ["bank", "store", "other"];

export function CommissionFields({ saved }: CommissionFieldsProps): ReactElement {
  const { payments: t } = useMessages();
  const commission = saved?.commission || "";
  const [hasCommission, setHasCommission] = useState(commission !== "");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="field">
        {t.commission}
        <input
          className="input w-full"
          type="number"
          inputMode="decimal"
          name="commission"
          min="0"
          max="9999999999"
          step="0.01"
          defaultValue={commission}
          placeholder={t.commissionHint}
          onChange={(event) => setHasCommission(event.target.value !== "")}
        />
      </label>
      {hasCommission && (
        <label className="field">
          {t.chargedBy}
          <select className="input w-full" name="commission_by" defaultValue={saved?.commission_by ?? ""}>
            <option value="">{t.notSaid}</option>
            {SOURCES.map((source) => (
              <option key={source} value={source}>
                {t.source[source]}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
