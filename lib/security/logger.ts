export function logSecureEvent(
  level: "info" | "warn" | "error",
  event: string,
  meta?: Record<string, string | number | boolean | null | undefined>
): void {
  const safeMeta = meta ? { ...meta } : {};
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...safeMeta,
  };
  if (level === "error") {
    console.error("[QuoteWise]", JSON.stringify(payload));
  } else if (level === "warn") {
    console.warn("[QuoteWise]", JSON.stringify(payload));
  } else {
    console.info("[QuoteWise]", JSON.stringify(payload));
  }
}
