import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logSecureEvent } from "@/lib/security/logger";

export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "Authentication required. Please sign in." },
    { status: 401 }
  );
}

export function badRequestResponse(message: string, details?: unknown) {
  return NextResponse.json({ error: message, details }, { status: 400 });
}

export function notFoundResponse(message = "Resource not found") {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", details: err.flatten() },
      { status: 400 }
    );
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  if (message.includes("Rate limit")) {
    return NextResponse.json({ error: message }, { status: 429 });
  }
  logSecureEvent("error", "api_internal_error", { message });
  return NextResponse.json(
    { error: "An unexpected error occurred. Please try again." },
    { status: 500 }
  );
}
