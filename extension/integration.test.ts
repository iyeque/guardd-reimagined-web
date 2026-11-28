/**
 * End-to-end test of the extension's enforcement path.
 *
 * The unit tests cover the shared engine, but they cannot see how the extension
 * *calls* it. Two real bugs slipped through exactly that gap: background.js
 * invoked chapter functions on the wrong global (`DGRules` instead of
 * `DGChapters`), and passed a bare array where `evaluateChapterCollection`
 * expects `{ chapters }`. Both only surface against live data, so the suite
 * stayed green while the extension failed in the browser.
 *
 * This loads the actual built bundles and background.js into a VM with a
 * stubbed `chrome`, then drives the same entry points the browser does.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));

/** Monday 19 Oct 2026, 21:00 Dubai (UTC+4) — inside a 20:40–09:00 window. */
const FIXED_NOW_MS = Date.parse("2026-10-19T17:00:00.000Z");

/** Blocks facebook.com, Mon–Thu 20:40–09:00 Dubai, for the whole household. */
const blockingCommitment = {
  id: 9,
  familyId: "family-test",
  title: "weekend social media times",
  terms: "No social media after 20:40",
  members: "everyone",
  rules: {
    timezone: "Asia/Dubai",
    entries: [
      {
        scope: "specific",
        domains: ["facebook.com"],
        windows: [{ days: [1, 2, 3, 4], start: "20:40", end: "09:00" }],
        appliesTo: [],
        action: "block",
      },
    ],
  },
};

const bedtimePack = {
  id: "pack-1",
  title: "Bedtime basics",
  summary: "No games at night",
  memberIds: [],
  rules: {
    timezone: "Asia/Dubai",
    entries: [
      {
        scope: "specific",
        domains: ["roblox.com"],
        windows: [{ days: [1, 2, 3, 4], start: "20:40", end: "09:00" }],
        appliesTo: [],
        action: "block",
      },
    ],
  },
};

/** The same rule, but the family has since ticked the commitment complete. */
const completedCommitment = { ...blockingCommitment, id: 12, status: "completed" };

/** The same rule, explicitly still in force. */
const pendingCommitment = { ...blockingCommitment, id: 11, status: "pending" };

function makeChrome(stored: Record<string, unknown>) {
  const local: Record<string, unknown> = { ...stored };
  const noop = () => {};
  // Records what the worker pushes to DNR, so a rule set can be asserted on.
  const pushed: Array<{ id: number; condition?: Record<string, unknown> }> = [];
  return {
    local,
    pushed,
    api: {
      runtime: {
        getURL: (p: string) => `chrome-extension://dg-test/${p}`,
        onInstalled: { addListener: noop },
        onStartup: { addListener: noop },
        onMessage: { addListener: noop },
      },
      alarms: { create: noop, onAlarm: { addListener: noop } },
      storage: {
        local: {
          async get(keys?: string | string[] | null) {
            if (keys == null) return { ...local };
            const list = Array.isArray(keys) ? keys : [keys];
            const out: Record<string, unknown> = {};
            for (const k of list) if (k in local) out[k] = local[k];
            return out;
          },
          async set(obj: Record<string, unknown>) {
            Object.assign(local, obj);
          },
        },
        sync: {
          async get() {
            return { familyAccessKey: "test-key" };
          },
        },
      },
      declarativeNetRequest: {
        async getDynamicRules() {
          return [];
        },
        async updateDynamicRules(changes: { addRules?: unknown[] }) {
          pushed.length = 0;
          pushed.push(...((changes?.addRules ?? []) as typeof pushed));
        },
      },
    },
  };
}

/** Load the real extension files into a VM and hand back its test hooks. */
function loadExtension(stored: Record<string, unknown> = {}) {
  const { api, pushed } = makeChrome(stored);
  const context = vm.createContext({ chrome: api, console });

  // Freeze the clock inside the VM's own realm, so the window arithmetic the
  // bundle performs is deterministic instead of depending on the wall clock.
  const HostDate = Date;
  context.Date = class extends HostDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(FIXED_NOW_MS);
      else super(...(args as []));
    }
  };

  // background.js pulls in its two bundles the same way the service worker does.
  context.importScripts = (...urls: string[]) => {
    for (const url of urls) {
      const file = String(url).split("/").pop() as string;
      vm.runInContext(readFileSync(join(here, file), "utf8"), context, { filename: file });
    }
  };

  vm.runInContext(readFileSync(join(here, "background.js"), "utf8"), context, {
    filename: "background.js",
  });

  const hooks = vm.runInContext("globalThis.__dgTestHooks", context) as {
    evaluateHost: (hostname: string) => Promise<{ blocked: boolean; reminded: boolean }>;
    applyRules: (commitments: unknown, chapters: unknown) => Promise<void>;
    redemptionFor: (redemptions: unknown, member: string | null, now: Date) => unknown;
  };

  expect(hooks, "background.js must expose __dgTestHooks").toBeTruthy();
  return { hooks, rules: () => pushed };
}

