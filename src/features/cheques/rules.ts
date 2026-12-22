import { Decimal } from "@prisma/client-runtime-utils";
import type { ChequeStatus } from "@/generated/prisma/enums";
export const moves: Record<ChequeStatus, ChequeStatus[]> = {
  RECEIVED: ["PENDING_DEPOSIT", "DEPOSITED", "CANCELLED"],
  ISSUED: ["PENDING_DEPOSIT", "DEPOSITED", "CLEARED", "BOUNCED", "CANCELLED"],
  PENDING_DEPOSIT: ["DEPOSITED", "CANCELLED"],
  DEPOSITED: ["CLEARED", "BOUNCED"],
  BOUNCED: ["DEPOSITED", "CANCELLED"],
  CLEARED: ["BOUNCED"],
  CANCELLED: [],
};
export const open = [
  "RECEIVED",
  "ISSUED",
  "PENDING_DEPOSIT",
  "DEPOSITED",
] as const;

export function active(s: ChequeStatus) {
  return open.some((x) => x === s);
}
export const date = (d?: Date | null) => d?.toISOString().slice(0, 10) ?? "";
export const day = (d: string) => new Date(d + "T00:00:00Z");
export const days = (a: string, b: string) => (+day(a) - +day(b)) / 86400000;
export function deadline(issue: string, n: number, holidays: string[]) {
  const d = day(issue);
  d.setUTCDate(d.getUTCDate() + n);
  while (d.getUTCDay() === 0 || holidays.includes(date(d)))
    d.setUTCDate(d.getUTCDate() + 1);
  return d;
}
export const sum = (a: Decimal.Value[]) =>
  a.reduce<Decimal>((s, x) => s.plus(x), new Decimal(0));
export function fifo(
  amount: string,
  rows: { id: string; available: string }[],
) {
  let rest = new Decimal(amount || 0);
  return Object.fromEntries(
    rows.map((r) => {
      const take = Decimal.min(r.available, Decimal.max(0, rest));
      rest = rest.minus(take);
      return [r.id, take.toFixed(2)];
    }),
  );
}
