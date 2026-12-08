const euroFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const euroCentsFormatter = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 145000 -> "1 450 €" */
export function formatEuros(cents: number): string {
  return euroFormatter.format(Math.round(cents / 100));
}

/** 145000 -> { value: "1 450", symbol: "€" } : pour styliser le symbole à part. */
export function formatEurosParts(cents: number): { value: string; symbol: string } {
  const parts = euroFormatter.formatToParts(Math.round(cents / 100));
  const symbol = parts.find((p) => p.type === "currency")?.value ?? "€";
  const value = parts
    .filter((p) => p.type !== "currency" && p.type !== "literal")
    .map((p) => p.value)
    .join("");
  return { value, symbol };
}

/** 1250 -> "12,50 €" ; 5000 -> "50 €" */
export function formatEurosPrecise(cents: number): string {
  // Montant rond : pas de décimales ; sinon toujours deux (12,50 € et non 12,5 €)
  if (cents % 100 === 0) return euroFormatter.format(cents / 100);
  return euroCentsFormatter.format(cents / 100);
}

export function timeAgo(iso: string, now: number): string {
  const diffSec = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return "à l'instant";
  const min = Math.floor(diffSec / 60);
  if (min < 1) return "il y a 1 min";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.floor(h / 24);
  return `il y a ${d} j`;
}

export function displayName(name: string | null): string {
  const trimmed = name?.trim();
  if (!trimmed) return "Don anonyme";
  // Prénom uniquement pour l'affichage public
  return trimmed.split(/\s+/)[0];
}
