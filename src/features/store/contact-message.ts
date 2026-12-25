import { z } from "zod";

export const subjects = [
  "orders",
  "products",
  "delivery",
  "payments",
  "suggestion",
  "otherTopic",
] as const;
export const messageStates = ["UNREAD", "READ", "RESOLVED"] as const;
export type MessageState = (typeof messageStates)[number];

export const contactMessage = z.object({
  requestId: z.uuid(),
  name: z.string().trim().min(1).max(100),
  phone: z
    .string()
    .trim()
    .max(25)
    .transform((v) => v.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^\+?\d{8,15}$/)),
  email: z
    .string()
    .trim()
    .pipe(z.email().max(180).or(z.literal("")))
    .transform((v) => v || null),
  subject: z.enum(subjects),
  message: z.string().trim().min(1).max(1000),
  locale: z.enum(["ar", "fr", "en"]),
});

export function whatsappNumber(phone: string) {
  return phone.replace(/^\+|^00/, "").replace(/^0(?=[567]\d{8}$)/, "212");
}
