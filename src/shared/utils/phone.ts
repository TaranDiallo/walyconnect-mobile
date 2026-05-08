/**
 * Formats a phone number to +224 XXX XX XX XX display format.
 * Accepts E.164 (+224XXXXXXXXX), digits-only (224XXXXXXXXX), or local (XXXXXXXXX).
 * Returns "—" for null/undefined/empty.
 */
export function formatPhone(raw: string | null | undefined): string {
  if (!raw) return "—";

  const digits = raw.replace(/\D/g, "");

  // Guinea: country code 224 + 9 local digits = 12 digits total
  const local =
    digits.length === 12 && digits.startsWith("224")
      ? digits.slice(3)
      : digits.length === 9
      ? digits
      : null;

  if (local) {
    return `+224 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  }

  // Fallback: return raw with + if missing
  return raw.startsWith("+") ? raw : `+${raw}`;
}
