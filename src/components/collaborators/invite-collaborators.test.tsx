import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import { InviteCollaborators } from "./invite-collaborators";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("InviteCollaborators", () => {
  it("shares the party's name and full link by WhatsApp", () => {
    renderInEnglish(<InviteCollaborators title="Ana & Leo" path="/join/abc" />);

    const href = screen.getByRole("link", { name: "Invite by WhatsApp" }).getAttribute("href") ?? "";
    const message = new URL(href).searchParams.get("text");

    expect(message).toContain("Ana & Leo");
    expect(message).toContain(`${window.location.origin}/join/abc`);
  });

  it("copies the full link", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue();
    vi.stubGlobal("navigator", { ...window.navigator, clipboard: { writeText } });
    renderInEnglish(<InviteCollaborators title="Ana & Leo" path="/join/abc" />);

    fireEvent.click(screen.getByRole("button", { name: "Copy link" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy());
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join/abc`);
  });
});
