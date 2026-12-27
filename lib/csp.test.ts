// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  API_CSP,
  buildCsp,
  createNonce,
  cspHeaderName,
  resolveCspMode,
} from "./csp";

describe("resolveCspMode", () => {
  it("defaults to report-only", () => {
    expect(resolveCspMode(undefined)).toBe("report");
  });

  it("accepts the known modes", () => {
    expect(resolveCspMode("enforce")).toBe("enforce");
    expect(resolveCspMode("off")).toBe("off");
  });

  it("falls back to report for anything unexpected", () => {
    expect(resolveCspMode("ENFORCE")).toBe("report");
    expect(resolveCspMode("")).toBe("report");
    expect(resolveCspMode("nonsense")).toBe("report");
  });
});

describe("cspHeaderName", () => {
  it("keeps enforcing off until the mode says so", () => {
    expect(cspHeaderName("report")).toBe("Content-Security-Policy-Report-Only");
    expect(cspHeaderName("enforce")).toBe("Content-Security-Policy");
    expect(cspHeaderName("off")).toBeNull();
  });
});

describe("createNonce", () => {
  it("returns an unpredictable, unique base64 value", () => {
    const first = createNonce();
    const second = createNonce();

    expect(first).not.toBe(second);
    expect(first).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    // 16 bytes -> 24 base64 characters.
    expect(first).toHaveLength(24);
  });
});

describe("buildCsp", () => {
  const policy = buildCsp({ nonce: "abc123" });

  it("binds inline scripts to the nonce, not 'unsafe-inline'", () => {
    expect(policy).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(policy).not.toContain("script-src 'self' 'unsafe-inline'");
  });

  it("locks down the dangerous directive set", () => {
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("form-action 'self'");
  });

  it("routes reports to the application endpoint", () => {
    expect(policy).toContain("report-uri /api/csp-report");
  });

  it("allows eval only in development, for hot reload", () => {
    expect(policy).not.toContain("'unsafe-eval'");
    expect(buildCsp({ nonce: "n", development: true })).toContain("'unsafe-eval'");
  });

  it("never emits duplicate directives", () => {
    const directives = policy
      .split(";")
      .map((part) => part.trim().split(" ")[0])
      .filter(Boolean);

    expect(new Set(directives).size).toBe(directives.length);
  });
});

describe("API_CSP", () => {
  it("forbids everything an API response does not need", () => {
    expect(API_CSP).toContain("default-src 'none'");
    expect(API_CSP).toContain("frame-ancestors 'none'");
  });
});
