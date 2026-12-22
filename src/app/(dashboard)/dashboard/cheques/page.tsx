import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Bell, ChevronDown, Landmark } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/i18n/server";
import { access } from "@/features/cheques/access";
import { labels, type Key } from "@/features/cheques/labels";
import {
  report,
  filters,
  columns,
  type Query,
} from "@/features/cheques/reports";
import { Register } from "@/features/cheques/register";
import { moves, date, day } from "@/features/cheques/rules";
import { today } from "@/features/cheques/config";
import { PrintReport } from "@/features/cheques/print-report";
import { Card } from "@/components/ui/card";
import type { Prisma } from "@/generated/prisma/client";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const user = await access();
  if (!user) redirect("/dashboard/access-denied");
  const t = labels(await getLocale()),
    q = Object.fromEntries(
      Object.entries(await searchParams).filter(
        ([, v]) => typeof v === "string",
      ),
    );
  const base = "/dashboard/cheques";
  const header = (
    <header className="flex flex-wrap items-center gap-3 print:hidden">
      <Landmark />
      <Link href={base} className="me-auto text-2xl font-bold">
        {t.title}
      </Link>
      {q.new && user.manage && (
        <Link
          href={base}
          className="inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t.backToCheques}
        </Link>
      )}
      {user.manage &&
        (["RECEIVED", "ISSUED"] as const).map((k) => (
          <Link
            className="rounded-lg bg-primary px-4 py-2 text-primary-foreground"
            key={k}
            href={"?new=" + k}
          >
            + {t[k]}
          </Link>
        ))}
    </header>
  );
  if (q.document && user.export) return <PrintReport query={q} />;
  if (q.new && user.manage)
    return (
      <div className="space-y-5">
        {header}
        <Register q={q} />
      </div>
    );
  const page = Math.max(1, Math.min(100000, parseInt(q.page) || 1)),
    { where, periods } = await filters(q);
  const count = (where: Prisma.ChequeWhereInput) =>
    prisma.cheque.count({ where });
  const [
    total,
    rows,
    received,
    issued,
    pending,
    deposited,
    cleared,
    bounced,
    soon,
    late,
    banks,
    statuses,
    types,
    plans,
    months,
    alerts,
  ] = await Promise.all([
    count(where),
    report(q, t, page, 25),
    count({ type: "RECEIVED" }),
    count({ type: "ISSUED" }),
    prisma.cheque.aggregate({ where: periods.pending, _sum: { amount: true } }),
    count({ status: "DEPOSITED" }),
    count({ status: "CLEARED" }),
    count({ status: "BOUNCED" }),
    count(periods.soon),
    count(periods.late),
    prisma.cheque.groupBy({
      by: ["bank"],
      _sum: { amount: true },
      orderBy: { _sum: { amount: "desc" } },
      take: 6,
    }),
    prisma.cheque.groupBy({ by: ["status"], _sum: { amount: true } }),
    prisma.cheque.groupBy({ by: ["type"], _sum: { amount: true } }),
    prisma.cheque.groupBy({
      by: ["planned"],
      where: { ...periods.plannedSoon, planned: { gte: day(today()) } },
      _sum: { amount: true },
      orderBy: { planned: "asc" },
      take: 6,
    }),
    prisma.$queryRaw<
      { month: string; value: Prisma.Decimal }[]
    >`SELECT to_char(cleared AT TIME ZONE 'UTC' AT TIME ZONE 'Africa/Casablanca','YYYY-MM') AS month,sum(amount) AS value FROM "Cheque" WHERE status='CLEARED' AND type='RECEIVED' GROUP BY 1 ORDER BY 1 DESC LIMIT 6`,
    prisma.chequeAlert.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { cheque: { select: { number: true } } },
    }),
  ]);
  const cards = {
    RECEIVED: received,
    ISSUED: issued,
    pending: (pending._sum.amount?.toFixed(2) ?? "0") + " MAD",
    DEPOSITED: deposited,
    CLEARED: cleared,
    BOUNCED: bounced,
    soon,
    late,
  };
  const url = (values: Query) =>
    "?" + new URLSearchParams({ ...q, page: "1", ...values });
  function chart(label: string, items: [string, string][]) {
    const max = Math.max(1, ...items.map((x) => Number(x[1])));
    return (
      <Card key={label} className="gap-3 p-4">
        <h3 className="font-semibold">{label} · MAD</h3>
        {!items.length && t.empty}
        {items.map(([k, v]) => (
          <div key={k} className="text-xs">
            <div className="flex justify-between gap-2">
              <span className="truncate">{k}</span>
              <span>{v}</span>
            </div>
            <div
              className="mt-1 h-1.5 rounded-full bg-teal-500"
              style={{ width: (Number(v) / max) * 100 + "%" }}
            />
          </div>
        ))}
      </Card>
    );
  }
  return (
    <div className="min-w-0 space-y-5">
      {header}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 print:hidden">
        {Object.entries(cards).map(([k, v]) => (
          <Link
            key={k}
            href={
              "?" +
              (["RECEIVED", "ISSUED"].includes(k)
                ? "type"
                : k in periods
                  ? "period"
                  : "status") +
              "=" +
              k
            }
            className="rounded-xl border bg-card p-4 shadow-sm"
          >
            <span className="text-sm text-muted-foreground">{t[k as Key]}</span>
            <strong
              className={
                "block break-words text-xl tabular-nums " +
                (k === "late" || k === "BOUNCED" ? "text-destructive" : "")
              }
            >
              {v}
            </strong>
          </Link>
        ))}
      </div>
      {!!alerts.length && (
        <details className="group overflow-hidden rounded-xl border bg-card shadow-sm print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 hover:bg-muted/50 [&::-webkit-details-marker]:hidden">
            <span className="rounded-xl bg-amber-500/15 p-2 text-amber-700 dark:text-amber-400">
              <Bell className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-semibold">
                {t.alerts}
                <span className="rounded-full bg-muted px-2 text-xs tabular-nums">
                  {alerts.length}
                </span>
              </span>
              <span className="block truncate text-sm text-muted-foreground group-open:hidden">
                {t[alerts[0].kind as Key]} #{alerts[0].cheque.number}
              </span>
            </span>
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="max-h-80 divide-y overflow-y-auto border-t">
            {alerts.map((a) => (
              <Link
                key={a.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-muted focus-visible:bg-muted"
                href={base + "/" + a.chequeId}
              >
                <bdi className="rounded-md bg-primary/10 px-2 py-1 font-medium text-primary">
                  #{a.cheque.number}
                </bdi>
                <span>{t[a.kind as Key]}</span>
                <span className="ms-auto text-xs text-muted-foreground">{date(a.createdAt)}</span>
              </Link>
            ))}
          </div>
        </details>
      )}
      {user.export && (
        <Link
          className="text-sm font-semibold underline"
          href="?period=plannedSoon&document=1"
        >
          {t.depositSummary} ↗
        </Link>
      )}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5 print:hidden">
        {chart(
          t.monthly,
          months.map((m) => [m.month, m.value.toFixed(2)]),
        )}
        {chart(
          t.type,
          types.map((x) => [t[x.type], String(x._sum.amount)]),
        )}
        {chart(
          t.bank,
          banks.map((x) => [x.bank, String(x._sum.amount)]),
        )}
        {chart(
          t.status,
          statuses.map((x) => [t[x.status], String(x._sum.amount)]),
        )}
        {chart(
          t.planned,
          plans.map((x) => [date(x.planned), String(x._sum.amount)]),
        )}
      </div>
      <nav className="flex flex-wrap items-center gap-4 print:hidden">
        {["", "RECEIVED", "ISSUED"].map((k) => (
          <Link
            className={
              (q.type || "") === k ? "border-b-2 border-teal-500 font-bold" : ""
            }
            key={k}
            href={url({ type: k })}
          >
            {k ? t[k as Key] : t.all}
          </Link>
        ))}
        <span className="me-auto">{total}</span>
        {user.export && (
          <>
            {["csv", "xlsx"].map((format) => (
              <a key={format} href={"/api/cheques/export" + url({ format })}>
                {format.toUpperCase()}
              </a>
            ))}
            <Link href={url({ document: "1" })}>{t.print}</Link>
          </>
        )}
      </nav>
      <Form action={base} scroll={false} className="flex flex-wrap items-end gap-2 text-sm print:hidden [&_input]:rounded-md [&_input]:border [&_input]:p-2 [&_select]:rounded-md [&_select]:border [&_select]:bg-background [&_select]:p-2">
        <input type="hidden" name="type" value={q.type ?? ""} />
        {(["q", "bank", "party", "from", "to"] as const).map((k) => (
          <label key={k}>
            {k === "q" ? t.search : t[k]}
            <input
              className="block w-40"
              type={["from", "to"].includes(k) ? "date" : "search"}
              name={k}
              defaultValue={q[k]}
            />
          </label>
        ))}
        {Object.entries({
          status: Object.keys(moves),
          period: Object.keys(periods),
          sort: ["amount", "issueDate", "deadline", "planned", "bank"],
        }).map(([k, list]) => (
          <select
            key={k}
            name={k}
            aria-label={k === "period" ? t.deadline : t[k as Key]}
            defaultValue={q[k]}
          >
            <option value="">
              {k === "period" ? t.deadline : t[k as Key]}
            </option>
            {list.map((x) => (
              <option key={x} value={x}>
                {t[x as Key]}
              </option>
            ))}
          </select>
        ))}
        <label>
          <input name="asc" type="checkbox" defaultChecked={!!q.asc} /> ↑
        </label>
        <button className="rounded-md bg-primary px-4 py-2 text-primary-foreground">
          {t.search}
        </button>
      </Form>
      <h2 className="hidden print:block">
        {t.title} · {today()}
      </h2>
      <div className="overflow-x-auto rounded-xl border print:overflow-visible">
        <table className="w-full whitespace-nowrap text-sm print:text-[8px] [&_td]:p-3 [&_th]:p-3 [&_th]:text-start print:[&_td]:p-1 print:[&_th]:p-1">
          <thead className="bg-muted">
            <tr>
              <th className="print:hidden">{t.image}</th>
              {columns.map((k) => (
                <th key={k}>{t[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t hover:bg-muted/40">
                <td className="print:hidden">
                  {r.imageUrl ? (
                    <a
                      href={r.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-24 rounded-md border bg-muted hover:ring-2 hover:ring-primary"
                    >
                      <Image
                        unoptimized
                        src={r.imageUrl + "&thumb=1"}
                        width={96}
                        height={48}
                        alt={t.image + " " + r.values[0]}
                        className="h-12 w-24 rounded-md object-contain"
                      />
                    </a>
                  ) : user.manage ? (
                    <Link
                      className="text-xs text-primary underline"
                      href={base + "/" + r.id + "#images"}
                    >
                      {t.addImage}
                    </Link>
                  ) : (
                    "—"
                  )}
                </td>
                {r.values.map((v, i) => (
                  <td key={i}>
                    {i === 0 ? (
                      <Link
                        className="font-semibold underline"
                        href={base + "/" + r.id}
                      >
                        {v} ↗
                      </Link>
                    ) : i === 11 ? (
                      <span className="rounded-full bg-muted px-2 py-1">
                        {v}
                      </span>
                    ) : (
                      v || "—"
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-8 text-center">{t.empty}</p>}
      </div>
      <nav className="flex justify-center gap-6 print:hidden">
        {page > 1 && <Link href={url({ page: String(page - 1) })}>‹</Link>}
        {page} / {Math.max(1, Math.ceil(total / 25))}
        {page * 25 < total && (
          <Link href={url({ page: String(page + 1) })}>›</Link>
        )}
      </nav>
    </div>
  );
}
