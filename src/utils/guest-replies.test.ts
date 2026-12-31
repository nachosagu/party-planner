import { describe, expect, it } from "vitest";
import { guestReplies } from "./guest-replies";

describe("guestReplies", () => {
  it("counts everyone who comes with each guest", () => {
    const guests = [{ status: "yes", party_size: 3 }, { status: "yes", party_size: 1 }] as const;

    expect(guestReplies(guests)).toEqual({ coming: 4, waiting: 0 });
  });

  it("counts each invitation without a reply once", () => {
    const guests = [{ status: "pending", party_size: 4 }, { status: "pending", party_size: 1 }] as const;

    expect(guestReplies(guests)).toEqual({ coming: 0, waiting: 2 });
  });

  it("leaves out those who may come or won't", () => {
    const guests = [{ status: "maybe", party_size: 2 }, { status: "no", party_size: 1 }] as const;

    expect(guestReplies(guests)).toEqual({ coming: 0, waiting: 0 });
  });

  it("is zero without guests", () => {
    expect(guestReplies([])).toEqual({ coming: 0, waiting: 0 });
  });
});
