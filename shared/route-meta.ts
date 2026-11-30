/**
 * Single source of truth for public route SEO metadata.
 *
 * Used by the SPA at runtime (canonical + og:url + title/description) and by
 * scripts/prerender.ts at build time. Keeping one list means a prerendered
 * page can never claim a different title from the one React sets on navigation.
 *
 * `snapshot` is the small static text block written into prerendered HTML so
 * crawlers and social-preview bots that do not run JavaScript still see real
 * content. React replaces it on mount; it is a crawler fallback, not a second
 * copy of the UI.
 */
export const SITE_ORIGIN = "https://digitalguardianwellness.org";

export type RouteMeta = {
  title: string;
  description: string;
  snapshot: string[];
};

export const ROUTE_META: Record<string, RouteMeta> = {
  "/": {
    title: "Digital Guardian Wellness - Digital Wellness Reimagined",
    description: "Take control of your digital life with DigitalGuard. Screen time management, digital wellness, and online safety for families.",
    snapshot: [
      "Digital Guardian Wellness helps families build healthy screen-time habits together, without surveillance or shaming.",
      "Create shared family commitments, agree on screen-free windows and the sites they cover, and track progress as a household.",
      "A free Chrome extension enforces the agreement at the browser level. A privacy-first desktop app is available in early access.",
    ],
  },
  "/screen-time": {
    title: "Screen Time Management | Digital Guardian",
    description: "Tools and guides to manage screen time for your family.",
    snapshot: [
      "Practical screen time management starts with an agreement your family writes together, not a rule imposed on them.",
      "Set agreed screen-free windows, choose the sites they cover, and let a reminder or a block mark the boundary.",
      "The free extension enforces browser-level boundaries; the desktop app enforces at the operating-system level.",
    ],
  },
  "/family-agreements": {
    title: "Family Digital Agreements | Digital Guardian",
    description: "Shared rules families set together for healthy technology use.",
    snapshot: [
      "A family digital agreement is a short, shared set of rules about technology that everyone in the household agrees to.",
      "Write it together, keep it visible, and revisit it as routines change — the agreement belongs to the family, not to an app.",
      "Turn any agreement into a trackable commitment with milestones, points and an optional parent PIN.",
    ],
  },
  "/family-commitments": {
    title: "Family Commitments | Digital Guardian",
    description: "Create and track shared family commitments for healthy technology use.",
    snapshot: [
      "Create a commitment, choose the sites and times it covers, and agree on the members it applies to.",
      "Milestones break a commitment into smaller steps; points can be redeemed for extra screen time.",
      "The free browser extension reads your commitments and enforces them. Pair the privacy-first desktop app for OS-level enforcement.",
    ],
  },
  "/workshop": {
    title: "Family Workshop | Digital Guardian",
    description: "Interactive digital wellness workshops for families and schools.",
    snapshot: [
      "Interactive, facilitator-led sessions that help families talk about screen time, online safety and healthy routines.",
      "Workshops are designed for schools, parent groups and community organisations.",
    ],
  },
  "/workshops": {
    title: "Workshops | Digital Guardian",
    description: "Interactive workshops and stories for the whole family.",
    snapshot: [
      "Browse digital wellness workshops and stories designed for the whole family.",
      "Sessions cover screen-time boundaries, online safety, privacy and building agreements children help write.",
    ],
  },
  "/course": {
    title: "Course | Digital Guardian",
    description: "Digital wellness course for families.",
    snapshot: [
      "A short digital wellness course that walks families through setting boundaries, writing an agreement and keeping it.",
      "Each section is practical and can be used at home or in a school setting.",
    ],
  },
  "/blog": {
    title: "Digital Wellness Blog | Digital Guardian",
    description: "Curated articles on screen time, online safety, privacy, and digital wellness for families.",
    snapshot: [
      "Curated articles on screen time, online safety, privacy and digital wellness for families.",
      "Practical guidance written for parents and children, with no product pitch in the middle of the advice.",
    ],
  },
  "/videos": {
    title: "Video Resources | Digital Guardian",
    description: "Curated YouTube videos on internet safety, screen time, and digital citizenship for families and kids.",
    snapshot: [
      "Curated videos on internet safety, screen time and digital citizenship for families and kids.",
      "A shortlist of useful material, chosen so families do not have to search through hundreds of clips.",
    ],
  },
  "/community": {
    title: "Community Hub | Digital Guardian",
    description: "Connect with regional content packs and curated digital wellness discussions.",
    snapshot: [
      "A community hub with regional content packs and curated digital wellness discussions.",
      "Families can share what worked in their own routines and learn from other households.",
    ],
  },
  "/games": {
    title: "Educational Games | Digital Guardian",
    description: "Interactive games teaching digital wellness and online safety to kids.",
    snapshot: [
      "Short, interactive games that teach digital wellness and online safety to kids.",
      "Each game turns an abstract idea — privacy, boundaries, kindness online — into something a child can practise.",
    ],
  },
  "/desktop": {
    title: "Desktop App — Early Access | Digital Guardian",
    description: "The privacy-first way to enforce family commitments at the OS level. Join the desktop app early-access waitlist (Windows alpha, macOS coming).",
    snapshot: [
      "A privacy-first desktop app that enforces family commitments at the operating-system level without browser-wide permissions.",
      "The Windows alpha is available to an early-access waitlist; macOS is planned.",
      "Closing the app does not lift an agreement: enforcement follows the family's policy, not the process lifetime.",
    ],
  },
  "/privacy-policy": {
    title: "Privacy Policy | Digital Guardian",
    description: "How Digital Guardian Wellness handles family data, device keys and local enforcement.",
    snapshot: [
      "Family data is scoped to the family's access key. The desktop app enforces locally and does not read browsing content.",
      "The browser extension reads only the current hostname to decide whether a site is covered by an agreement.",
      "Read the full privacy policy for data retention, your rights and contact details.",
    ],
  },
  "/terms-of-service": {
    title: "Terms of Service | Digital Guardian",
    description: "Terms governing use of Digital Guardian Wellness.",
    snapshot: [
      "Terms governing use of the Digital Guardian Wellness website, browser extension and desktop app.",
      "Family commitments are agreements between the people in a household; the tools help record and track them.",
    ],
  },
  "/cookie-policy": {
    title: "Cookie Policy | Digital Guardian",
    description: "Which cookies Digital Guardian Wellness uses and why.",
    snapshot: [
      "An explanation of the cookies and local storage used by Digital Guardian Wellness and why each is needed.",
      "Analytics run only after you accept cookie consent.",
    ],
  },
  // Redirect aliases: metadata only — these never get their own prerendered file.
  "/privacy": {
    title: "Privacy Policy | Digital Guardian",
    description: "How Digital Guardian Wellness handles family data, device keys and local enforcement.",
    snapshot: [],
  },
  "/terms": {
    title: "Terms of Service | Digital Guardian",
    description: "Terms governing use of Digital Guardian Wellness.",
    snapshot: [],
  },
};

/** Routes that get a real prerendered HTML file. Private/utility routes and
 *  redirect aliases are deliberately absent. */
export const PRERENDER_ROUTES = [
  "/",
  "/screen-time",
  "/family-agreements",
  "/family-commitments",
  "/workshops",
  "/workshop",
  "/course",
  "/blog",
  "/videos",
  "/community",
  "/games",
  "/desktop",
  "/privacy-policy",
  "/terms-of-service",
  "/cookie-policy",
];
