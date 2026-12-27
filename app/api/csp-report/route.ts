import { NextResponse } from "next/server";

/**
 * CSP violation collector (see lib/csp.ts and docs/security-headers.md).
 *
 * Public by design: browsers post reports without a session, and a report
 * endpoint that requires authentication collects nothing. It accepts no
 * application data and returns no data — only a body size cap and a log line.
 */

const MAX_BODY_BYTES = 8 * 1024;

/** Browsers send `application/csp-report`; the Reporting API uses `application/reports+json`. */
const ACCEPTED_TYPES = ["application/csp-report", "application/reports+json"];

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  if (!ACCEPTED_TYPES.some((type) => contentType.includes(type))) {
    return NextResponse.json(
      { error: "unsupported media type" },
      { status: 415 },
    );
  }

  const body = await request.text();

  if (body.length > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "payload too large" }, { status: 413 });
  }

  // Log only the fields we act on: logging the raw report would let a caller
  // write arbitrary text into our logs.
  try {
    const parsed = JSON.parse(body) as {
      "csp-report"?: { "violated-directive"?: string; "blocked-uri"?: string };
      body?: { violatedDirective?: string; blockedURL?: string };
    };

    const violated =
      parsed["csp-report"]?.["violated-directive"] ??
      parsed.body?.violatedDirective ??
      "unknown";
    const blocked =
      parsed["csp-report"]?.["blocked-uri"] ??
      parsed.body?.blockedURL ??
      "unknown";

    console.warn("[csp] violation", { violated, blocked });
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }

  return new NextResponse(null, { status: 204 });
}
