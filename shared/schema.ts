import { pgTable, serial, text, timestamp, integer, boolean, jsonb, primaryKey } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const contactMessages = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const mentorApplications = pgTable("mentor_applications", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  specialty: text("specialty").notNull(),
  bio: text("bio").notNull(),
  status: text("status").default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const communityEvents = pgTable("community_events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  location: text("location").notNull(),
  date: text("date").notNull(),
  time: text("time").notNull(),
  type: text("type").notNull(),
  url: text("url").notNull(),
  organizer: text("organizer").notNull(),
  status: text("status").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const trendingDiscussions = pgTable("trending_discussions", {
  id: serial("id").primaryKey(),
  platform: text("platform").notNull(),
  community: text("community").notNull(),
  title: text("title").notNull(),
  url: text("url").notNull(),
  hotness: text("hotness").notNull(),
  replies: text("replies").notNull(),
  postedAt: text("posted_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const syncMetadata = pgTable("sync_metadata", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull(),
});

export const siteClaims = pgTable("site_claims", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  value: text("value").notNull(),
  label: text("label").notNull(),
  context: text("context").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSiteClaimSchema = createInsertSchema(siteClaims).omit({ id: true, updatedAt: true });
export type SiteClaim = typeof siteClaims.$inferSelect;
export type InsertSiteClaim = z.infer<typeof insertSiteClaimSchema>;

export const faqChunks = pgTable("faq_chunks", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull(),
});

/**
 * Per-family access credentials — one row per DEVICE, not per family.
 *
 * A family with two parents on two laptops needs both to see the same
 * commitments, so each device holds its own independently revocable token. The
 * first token is minted by the family's first commitment; further devices pair
 * by presenting an existing valid token.
 *
 * `familyId` alone is never a credential — it is guessable (`default-family`)
 * and proves nothing on its own.
 */
export const familyAccess = pgTable(
  "family_access",
  {
    familyId: text("family_id").notNull(),
    token: text("token").notNull(),
    /** Human label so a family can tell devices apart when revoking. */
    label: text("label"),
    createdAt: timestamp("created_at").defaultNow(),
    lastUsedAt: timestamp("last_used_at"),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.familyId, t.token] }),
  }),
);

