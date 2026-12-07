export function formatCurrency(amount: number, currency = "INR"): string {
  const code = (currency || "INR").toUpperCase();
  const locale = code === "INR" ? "en-IN" : "en-US";
  const symbol =
    code === "INR"
      ? "₹"
      : code === "USD"
      ? "$"
      : code === "EUR"
      ? "€"
      : code === "GBP"
      ? "£"
      : `${code} `;
  return `${symbol}${Math.round(amount).toLocaleString(locale)}`;
}

export function formatINR(amount: number): string {
  return formatCurrency(amount, "INR");
}
