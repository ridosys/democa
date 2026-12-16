import type { Config } from "./config";

export type Tier = Config["tier"];
export type Prices<T> = Record<Exclude<Tier, "custom">, T>;

// A null override keeps following the selected inventory price, including
// future price changes. Custom-only stores deliberately have no fallback.
export function listingPrice<T>(
  tier: Tier,
  prices: Prices<T>,
  override: T | null,
) {
  return override ?? (tier === "custom" ? null : prices[tier]);
}
