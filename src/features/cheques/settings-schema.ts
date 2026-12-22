import { z } from "zod";

const period = z.number().int().min(1).max(3650);
export const holiday = z.strictObject({
  date: z.iso.date().refine((d) => !d.startsWith("0000")),
  name: z.string().trim().min(1).max(100),
});
export const policySchema = z.strictObject({
  domestic: period,
  abroad: period,
  stale: period,
  ocr: z.boolean(),
  thresholds: z
    .array(period)
    .min(1)
    .max(3650)
    .refine((a) => new Set(a).size === a.length)
    .transform((a) => a.sort((a, b) => b - a)),
  holidays: z
    .array(holiday)
    .max(5000)
    .refine((a) => new Set(a.map((h) => h.date)).size === a.length)
    .transform((a) => a.sort((a, b) => a.date.localeCompare(b.date))),
});
export type Policy = z.output<typeof policySchema>;
export const defaults: Policy = {
  domestic: 20,
  abroad: 60,
  stale: 30,
  ocr: false,
  thresholds: [7, 3, 1],
  holidays: [],
};
export const fields = Object.keys(defaults) as (keyof Policy)[];
