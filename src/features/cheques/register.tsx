import { rules } from "@/features/cheques/config";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/i18n/server";
import { labels } from "./labels";
import { documents } from "./ledger";
import { Editor } from "./editor";
import { PartySelect } from "./party-select";
import { hasPermission } from "@/lib/permissions";
import { hasFeature } from "@/lib/features";
import { open, sum } from "./rules";
export async function Register({ q }: { q: Record<string, string> }) {
  const t = labels(await getLocale());
  const incoming = q.new !== "ISSUED",
    type = incoming ? "RECEIVED" : "ISSUED";
  const args = {
    select: { id: true, name: true, phone: true },
    orderBy: { name: "asc" as const },
  };
  const people = incoming
    ? await prisma.customer.findMany(args)
    : await prisma.supplier.findMany(args);
  const party = people.find((p) => p.id === q.party)?.id;
  const owner = {
    customerId: incoming ? party! : null,
    supplierId: incoming ? null : party!,
  };
  const rows = party ? await documents(prisma, owner) : [];
  const existing = party
    ? await prisma.cheque.findMany({
        where: { ...owner, status: { in: [...open] } },
        include: { allocations: { where: { phase: "PENDING" } } },
      })
    : [];
  return (
    <>
      <PartySelect
        people={people}
        party={party}
        type={type}
        focus={q.focus}
        canCreate={incoming
          ? (await hasPermission("CUSTOMERS_MANAGE")) && (await hasFeature("CUSTOMERS"))
          : await hasPermission("SUPPLIERS_MANAGE")}
      />
      {existing.map((c) => {
        const free = c.amount.minus(sum(c.allocations.map((a) => a.amount)));
        return (
          free.gt(0) && (
            <Link
              className="block underline"
              href={"/dashboard/cheques/" + c.id}
              key={c.id}
            >
              {c.bank} · {c.number} · {t.available} {free.toFixed(2)} MAD
            </Link>
          )
        );
      })}
      {party && (
        <Editor
          key={type + party}
          party={party}
          type={type}
          rows={rows}
          reference={crypto.randomUUID()}
          focus={q.focus}
          ocr={(await rules()).ocr}
        />
      )}
    </>
  );
}
