import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { policySchema } from "./settings-schema";
import { deadline } from "./rules";

// Always read current settings, using the caller's transaction for registration.
export async function readPolicy(db: Prisma.TransactionClient = prisma) {
  const { version, ...values } = await db.chequeSettings.findUniqueOrThrow({
    where: { id: "main" },
    select: {
      domestic: true,
      abroad: true,
      holidays: true,
      thresholds: true,
      stale: true,
      ocr: true,
      version: true,
    },
  });
  return { version, policy: policySchema.parse(values) };
}
export async function rules(db: Prisma.TransactionClient = prisma) {
  const { version, policy } = await readPolicy(db);
  return { ...policy, version, holidays: policy.holidays.map((h) => h.date) };
}
export function presentation(
  issue: string,
  country: string,
  config: Awaited<ReturnType<typeof rules>>,
) {
  return deadline(
    issue,
    country === "MA" ? config.domestic : config.abroad,
    config.holidays,
  );
}
export const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Africa/Casablanca" }).format(
    new Date(),
  );