export const familyContentPacks = pgTable("family_content_packs", {
  id: serial("id").primaryKey(),
  familyId: text("family_id").notNull(),
  packId: text("pack_id").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  memberIds: text("member_ids").notNull().default("[]"),
  rules: jsonb("rules").$type<CommitmentRules | null>(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export type TimeWindow = {
  days: number[];
  start: string;
  end: string;
};

export type RuleEntry = {
  /**
   * "specific" = only `domains`. "all" = every site. "all-except" = every site
   * except `exceptDomains`. Absent on rules authored before the scope control
   * existed, where an empty `domains` array means "all".
   */
  scope?: "specific" | "all" | "all-except";
  domains: string[];
  /** Only meaningful for a blanket rule: the sites the window never touches. */
  exceptDomains?: string[];
  windows: TimeWindow[];
  appliesTo: string[];
  action: "block" | "remind";
  /**
   * Escalation: if set, after this many "remind" dismissals the rule
   * escalates to a hard block for the rest of the night. Null/absent means
   * the reminder never escalates (soft enforcement only).
   */
  dismissalsBeforeBlock?: number | null;
};

export type CommitmentRules = {
  timezone: string;
  entries: RuleEntry[];
};

export const familyCommitments = pgTable("family_commitments", {
  id: serial("id").primaryKey(),
  familyId: text("family_id").notNull(),
  title: text("title").notNull(),
  terms: text("terms").notNull(),
  members: text("members").notNull(),
  status: text("status").notNull().default("pending"),
  ledgerHash: text("ledger_hash"),
  metadataCid: text("metadata_cid"),
  // Structured enforcement rules read by the Commitment Extension. Null on
  // every pre-existing row, and null must mean "enforce nothing".
  rules: jsonb("rules").$type<CommitmentRules | null>(),
  startedAt: timestamp("started_at").defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const familyCommitmentMilestones = pgTable("family_commitment_milestones", {
  id: serial("id").primaryKey(),
  commitmentId: serial("commitment_id").references(() => familyCommitments.id),
  label: text("label").notNull(),
  targetDate: text("target_date"),
  completedAt: timestamp("completed_at"),
});

/**
 * Extra screen time a member has redeemed with points.
 *
 * This is the bridge between the two enforcement layers: the desktop app writes
 * a row here when a member redeems, and the browser extension reads the active
 * rows so a redemption lifts BOTH the hosts block and the extension's DNR block
 * — not just one. `memberId` is encrypted at rest like commitment members, and
 * the lift is member-scoped: only the redeeming member's block is suppressed.
 */
export const familyRedemptions = pgTable("family_redemptions", {
  id: serial("id").primaryKey(),
  familyId: text("family_id").notNull(),
  memberId: text("member_id").notNull(),
  pointsSpent: integer("points_spent").notNull(),
  minutesGranted: integer("minutes_granted").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
export type FamilyRedemption = typeof familyRedemptions.$inferSelect;

/**
 * Optional, opt-in parent gate. A family with NO row here stays on the honor
 * system (nothing is gated). Once a parent sets a PIN, sensitive server writes
 * (mark complete, redeem) require it. The PIN and the one-time recovery code are
 * stored only as scrypt hashes with per-secret salts; failedAttempts/lockedUntil
 * rate-limit guessing. Reset is via the recovery code or an admin.
 */
export const familyParentGate = pgTable("family_parent_gate", {
  familyId: text("family_id").primaryKey(),
  pinHash: text("pin_hash").notNull(),
  pinSalt: text("pin_salt").notNull(),
  recoveryHash: text("recovery_hash").notNull(),
  recoverySalt: text("recovery_salt").notNull(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
export type FamilyParentGate = typeof familyParentGate.$inferSelect;

export const assessmentAnalytics = pgTable("assessment_analytics", {
  id: serial("id").primaryKey(),
  assessmentId: text("assessment_id").notNull(),
  moduleId: text("module_id").notNull(),
  workshopId: text("workshop_id"),
  totalQuestions: integer("total_questions").notNull(),
  correctCount: integer("correct_count").notNull(),
  score: integer("score").notNull(),
  passed: text("passed").notNull(),
  completedAt: timestamp("completed_at").defaultNow(),
});

export const insertAssessmentAnalyticsSchema = createInsertSchema(assessmentAnalytics).omit({
  id: true,
  completedAt: true,
});

export const curatedContent = pgTable("curated_content", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // "discussion" | "event"
  title: text("title").notNull(),
  url: text("url"),
  description: text("description"),
  platform: text("platform"),
  community: text("community"),
  hotness: text("hotness"),
  postedAt: text("posted_at"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertCuratedContentSchema = createInsertSchema(curatedContent);
export type CuratedContent = typeof curatedContent.$inferSelect;
export type InsertCuratedContent = typeof curatedContent.$inferInsert;

export const stories = pgTable("stories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  message: text("message").notNull(),
  workshops: text("workshops").notNull().default(""),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStorySchema = createInsertSchema(stories).omit({ id: true, createdAt: true });
export type Story = typeof stories.$inferSelect;
export type InsertStory = z.infer<typeof insertStorySchema>;

export type AssessmentAnalytics = typeof assessmentAnalytics.$inferSelect;
export type InsertAssessmentAnalytics = z.infer<typeof insertAssessmentAnalyticsSchema>;

export const insertMessageSchema = createInsertSchema(contactMessages);
export const insertMentorApplicationSchema = createInsertSchema(mentorApplications);
export const insertEventSchema = createInsertSchema(communityEvents);
export const insertDiscussionSchema = createInsertSchema(trendingDiscussions);
export const insertFaqChunkSchema = createInsertSchema(faqChunks);

export type Message = typeof contactMessages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type MentorApplication = typeof mentorApplications.$inferSelect;
export type InsertMentorApplication = z.infer<typeof insertMentorApplicationSchema>;
export type CommunityEvent = typeof communityEvents.$inferSelect;
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type TrendingDiscussion = typeof trendingDiscussions.$inferSelect;
export type InsertDiscussion = z.infer<typeof insertDiscussionSchema>;
export type FaqChunk = typeof faqChunks.$inferSelect;
export type InsertFaqChunk = z.infer<typeof insertFaqChunkSchema>;

export const insertFamilyCommitmentSchema = createInsertSchema(familyCommitments).extend({
  // drizzle-zod does not narrow a `$type`d jsonb column, so the inferred type
  // widens to drizzle's base `Json` (which includes `string`/`number`) and no
  // longer satisfies drizzle's insert signature. Pin it here so the whole
  // codebase sees the real type instead of every call site needing a cast.
  // Runtime validation lives in routes.ts's `commitmentRulesSchema`.
  rules: z.custom<CommitmentRules | null>(),
});
export const insertFamilyMilestoneSchema = createInsertSchema(familyCommitmentMilestones);

export type FamilyCommitment = typeof familyCommitments.$inferSelect;
export type InsertFamilyCommitment = z.infer<typeof insertFamilyCommitmentSchema>;
export type FamilyCommitmentMilestone = typeof familyCommitmentMilestones.$inferSelect;
export type InsertFamilyCommitmentMilestone = z.infer<typeof insertFamilyMilestoneSchema>;

export const insertFamilyContentPackSchema = createInsertSchema(familyContentPacks);
export type FamilyContentPack = typeof familyContentPacks.$inferSelect;
export type InsertFamilyContentPack = typeof familyContentPacks.$inferInsert;

// Desktop app early-access waitlist. Email is unique so a repeat signup is a
// no-op rather than a duplicate row; `platform` segments the macOS waitlist
// (genuinely not built yet) from the Windows alpha interest.
export const desktopWaitlist = pgTable("desktop_waitlist", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  platform: text("platform").notNull().default("both"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDesktopWaitlistSchema = createInsertSchema(desktopWaitlist)
  .omit({ id: true, createdAt: true })
  .extend({
    email: z.string().trim().toLowerCase().email().max(254),
    platform: z.enum(["windows", "macos", "both"]).default("both"),
  });
export type DesktopWaitlist = typeof desktopWaitlist.$inferSelect;
export type InsertDesktopWaitlist = z.infer<typeof insertDesktopWaitlistSchema>;

// Governed suspension of family enforcement. The device never decides: the
// client reads this state on sync and applies the hosts block only while the
// state is inactive/expired. One row per family; the audit table is append-only
// so a suspension is attributable and time-boxed rather than a tray toggle.
export const familyEnforcementState = pgTable("family_enforcement_state", {
  familyId: text("family_id").primaryKey(),
  suspended: boolean("suspended").notNull().default(false),
  suspendedUntil: timestamp("suspended_until"),
  reason: text("reason"),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const familyEnforcementAudit = pgTable("family_enforcement_audit", {
  id: serial("id").primaryKey(),
  familyId: text("family_id").notNull(),
  action: text("action").notNull(), // "suspend" | "resume" | "expired"
  reason: text("reason"),
  minutes: integer("minutes"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export type FamilyEnforcementState = typeof familyEnforcementState.$inferSelect;
export type FamilyEnforcementAudit = typeof familyEnforcementAudit.$inferSelect;
