/**
 * Deterministic answers built only from the curated FAQ chunks.
 *
 * Used for child profiles: no question text leaves the browser, and no model
 * provider is called. Keeping this in `shared/` (with no DB imports) makes the
 * no-external-call property easy to test.
 */
export type FaqAnswerSource = {
  title: string;
  content: string;
  category?: string;
};

const FALLBACK =
  "I don't have a specific answer for that yet. Try asking about digital safety, screen-time agreements, breathing exercises, or the Cyber-Safe Quiz.";

/** Strip the `[category]` prefix and cap length so an answer stays readable. */
function clean(text: string): string {
  return text.replace(/^\[[^\]]*\]\s*/, "").trim().slice(0, 420);
}

export function buildFaqOnlyAnswer(chunks: FaqAnswerSource[]): string {
  const usable = (chunks ?? [])
    .filter((c) => c && clean(c.content).length > 0)
    .slice(0, 2);
  if (usable.length === 0) return FALLBACK;

  return usable
    .map((c) => `${clean(c.title)}: ${clean(c.content)}`)
    .join("\n\n");
}
