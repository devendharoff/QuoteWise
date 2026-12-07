import { NextResponse } from "next/server";
import { ZodError } from "zod";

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
  const status = message.includes("Rate limit") ? 429 : 500;
  return NextResponse.json({ error: message }, { status });
}
