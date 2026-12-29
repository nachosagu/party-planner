import { z } from "zod";
import type { PaymentAttachmentRow, PaymentRow } from "@/lib/database.types";

export interface Payment extends Readonly<PaymentRow> {
  readonly attachments: ReadonlyArray<Pick<PaymentAttachmentRow, "id" | "name">>;
}

export type PaidAmounts = Pick<Payment, "amount" | "commission" | "deposit" | "deposit_returned" | "status">;

/** Avoids results such as 0.1 + 0.2 = 0.30000000000000004. */
export const sumMoney = (amounts: ReadonlyArray<number>): number =>
  Math.round(amounts.reduce((total, amount) => total + amount, 0) * 100) / 100;

/** The part that was not a security deposit. */
const forTheItem = ({ amount, deposit }: PaidAmounts): number => amount - deposit;
/** What the vendor kept of the deposit, for example because of damages. */
const keptDeposit = ({ deposit, deposit_returned }: PaidAmounts): number =>
  deposit_returned === null ? 0 : deposit - deposit_returned;

/** The part of the deposit that should still come back. */
export const heldDeposit = ({ deposit, deposit_returned }: PaidAmounts): number => (deposit_returned === null ? deposit : 0);

/** What a payment costs in the end, without the deposit that should come back. */
export const paymentCost = (payment: PaidAmounts): number =>
  sumMoney([forTheItem(payment), keptDeposit(payment), payment.commission]);

/** What was paid towards the price. */
export const paidTowardsPrice = (payments: ReadonlyArray<PaidAmounts>): number =>
  sumMoney(payments.filter(({ status }) => status === "paid").map(forTheItem));

/** What an idea is expected to cost, counting what was already paid. */
export function expectedItemCost(price: number | null, kept: boolean, payments: ReadonlyArray<PaidAmounts>): number {
  if (!kept) return sumMoney(payments.map(paymentCost));
  const extras = payments.flatMap((payment) => [
    payment.commission,
    keptDeposit(payment),
    payment.status === "lost" ? forTheItem(payment) : 0,
  ]);
  return sumMoney([Math.max(price ?? 0, paidTowardsPrice(payments)), ...extras]);
}

export const usedLabels = (payments: ReadonlyArray<Pick<Payment, "labels">>): ReadonlyArray<string> =>
  [...new Set(payments.flatMap(({ labels }) => labels))].toSorted((a, b) => a.localeCompare(b));

const DAY = 24 * 60 * 60 * 1000;

/** Party times have no time zone. A day later the party is over in all of them. */
export const isPartyOver = (startsAt: string, now: Date): boolean => now.getTime() >= new Date(`${startsAt}Z`).getTime() + DAY;

// The same limits as the storage bucket.
export const FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"] as const;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function fileProblem({ type, size }: Pick<File, "type" | "size">): "type" | "size" | null {
  if (!FILE_TYPES.some((allowed) => allowed === type)) return "type";
  return size > MAX_FILE_SIZE ? "size" : null;
}

export const MAX_LABELS = 10;
export const MAX_LABEL_LENGTH = 50;

/** An amount as people type it, with up to two decimals. */
export const typedAmount = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/).transform(Number);
const optionalAmount = z.union([z.literal("").transform(() => 0), typedAmount]);
const paymentSchema = z.object({
  amount: typedAmount.pipe(z.number().positive()),
  paid_on: z.iso.date(),
  method: z.enum(["cash", "transfer"]),
  commission: optionalAmount,
  commission_by: z.enum(["bank", "store", "other"]).nullable(),
  deposit: typedAmount,
  labels: z.array(z.string().max(MAX_LABEL_LENGTH)).max(MAX_LABELS),
});

export type NewPayment = z.infer<typeof paymentSchema>;
export type PaymentError = "invalid" | "deposit" | "returned";
export type ReadPayment =
  | { readonly ok: true; readonly payment: NewPayment }
  | { readonly ok: false; readonly error: PaymentError };

/** Leaves out empty labels and the ones that only differ in capitals. */
export function cleanLabels(labels: ReadonlyArray<string>): string[] {
  const byName = new Map<string, string>();
  for (const label of labels.map((text) => text.trim())) {
    const key = label.toLowerCase();
    if (label !== "" && !byName.has(key)) byName.set(key, label);
  }
  return [...byName.values()];
}

/** Reads `PaymentForm`. `returned` is how much of the deposit already came back, when editing. */
export function readPayment(form: FormData, returned = 0): ReadPayment {
  const typed = paymentSchema.safeParse({
    amount: form.get("amount"),
    paid_on: form.get("paid_on"),
    method: form.get("method"),
    commission: form.get("commission") ?? "",
    commission_by: form.get("commission_by") || null,
    deposit: form.has("has_deposit") ? form.get("deposit") : "0",
    labels: cleanLabels(form.getAll("label").map(String)),
  });
  if (!typed.success) return { ok: false, error: "invalid" };
  const payment = typed.data;
  if (payment.deposit > payment.amount) return { ok: false, error: "deposit" };
  if (payment.deposit < returned) return { ok: false, error: "returned" };
  return { ok: true, payment: { ...payment, commission_by: payment.commission > 0 ? payment.commission_by : null } };
}
