"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { access } from "./access";
import { presentation, rules } from "./config";
import { date } from "./rules";
import { policySchema } from "./settings-schema";
import { writePolicy } from "./settings-store";
import type { Prisma } from "@/generated/prisma/client";

const revision = z.number().int().nonnegative();
export async function savePolicy(expected: number, input: unknown) {
  const admin = await requirePermission("SETTINGS_MANAGE");
  if (!admin.ok) return { error: "denied" } as const;
  const parsed = policySchema.safeParse(input);
  if (!parsed.success || !revision.safeParse(expected).success)
    return { error: "invalid" } as const;
  try {
    const version = await prisma.$transaction((tx) =>
      writePolicy(tx, expected, parsed.data, admin.adminId),
    );
    revalidatePath("/dashboard", "layout");
    revalidatePath("/caisse", "layout");
    return { version, policy: parsed.data };
  } catch {
    return { error: "conflict" } as const;
  }
}

async function preview(tx: Prisma.TransactionClient, version: number) {
  const config = await rules(tx);
  if (config.version !== version) throw Error("STALE");
  const batch: {
    id: string;
    bank: string;
    number: string;
    version: number;
    status: import("@/generated/prisma/enums").ChequeStatus;
    before: string;
    after: string;
  }[] = [];
  let count = 0,
    cursor = "";
  // Scan open records in stable order without returning a large payload to the form.
  for (;;) {
    const rows = await tx.cheque.findMany({
      where: {
        id: { gt: cursor },
        status: { in: ["RECEIVED", "ISSUED", "PENDING_DEPOSIT"] },
      },
      select: {
        id: true,
        number: true,
        bank: true,
        version: true,
        status: true,
        deadline: true,
        issueDate: true,
        country: true,
      },
      orderBy: { id: "asc" },
      take: 500,
    });
    if (!rows.length) break;
    for (const c of rows) {
      const after = date(presentation(date(c.issueDate), c.country, config));
      const before = date(c.deadline);
      if (before === after) continue;
      count++;
      if (batch.length < 100)
        batch.push({
          id: c.id,
          number: c.number,
          bank: c.bank,
          version: c.version,
          status: c.status,
          before,
          after,
        });
    }
    cursor = rows[rows.length - 1].id;
  }
  return {
    batch,
    count,
    token: createHash("sha256")
      .update(JSON.stringify([version, batch]))
      .digest("hex"),
  };
}
export async function recalculate(version: number, confirmation?: string) {
  const admin = await requirePermission("SETTINGS_MANAGE");
  if (!admin.ok || !(await access())?.manage)
    return { error: "denied" } as const;
  if (!revision.safeParse(version).success)
    return { error: "invalid" } as const;
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const plan = await preview(tx, version);
        if (confirmation === undefined) return plan;
        if (confirmation !== plan.token || !plan.batch.length)
          throw Error("STALE");
        for (const row of plan.batch) {
          await tx.cheque.update({
            where: { id: row.id, version: row.version, status: row.status },
            data: {
              deadline: new Date(row.after),
              version: { increment: 1 },
              updatedById: admin.adminId,
              events: {
                create: {
                  actorId: admin.adminId,
                  status: row.status,
                  previous: row.status,
                  reason: "DEADLINE",
                  notes: row.before + " → " + row.after,
                },
              },
            },
          });
        }
        return { applied: plan.batch.length };
      },
      { isolationLevel: "Serializable", timeout: 60000 },
    );
    if ("applied" in result) revalidatePath("/dashboard", "layout");
    return result;
  } catch {
    return { error: "conflict" } as const;
  }
}
