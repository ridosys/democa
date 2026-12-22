import { getLocale } from "@/i18n/server";
import { labels } from "./labels";
import { type Query, filters } from "./reports";
import { prisma } from "@/lib/prisma";
import { date, sum } from "./rules";
import { today } from "./config";
import { Print } from "./editor";
export async function PrintReport({ query }: { query: Query }) {
  const t = labels(await getLocale());
  const { where } = await filters(query);
  const rows = await prisma.cheque.findMany({
    where,
    orderBy: [{ bank: "asc" }, { planned: "asc" }, { number: "asc" }],
    select: {
      reference: true,
      amount: true,
      bank: true,
      number: true,
      type: true,
      status: true,
      planned: true,
      deadline: true,
      customer: { select: { name: true } },
      supplier: { select: { name: true } },
    },
  });
  return (
    <section className="space-y-5 rounded-xl border p-6 print:border-none print:p-0">
      <Print />
      <h1 className="text-2xl font-bold">
        {query.period === "plannedSoon" || query.status === "DEPOSITED"
          ? t.depositSummary
          : t.title}{" "}
        · {today()}
      </h1>
      {(["RECEIVED", "ISSUED"] as const).map((type) => {
        const group = rows.filter((c) => c.type === type);
        return (
          !!group.length && (
            <section key={type}>
              <h2 className="my-3 border-b text-lg font-bold">
                {t[type]} · {group.length} ·{" "}
                {sum(group.map((r) => r.amount)).toFixed(2)} MAD
              </h2>
              <table className="w-full text-sm print:text-[10px] [&_td]:py-2 [&_th]:text-start">
                <thead>
                  <tr>
                    {(
                      [
                        "bank",
                        "number",
                        "party",
                        "status",
                        "planned",
                        "deadline",
                        "amount",
                      ] as const
                    ).map((k) => (
                      <th key={k}>{t[k]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {group.map((c) => (
                    <tr
                      key={c.reference}
                      className="break-inside-avoid border-b"
                    >
                      <td>{c.bank}</td>
                      <td>{c.number}</td>
                      <td>{c.customer?.name ?? c.supplier?.name}</td>
                      <td>{t[c.status]}</td>
                      <td>{date(c.planned)}</td>
                      <td>{date(c.deadline)}</td>
                      <td>{c.amount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )
        );
      })}
      {!rows.length && t.empty}
    </section>
  );
}
