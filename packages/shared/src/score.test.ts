import { describe, expect, it } from "vitest";
import { nextBest, scoreAfterBubble, scoreAfterPiece, scoreAfterShape } from "./score";
import { nextRound, shuffle } from "./shuffle";

describe("score", () => {
  it("only adds points", () => {
    expect(scoreAfterPiece(0)).toBe(10);
    expect(scoreAfterBubble(10)).toBe(11);
    expect(scoreAfterShape(11)).toBe(16);
    expect(nextBest(12, 16)).toBe(16);
    expect(nextBest(20, 16)).toBe(20);
  });
});

describe("shuffle", () => {
  it("keeps every item", () => {
    const items = ["a", "b", "c", "d"];
    expect(shuffle(items, () => 0.3).sort()).toEqual(items);
  });

  it("does not start a new round with the previous last shape", () => {
    const shapes = [{ id: "a" }, { id: "b" }, { id: "c" }];
    let n = 0;
    const random = () => {
      n += 1;
      return 0;
    };
    const order = nextRound(shapes, "a", random);
    expect(order[0]?.id).not.toBe("a");
    expect(order.map((s) => s.id).sort()).toEqual(["a", "b", "c"]);
    expect(n).toBeGreaterThan(0);
  });
});
