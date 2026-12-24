import { date, days, day } from "./rules";
import type { ChequeStatus } from "@/generated/prisma/enums";

export function reminderFilter(now: string, thresholds: number[]) {
  const due = thresholds.map((n) => new Date(+day(now) + n * 86400000));
  return {
    status: { in: ["RECEIVED", "ISSUED", "PENDING_DEPOSIT"] as ChequeStatus[] },
    OR: [
      { deadline: { lte: day(now) } },
      { planned: { lte: day(now) } },
      { deadline: { in: due } },
      { planned: { in: due } },
    ],
  };
}

export function reminders(
  c: { id: string; status: ChequeStatus; deadline: Date; planned: Date | null },
  now: string,
  thresholds: number[],
) {
  if (!["RECEIVED", "ISSUED", "PENDING_DEPOSIT"].includes(c.status)) return [];
  const targets = [
    [date(c.deadline), "soon", "late"],
    [date(c.planned), "plannedSoon", "delay"],
  ] as const;
  return targets.flatMap(([target, soon, late]) => {
    if (!target) return [];
    const remaining = days(target, now);
    if (remaining > 0 && !thresholds.includes(remaining)) return [];
    const kind = remaining < 0 ? late : soon;
    const key = remaining < 0 ? target : target + ":" + remaining;
    return [
      {
        id: [c.id, kind, key].join(":"),
        kind,
        chequeId: c.id,
        target,
        remaining,
      },
    ];
  });
}
