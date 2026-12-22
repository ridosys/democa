import Link from "next/link";
import { access } from "./access";
import { prisma } from "@/lib/prisma";
import { labels } from "./labels";
import { getLocale } from "@/i18n/server";
import { active, sum, date } from "./rules";
import { documents } from "./ledger";
export async function Related({
  customerId,
  supplierId,
  focus,
}: {
  customerId?: string | null;
  supplierId?: string;
  focus?: string;
}) {
  if (!customerId && !supplierId) return null;
  const user = await access();
  if (!user) return null;
  const owner = {
    customerId: customerId ?? null,
    supplierId: supplierId ?? null,
  };
  const t = labels(await getLocale()),
    type = customerId ? "RECEIVED" : "ISSUED";
  const target = customerId ? { invoiceId: focus } : { purchaseId: focus };
  const rows = await prisma.cheque.findMany({
    where: { ...owner, ...(focus ? { allocations: { some: target } } : {}) },
    include: { allocations: { where: target } },
    orderBy: { createdAt: "desc" },
  });
  const amount = (r: (typeof rows)[number]) =>
    focus
      ? sum(
          r.allocations
            .filter((a) => ["POSTED", "PENDING"].includes(a.phase))
            .map((a) => a.amount),
        )
      : r.amount;
  const docs = focus ? [] : await documents(prisma, owner);
  const party = customerId ?? supplierId!;
  const credit = focus
    ? null
    : customerId
      ? await prisma.customer.findUnique({
          where: { id: party },
          select: { balance: true },
        })
      : await prisma.supplier.findUnique({
          where: { id: party },
          select: { balance: true },
        });
  return (
    <details className="rounded-xl border bg-card p-4" open={!!focus}>
      <summary className="cursor-pointer font-semibold">
        {t.title} · {t.reserved}{" "}
        {sum(rows.filter((r) => active(r.status)).map(amount)).toFixed(2)} MAD ·{" "}
        {t.CLEARED}{" "}
        {sum(rows.filter((r) => r.status === "CLEARED").map(amount)).toFixed(2)}{" "}
        MAD
      </summary>
      {user.manage && (
        <Link
          className="my-2 block text-primary underline"
          href={
            "/dashboard/cheques?new=" +
            type +
            "&party=" +
            party +
            "&focus=" +
            (focus ?? "")
          }
        >
          + {t.CREATE} / {t.allocated}
        </Link>
      )}
      {credit && (
        <p>
          {t.credit} {credit.balance.toFixed(2)} MAD · {t.debt}{" "}
          {sum(docs.map((r) => r.debt)).toFixed(2)} MAD
        </p>
      )}
      {docs.map((d) => (
        <Link
          key={d.id}
          className="me-3 underline"
          href={
            "/dashboard/" + (customerId ? "invoices/" : "purchases/") + d.id
          }
        >
          {d.number} · {d.debt}
        </Link>
      ))}
      {rows.map((r) => (
        <Link
          className="block border-t py-2"
          key={r.id}
          href={"/dashboard/cheques/" + r.id}
        >
          {r.bank} #{r.number} · {t[r.status]} · {amount(r).toFixed(2)} MAD ·{" "}
          {t.deadline} {date(r.deadline)}
        </Link>
      ))}
    </details>
  );
}
