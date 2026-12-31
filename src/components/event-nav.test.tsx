import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { renderInEnglish } from "@/test-render";
import { EventNav } from "./event-nav";

const route = vi.hoisted((): { segment: string | null } => ({ segment: null }));
vi.mock("next/navigation", () => ({ useSelectedLayoutSegment: () => route.segment }));

afterEach(cleanup);

it("links to the pages of the party", () => {
  route.segment = null;

  renderInEnglish(<EventNav eventId="party" />);

  const links = screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
  expect(screen.getByRole("navigation", { name: "Party pages" })).toBeDefined();
  expect(links).toEqual([
    ["Summary", "/events/party"],
    ["Ideas", "/events/party/ideas"],
    ["Guests", "/events/party/guests"],
  ]);
});

it.each([
  { page: "the party", segment: null, current: "Summary" },
  { page: "the ideas", segment: "ideas", current: "Ideas" },
  { page: "adding ideas", segment: "add", current: "Ideas" },
  { page: "the guests", segment: "guests", current: "Guests" },
])("marks $current as the current page on $page", ({ segment, current }) => {
  route.segment = segment;

  renderInEnglish(<EventNav eventId="party" />);

  const marked = screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page");
  expect(marked.map((link) => link.textContent)).toEqual([current]);
});

it("shows an icon beside each name without announcing it", () => {
  route.segment = null;

  renderInEnglish(<EventNav eventId="party" />);

  const icons = screen.getAllByRole("link").map((link) => link.querySelector("svg")?.getAttribute("aria-hidden"));
  expect(icons).toEqual(["true", "true", "true"]);
});