describe("extension enforcement path", () => {
  it("blocks a site through the real bundled engine", async () => {
    const { hooks } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: null,
    });

    const verdict = await hooks.evaluateHost("facebook.com");
    expect(verdict.blocked).toBe(true);
  });

  it("honours a live governed suspension read from the server", async () => {
    const { hooks } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: null,
      enforcementState: {
        suspended: true,
        suspendedUntil: FIXED_NOW_MS + 3_600_000,
        reason: "family evening",
      },
    });

    const verdict = await hooks.evaluateHost("facebook.com");
    expect(verdict.blocked).toBe(false);
  });

  it("re-enforces once a suspension has expired", async () => {
    const { hooks } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: null,
      enforcementState: { suspended: true, suspendedUntil: FIXED_NOW_MS - 1, reason: "family evening" },
    });

    const verdict = await hooks.evaluateHost("facebook.com");
    expect(verdict.blocked).toBe(true);
  });

  it("leaves an unrelated site alone", async () => {
    const { hooks } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: null,
    });

    const verdict = await hooks.evaluateHost("example.com");
    expect(verdict.blocked).toBe(false);
  });

  it("survives an empty chapter list", async () => {
    // Regression: threw "collection.chapters is not iterable" because the
    // extension passed a bare array instead of { chapters }.
    const { hooks } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: null,
    });

    const verdict = await hooks.evaluateHost("facebook.com");
    expect(verdict.blocked).toBe(true);
  });

  it("blocks from a content pack alone", async () => {
    // Regression: threw "DGRules.evaluateChapterCollection is not a function"
    // because the chapter functions were called on the wrong global.
    const { hooks } = loadExtension({
      commitments: [],
      chapters: [bedtimePack],
      member: null,
    });

    const verdict = await hooks.evaluateHost("roblox.com");
    expect(verdict.blocked).toBe(true);
  });

  it("builds dynamic rules from commitments and chapters", async () => {
    const { hooks } = loadExtension();

    // Throws if either the namespace or the chapter shape regresses.
    await hooks.applyRules([blockingCommitment], [bedtimePack]);
  });

  it("builds dynamic rules from an empty configuration", async () => {
    const { hooks } = loadExtension();
    await hooks.applyRules([], []);
  });

  // A completed commitment is history. The API still returns it — the web app
  // needs it for the history view — so the extension has to skip it, or the
  // family ticks a commitment complete and the site stays blocked forever.
  it("does not block for a commitment marked complete", async () => {
    const { hooks } = loadExtension({
      commitments: [completedCommitment],
      chapters: [],
      member: null,
    });

    const verdict = await hooks.evaluateHost("facebook.com");
    expect(verdict.blocked).toBe(false);
  });

  it("still blocks for a commitment that is not complete", async () => {
    const { hooks } = loadExtension({
      commitments: [pendingCommitment],
      chapters: [],
      member: null,
    });

    const verdict = await hooks.evaluateHost("facebook.com");
    expect(verdict.blocked).toBe(true);
  });

  it("installs no network rule for a completed commitment", async () => {
    const { hooks, rules } = loadExtension();
    await hooks.applyRules([completedCommitment], []);
    expect(rules()).toEqual([]);
  });

  it("installs a network rule for a commitment still in force", async () => {
    const { hooks, rules } = loadExtension();
    await hooks.applyRules([pendingCommitment], []);

    expect(rules()).toHaveLength(1);
    expect(rules()[0].condition?.requestDomains).toEqual(["facebook.com"]);
  });

  it("ignores a completed commitment while still enforcing content packs", async () => {
    const { hooks, rules } = loadExtension();
    await hooks.applyRules([completedCommitment], [bedtimePack]);
    // The completed commitment contributes no rule; the content pack still does.
    expect(rules()).toHaveLength(1);
    expect(rules()[0].condition?.requestDomains).toEqual(["roblox.com"]);
  });
});

// A points redemption must lift the extension's block too, not just the desktop
// hosts block. The lift is member-scoped and lasts only until expiresAt.
describe("redemption lifts the extension block", () => {
  const activeFor = (memberId: string) => ({
    id: 1,
    memberId,
    pointsSpent: 10,
    minutesGranted: 5,
    expiresAt: FIXED_NOW_MS + 5 * 60 * 1000,
    createdAt: FIXED_NOW_MS,
  });

  it("installs no block while a redemption is active for the selected member", async () => {
    const { hooks, rules } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: "Elise",
      redemptions: [activeFor("Elise")],
    });
    await hooks.applyRules([blockingCommitment], []);
    expect(rules()).toEqual([]);
    expect((await hooks.evaluateHost("facebook.com")).blocked).toBe(false);
  });

  it("does not lift a different member's block", async () => {
    const { hooks, rules } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: "Elise",
      redemptions: [activeFor("Ben")],
    });
    await hooks.applyRules([blockingCommitment], []);
    expect(rules()).toHaveLength(1);
    expect((await hooks.evaluateHost("facebook.com")).blocked).toBe(true);
  });

  it("re-blocks once the redemption has expired", async () => {
    const { hooks, rules } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: "Elise",
      redemptions: [{ ...activeFor("Elise"), expiresAt: FIXED_NOW_MS - 1000 }],
    });
    await hooks.applyRules([blockingCommitment], []);
    expect(rules()).toHaveLength(1);
    expect((await hooks.evaluateHost("facebook.com")).blocked).toBe(true);
  });

  it("a family-wide redemption lifts the block even with no member selected", async () => {
    const { hooks, rules } = loadExtension({
      commitments: [blockingCommitment],
      chapters: [],
      member: null,
      redemptions: [activeFor("everyone")],
    });
    await hooks.applyRules([blockingCommitment], []);
    expect(rules()).toEqual([]);
    expect((await hooks.evaluateHost("facebook.com")).blocked).toBe(false);
  });

  it("redemptionFor matches case-insensitively and ignores expired rows", () => {
    const { hooks } = loadExtension();
    const now = new Date(FIXED_NOW_MS);
    const r = activeFor("Elise");
    expect(hooks.redemptionFor([r], "elise", now)).toBeTruthy();
    expect(hooks.redemptionFor([r], "Ben", now)).toBeNull();
    expect(hooks.redemptionFor([{ ...r, expiresAt: FIXED_NOW_MS - 1 }], "Elise", now)).toBeNull();
    expect(hooks.redemptionFor([], "Elise", now)).toBeNull();
  });
});
