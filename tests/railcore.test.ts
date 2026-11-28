import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { runsLabelOf, statusOf } from "../lib/server/train-source";

describe("Rail Core mapping", () => {
  it("reads availability, RAC and the current waitlist position", () => {
    expect(statusOf("AVAILABLE-0929", "AVAILABLE")).toEqual({ kind: "AVL", count: 929 });
    expect(statusOf("GNWL13/WL9", "WAITLIST")).toEqual({ kind: "WL", count: 9 });
    expect(statusOf("PQWL 8/WL 3", "WAITLIST")).toEqual({ kind: "WL", count: 3 });
    expect(statusOf("RAC 12", "RAC")).toEqual({ kind: "RAC", count: 12 });
  });
  it("drops cancelled classes", () => {
    expect(statusOf("TRAIN CANCELLED", "TRAIN_CANCELLED")).toBeNull();
  });
  it("labels running days", () => {
    expect(runsLabelOf([0, 1, 2, 3, 4, 5, 6])).toBe("Daily");
    expect(runsLabelOf([1, 2, 3, 5, 6, 0])).toBe("Daily except Thu");
    expect(runsLabelOf([4, 0])).toBe("Sun, Thu");
  });
});
