import type { Prisma } from "@/generated/prisma/client";
import { readPolicy } from "./config";
import { fields, policySchema } from "./settings-schema";

export async function writePolicy(
  tx: Prisma.TransactionClient,
  expected: number,
  input: unknown,
  actorId: string | null,
) {
  const next = policySchema.parse(input);
  const { version, policy } = await readPolicy(tx);
  if (version !== expected) throw Error("STALE");
  const changes = fields.filter(
    (field) => JSON.stringify(policy[field]) !== JSON.stringify(next[field]),
  );
  if (!changes.length) return version;
  await tx.chequeSettings.update({
    where: { id: "main", version },
    data: { ...next, version: { increment: 1 } },
  });
  await tx.chequeSettingsChange.createMany({
    data: changes.map((field) => ({
      version: version + 1,
      actorId,
      field,
      previous: policy[field],
      value: next[field],
    })),
  });
  return version + 1;
}
