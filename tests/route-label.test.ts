import { describe, expect, it } from "vitest";
import { routeCode, routeName } from "../lib/trains";

describe("one route label everywhere", () => {
  it("whole-city searches show (all)", () => {
    expect(`${routeCode("NDLS")} → ${routeCode("ALJN")}`).toBe("Delhi (all) → ALJN");
    expect(routeName("NDLS")).toBe("Delhi (all)");
  });
  it("single stations show name and code", () => {
    expect(routeName("ALJN")).toMatch(/\(ALJN\)$/);
    expect(routeCode("BSB")).toBe("BSB");
  });
});
