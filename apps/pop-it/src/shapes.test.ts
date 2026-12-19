import { describe, expect, it } from "vitest";
import { SHAPE_IDS } from "./shapes";

describe("shapes", () => {
  it("has ten unique shapes that can grow by adding data", () => {
    expect(SHAPE_IDS).toHaveLength(10);
    expect(new Set(SHAPE_IDS).size).toBe(10);
  });
});
