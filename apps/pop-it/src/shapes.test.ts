import { describe, expect, it } from "vitest";
import { SHAPE_IDS } from "./shapes";

describe("shapes", () => {
  it("keeps approved shapes and grows by adding data", () => {
    expect(SHAPE_IDS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(SHAPE_IDS).size).toBe(SHAPE_IDS.length);
    for (const id of ["srdce", "jablko", "auticko", "rybka"]) {
      expect(SHAPE_IDS).toContain(id);
    }
    for (const id of ["motyl", "hviezda", "zmrzlina", "domcek", "jednorozec"]) {
      expect(SHAPE_IDS).not.toContain(id);
    }
  });
});
