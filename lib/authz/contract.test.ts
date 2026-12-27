// @vitest-environment node
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Security contract: every route handler under app/api must either perform an
 * explicit authorization check or be listed here with a reason.
 *
 * This is the test that stops "just add a route" from silently shipping a
 * public endpoint. It is deliberately strict — adding a new public route means
 * editing this list, which shows up in review.
 */
const PUBLIC_ROUTES: Record<string, string> = {
  "app/api/auth/[...all]/route.ts":
    "Better-Auth's own endpoints (sign-in, sign-out, session). Authentication " +
    "happens inside Better-Auth; adding our guard here would block login.",
  "app/api/csp-report/route.ts":
    "Public by design: browsers post CSP violation reports without a session, " +
    "and the handler reads no application data and returns none.",
  "app/api/hello/route.ts":
    "Unauthenticated demo endpoint inherited from the starter template; " +
    "returns no application data. Tracked as BUG-05/cleanup.",
};

const AUTHZ_MARKERS = [
  "requireActor",
  "assertPermission",
  "authorize(",
  "requireSession",
];

async function findRouteFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await findRouteFiles(full)));
    } else if (entry.name === "route.ts" || entry.name === "route.tsx") {
      files.push(full);
    }
  }

  return files;
}

describe("API authorization contract", () => {
  it("guards every route handler, or documents why it is public", async () => {
    const routeFiles = await findRouteFiles("app/api");
    expect(routeFiles.length).toBeGreaterThan(0);

    const unguarded: string[] = [];

    for (const file of routeFiles) {
      const normalized = file.split("\\").join("/");
      if (normalized in PUBLIC_ROUTES) continue;

      const source = await readFile(file, "utf8");
      const guarded = AUTHZ_MARKERS.some((marker) => source.includes(marker));

      if (!guarded) unguarded.push(normalized);
    }

    expect(unguarded).toEqual([]);
  });

  it("does not keep stale entries in the public allow-list", async () => {
    const routeFiles = await findRouteFiles("app/api");
    const existing = new Set(routeFiles.map((file) => file.split("\\").join("/")));

    for (const listed of Object.keys(PUBLIC_ROUTES)) {
      expect(existing.has(listed)).toBe(true);
    }
  });
});
