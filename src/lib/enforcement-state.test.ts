import { describe, it, expect } from "vitest";
import { isSuspended, type EnforcementState } from "./enforcement-state";

const state = (over: Partial<EnforcementState>): EnforcementState => ({
  suspended: false,
  suspendedUntil: null,
  reason: null,
  ...over,
});

describe("isSuspended", () => {
  it("is false when there is no state at all (fail-closed: keep enforcing)", () => {
    expect(isSuspended(null)).toBe(false);
  });

  it("is false when the server says enforcement is active", () => {
    expect(isSuspended(state({ suspended: false, suspendedUntil: Date.now() + 60_000 }))).toBe(false);
  });

  it("is true while a time-boxed suspension is still running", () => {
    expect(isSuspended(state({ suspended: true, suspendedUntil: Date.now() + 60_000 }))).toBe(true);
  });

  it("is false once the suspension has expired", () => {
    expect(isSuspended(state({ suspended: true, suspendedUntil: Date.now() - 1 }))).toBe(false);
  });

  it("treats a suspension with no end time as active", () => {
    expect(isSuspended(state({ suspended: true, suspendedUntil: null }))).toBe(true);
  });

  it("honours an explicit 'now' for deterministic boundary checks", () => {
    const now = 1_800_000_000_000;
    expect(isSuspended(state({ suspended: true, suspendedUntil: now - 1 }), now)).toBe(false);
    expect(isSuspended(state({ suspended: true, suspendedUntil: now + 1 }), now)).toBe(true);
  });
});
