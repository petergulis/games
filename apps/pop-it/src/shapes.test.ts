import { describe, expect, it } from "vitest";
import { SHAPE_IDS } from "./shapes";

describe("shapes", () => {
  it("keeps approved shapes and grows by adding data", () => {
    expect(SHAPE_IDS.length).toBe(20);
    expect(new Set(SHAPE_IDS).size).toBe(SHAPE_IDS.length);
    for (const id of ["srdce", "jablko", "auticko", "rybka", "motyl", "hviezda", "zmrzlina", "domcek", "jednorozec"]) {
      expect(SHAPE_IDS).toContain(id);
    }
  });
});
