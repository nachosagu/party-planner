import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actions from "@/app/events/payment-actions";
import { renderInEnglish } from "@/test-render";
import { readPayment, type Payment } from "@/utils/payments";
import { ItemPayments } from "./item-payments";

vi.mock("@/app/events/payment-actions", () => ({
  addPayment: vi.fn(async () => "payment-1"),
  prepareUpload: vi.fn(async () => ({ id: "file-1", url: "http://storage/upload" })),
  saveAttachment: vi.fn(async () => undefined),
  editPayment: vi.fn(async () => undefined),
  setPaymentStatus: vi.fn(async () => undefined),
  setDepositReturned: vi.fn(async () => undefined),
  undoDepositReturned: vi.fn(async () => undefined),
  removePayment: vi.fn(async () => undefined),
  removeAttachment: vi.fn(async () => undefined),
}));

const payment: Payment = {
  id: "payment-0", event_id: "party", item_id: "cake", amount: 300, commission: 0, commission_by: null, method: "cash",
  paid_on: "2026-12-01", labels: [], deposit: 0, deposit_returned: null, status: "paid", created_at: "", attachments: [],
};

function setup(payments: ReadonlyArray<Payment> = []): void {
  const client = new QueryClient();
  renderInEnglish(
    <QueryClientProvider client={client}>
      <ItemPayments
        item={{ id: "cake", eventId: "party", label: "Cake", price: 1000 }}
        currency="MXN"
        payments={payments}
        knownLabels={["Balloons"]}
      />
    </QueryClientProvider>,
  );
}

const open = (): void => {
  fireEvent.click(screen.getByRole("button", { name: "Add payment", hidden: true }));
  fireEvent.change(screen.getByLabelText("Amount (MXN)"), { target: { value: "300" } });
};
const save = (): void => {
  fireEvent.click(screen.getByRole("button", { name: "Save payment", hidden: true }));
};
const button = (name: string): HTMLElement => screen.getByRole("button", { name, hidden: true });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 200 })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ItemPayments", () => {
  it("suggests labels and sends the chosen ones", async () => {
    setup();
    open();

    fireEvent.click(button("Balloons"));
    fireEvent.click(button("Final payment"));
    fireEvent.click(button("Remove label Balloons"));
    fireEvent.change(screen.getByLabelText("Labels (optional)"), { target: { value: "Rush" } });
    fireEvent.keyDown(screen.getByLabelText("Labels (optional)"), { key: "Enter" });
    save();

    await waitFor(() => expect(actions.addPayment).toHaveBeenCalledOnce());
    const [eventId, itemId, form] = vi.mocked(actions.addPayment).mock.calls[0]!;
    expect([eventId, itemId]).toEqual(["party", "cake"]);
    expect(readPayment(form)).toMatchObject({ payment: { labels: ["Final payment", "Rush"] } });
    await waitFor(() => expect(screen.queryByLabelText("Amount (MXN)")).toBeNull());
  });

  it("includes a label that was typed but not added", async () => {
    setup();
    open();

    fireEvent.change(screen.getByLabelText("Labels (optional)"), { target: { value: "Rush" } });
    save();

    await waitFor(() => expect(actions.addPayment).toHaveBeenCalledOnce());
    expect(vi.mocked(actions.addPayment).mock.calls[0]![2].getAll("label")).toEqual(["Rush"]);
  });

  it("uploads receipts apart from the payment", async () => {
    setup();
    open();
    const file = new File(["x"], "receipt.png", { type: "image/png" });

    fireEvent.change(screen.getByLabelText("Receipts (optional)"), { target: { files: [file] } });
    save();

    await waitFor(() => expect(actions.saveAttachment).toHaveBeenCalledWith("payment-1", "file-1", "receipt.png"));
    expect(fetch).toHaveBeenCalledWith("http://storage/upload", expect.objectContaining({ method: "PUT", body: file }));
    expect(vi.mocked(actions.addPayment).mock.calls[0]![2].has("files")).toBe(false);
  });

  it("refuses files it can't keep before saving anything", () => {
    setup();
    open();

    fireEvent.change(screen.getByLabelText("Receipts (optional)"), {
      target: { files: [new File(["x"], "page.html", { type: "text/html" })] },
    });
    save();

    expect(screen.getByText("page.html: only pictures and PDFs.")).toBeTruthy();
    expect(actions.addPayment).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the payment can't be saved", async () => {
    vi.mocked(actions.addPayment).mockRejectedValueOnce(new Error("offline"));
    setup();
    open();

    save();

    expect(await screen.findByText("The payment wasn’t saved. Try again.")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Amount (MXN)").value).toBe("300");
  });

  it("suggests the whole payment as the deposit", () => {
    setup();
    open();

    fireEvent.click(screen.getByLabelText("Includes a security deposit"));

    expect(screen.getByLabelText<HTMLInputElement>("Security deposit amount").value).toBe("300");
  });

  describe("editing", () => {
    const saved: Payment = {
      ...payment, commission: 10, commission_by: "bank", method: "transfer", labels: ["Extra"], deposit: 100, deposit_returned: 80,
    };
    const saveChanges = (): void => {
      fireEvent.click(button("Save changes"));
    };

    it("starts with what was saved", async () => {
      setup([saved]);
      fireEvent.click(button("Edit payment"));

      saveChanges();

      await waitFor(() => expect(actions.editPayment).toHaveBeenCalledOnce());
      const [id, form] = vi.mocked(actions.editPayment).mock.calls[0]!;
      expect(id).toBe("payment-0");
      expect(readPayment(form)).toEqual({
        ok: true,
        payment: {
          amount: 300, paid_on: "2026-12-01", method: "transfer", commission: 10, commission_by: "bank", deposit: 100, labels: ["Extra"],
        },
      });
      await waitFor(() => expect(screen.queryByLabelText("Amount (MXN)")).toBeNull());
    });

    it("refuses a deposit smaller than what came back", () => {
      setup([saved]);
      fireEvent.click(button("Edit payment"));

      fireEvent.change(screen.getByLabelText("Security deposit amount"), { target: { value: "79" } });
      saveChanges();

      expect(screen.getByText("The deposit can’t be less than what you already got back.")).toBeTruthy();
      expect(actions.editPayment).not.toHaveBeenCalled();
    });

    it("keeps what was typed when it can't be saved", async () => {
      vi.mocked(actions.editPayment).mockRejectedValueOnce(new Error("offline"));
      setup([saved]);
      fireEvent.click(button("Edit payment"));

      fireEvent.change(screen.getByLabelText("Amount (MXN)"), { target: { value: "450" } });
      saveChanges();

      expect(await screen.findByText("The payment wasn’t saved. Try again.")).toBeTruthy();
      expect(screen.getByLabelText<HTMLInputElement>("Amount (MXN)").value).toBe("450");
    });
  });

  it("tells lost payments and deposits apart", () => {
    setup([
      { ...payment, status: "lost" },
      { ...payment, id: "payment-2", amount: 500, deposit: 500 },
    ]);

    const [lost, deposit] = screen.getAllByRole("listitem", { hidden: true });
    expect(within(lost!).getByText("Lost")).toBeTruthy();
    expect(within(deposit!).getByText("MX$500.00 security deposit to get back")).toBeTruthy();
    // Nothing of it can be lost.
    expect(within(deposit!).queryByRole("button", { name: "Mark as lost", hidden: true })).toBeNull();
  });
});
