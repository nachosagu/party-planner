import { describe, expect, it } from "vitest";
import { cleanDetail, missingDetails } from "./vendor-details";

const complete = {
  name: "Luigi’s",
  city: "Madrid",
  phone: "+34 600 111 222",
  email: "hola@luigi.example",
  website: "https://luigi.example",
  instagram: "luigi",
  address: "Calle Mayor 1",
  hours: "9-17",
  description: "Pizza",
};

describe("missingDetails", () => {
  it("lists what a vendor lacks, the ways to contact it first", () => {
    expect(missingDetails({ ...complete, phone: "", hours: "", website: "" })).toEqual(["phone", "website", "hours"]);
  });

  it("finds nothing missing in a complete vendor", () => {
    expect(missingDetails(complete)).toEqual([]);
  });
});

describe("cleanDetail", () => {
  it.each([
    { field: "phone", text: " +34 600 111 222 ", expected: "+34 600 111 222" },
    { field: "email", text: "hola@luigi.example", expected: "hola@luigi.example" },
    { field: "website", text: "luigi.example/menu", expected: "https://luigi.example/menu" },
    { field: "website", text: "http://luigi.example", expected: "http://luigi.example" },
    { field: "instagram", text: "@luigi.pizza", expected: "luigi.pizza" },
    { field: "instagram", text: "https://www.instagram.com/luigi.pizza/", expected: "luigi.pizza" },
    { field: "hours", text: "Lun a vie, 9-17", expected: "Lun a vie, 9-17" },
  ] as const)("reads $field “$text” as “$expected”", ({ field, text, expected }) => {
    expect(cleanDetail(field, text)).toBe(expected);
  });

  it.each([
    { field: "phone", text: "call me" },
    { field: "email", text: "luigi" },
    { field: "website", text: "javascript:alert(1)" },
    { field: "website", text: "not a site" },
    { field: "instagram", text: "two words" },
    { field: "name", text: "  " },
  ] as const)("refuses $field “$text”", ({ field, text }) => {
    expect(cleanDetail(field, text)).toBeNull();
  });
});
