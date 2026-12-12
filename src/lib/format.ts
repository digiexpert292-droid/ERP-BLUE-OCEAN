export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("")
}

const currencyLocale = { PKR: "en-PK", SAR: "en-SA", EUR: "en-IE" } as const
export type Currency = keyof typeof currencyLocale

export function formatMoney(amount: number, currency: Currency = "PKR") {
  return new Intl.NumberFormat(currencyLocale[currency], {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("en-US").format(value)
}

/** Compact form for dashboards, e.g. 1.2M. */
export function formatCompact(value: number) {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value)
}

/** "1 lesson", "3 lessons"; pass the plural when it is not word + "s". */
export function countOf(n: number, word: string, plural = `${word}s`) {
  return `${n} ${n === 1 ? word : plural}`
}
