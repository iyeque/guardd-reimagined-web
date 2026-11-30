import { describe, expect, it } from "vitest";
import { buildFaqOnlyAnswer, type FaqAnswerSource } from "./faq-answer";

const chunk = (over: Partial<FaqAnswerSource> = {}): FaqAnswerSource => ({
  title: "Screen-time agreements",
  content: "Families agree on screen-free windows together.",
  category: "family",
  ...over,
});

describe("buildFaqOnlyAnswer", () => {
  it("uses only curated chunk text", () => {
    const answer = buildFaqOnlyAnswer([chunk()]);
    expect(answer).toContain("Families agree on screen-free windows together.");
    expect(answer).toContain("Screen-time agreements:");
  });

  it("does not invent a model-generated answer or name a provider", () => {
    const answer = buildFaqOnlyAnswer([chunk()]);
    expect(answer.toLowerCase()).not.toContain("openrouter");
    expect(answer).not.toContain("[family]");
  });

  it("uses at most two chunks and caps each one", () => {
    const answer = buildFaqOnlyAnswer([
      chunk({ title: "A", content: "x".repeat(1000) }),
      chunk({ title: "B", content: "y".repeat(1000) }),
      chunk({ title: "C", content: "z".repeat(1000) }),
    ]);
    expect(answer).not.toContain("C:");
    for (const entry of answer.split("\n\n")) {
      const content = entry.slice(entry.indexOf(": ") + 2);
      expect(content.length).toBeLessThanOrEqual(420);
    }
  });

  it("gives a helpful fallback when no chunk has content", () => {
    expect(buildFaqOnlyAnswer([])).toContain("don't have a specific answer");
    expect(buildFaqOnlyAnswer([chunk({ content: "   " })])).toContain("don't have a specific answer");
  });
});
