"use client";

import { createAuthClient } from "better-auth/react";

/**
 * Browser-side auth client. It talks to `/api/auth/*` on the same origin, so no
 * base URL is needed.
 */
export const authClient = createAuthClient();
