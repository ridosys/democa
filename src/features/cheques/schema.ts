import { z } from "zod";
import { day } from "./rules";
export const field = z.string().trim().min(1).max(160);
export const money = z.string().regex(/^\d{1,8}(\.\d{1,2})?$/);
export const optionalDate = z
  .union([z.iso.date(), z.literal("")])
  .transform((x) => (x ? day(x) : null));
export const details = z.object({
  type: z.enum(["RECEIVED", "ISSUED"]),
  party: field,
  bank: field,
  branch: field.or(z.literal("")),
  holder: field,
  beneficiary: field,
  location: field,
  number: field,
  country: z
    .string()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/),
  issueDate: z.iso.date(),
  received: optionalDate,
  amount: money,
  accountLast4: z.string().regex(/^(\d{4})?$/),
  reference: z.uuid(),
});
