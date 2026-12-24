import type { Money } from "../types/product";

export function formatMoney(money: Money): string {
  const majorAmount = money.amountMinor / 100;

  try {
    return new Intl.NumberFormat("en-PK", {
      style: "currency",
      currency: money.currency,
      minimumFractionDigits: Number.isInteger(majorAmount) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(majorAmount);
  } catch {
    return `${money.currency} ${majorAmount.toFixed(2)}`;
  }
}
