/**
 * Build-time static HTML generation for public routes.
 *
 * Vite emits one shared index.html shell, so JS-less crawlers and link-preview
 * bots see no page content. This writes a per-route HTML file with the correct
 * title/description/canonical/OG tags and a small text snapshot, using the SAME
 * metadata the SPA sets at runtime (shared/route-meta.ts).
 *
 * Deliberately deterministic: no browser, no network, no framework SSR. That
 * keeps deploys reliable on Vercel and avoids duplicating the component tree.
 * React clears the snapshot on mount, so it is a crawler fallback only.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRERENDER_ROUTES,
  ROUTE_META,
  SITE_ORIGIN,
  type RouteMeta,
} from "../shared/route-meta.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist", "public");
const shellPath = join(dist, "index.html");
const shell = readFileSync(shellPath, "utf8");

if (!shell.includes('<div id="root"></div>')) {
  throw new Error("[prerender] Vite shell has no empty #root — refusing to guess");
}

const ESCAPES: Record<string, string> = {
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
};
const esc = (value: string): string =>
  value.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c);

/** Remove the shell's homepage tags before inserting the per-route ones. */
function stripShellTags(html: string): string {
  return html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta name="description"[^>]*>/gi, "")
    .replace(/<meta property="og:(?:title|description|url)"[^>]*>/gi, "")
    .replace(/<meta name="twitter:(?:title|description)"[^>]*>/gi, "")
    .replace(/<link rel="canonical"[^>]*>/gi, "");
}

/** Same shallow-indent parse the sitemap uses, so workshop URLs stay in sync. */
function workshopIds(): string[] {
  try {
    const src = readFileSync(join(root, "src", "data", "workshops.ts"), "utf8");
    const matches = [...src.matchAll(/^(\s*)id:\s*"([^"]+)"/gm)];
    if (matches.length === 0) return [];
    const indent = Math.min(...matches.map((m) => m[1].length));
    return matches.filter((m) => m[1].length === indent).map((m) => m[2]);
  } catch {
    return [];
  }
}

function render(route: string, meta: RouteMeta): string {
  const url = SITE_ORIGIN + route;
  const head = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="dg-prerendered" content="${esc(route)}" />`,
  ].map((tag) => `    ${tag}`).join("\n");

  const snapshot = meta.snapshot.length
    ? `<div class="dg-prerender" style="max-width:760px;margin:2.5rem auto;padding:0 1.25rem;font-family:system-ui,sans-serif;line-height:1.65">`
      + `<h1>${esc(meta.title.split(" | ")[0])}</h1>`
      + meta.snapshot.map((p) => `<p>${esc(p)}</p>`).join("")
      + `</div>`
    : "";

  return stripShellTags(shell)
    .replace("</head>", `${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${snapshot}</div>`);
}

const routes = [...PRERENDER_ROUTES, ...workshopIds().map((id) => `/workshop/${id}`)];

for (const route of routes) {
  let meta = ROUTE_META[route];
  if (!meta) {
    const label = (route.split("/").pop() ?? "Workshop")
      .replace(/-/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    meta = {
      title: `${label} Workshop | Digital Guardian`,
      description: `Digital wellness workshop: ${label}. An interactive session for families and schools.`,
      snapshot: [`A digital wellness workshop on ${label.toLowerCase()}, designed for families and schools.`],
    };
  }
  const target = route === "/" ? shellPath : join(dist, route.slice(1), "index.html");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, render(route, meta), "utf8");
}

console.log(`[prerender] wrote ${routes.length} HTML files into dist/public`);
