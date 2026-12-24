import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getLocale } from "@/i18n/server";
import { access } from "@/features/cheques/access";
import { labels, type Key } from "@/features/cheques/labels";
import { Actions, Editor, ImageForm, Print } from "@/features/cheques/editor";
import { documents } from "@/features/cheques/ledger";
import { active, date, days, sum } from "@/features/cheques/rules";
import { today } from "@/features/cheques/config";

export default async function Details({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await access();
  if (!user) redirect("/dashboard/access-denied");
  const { id } = await params;
  const locale = await getLocale(),
    t = labels(locale);
  const c = await prisma.cheque.findUnique({
    where: { id },
    include: {
      bankAccount: true,
      customer: { select: { name: true } },
      supplier: { select: { name: true } },
      events: {
        include: { actor: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
      allocations: {
        include: {
          invoice: { select: { invoiceNumber: true } },
          purchase: { select: { orderNumber: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      attachments: { include: { actor: { select: { name: true } } } },
    },
  });
  if (!c) notFound();
  const party = c.customerId ?? c.supplierId!;
  const current = c.allocations.filter((a) =>
    ["PENDING", "POSTED"].includes(a.phase),
  );
  const allocated = sum(current.map((a) => a.amount));
  const left = days(date(c.deadline), today());
  const waiting = active(c.status) && c.status !== "DEPOSITED";
  const info = {
    bankAccount: c.bankAccount?.alias,
    reference: c.reference,
    type: t[c.type],
    holder: c.holder,
    beneficiary: c.beneficiary,
    branch: c.branch,
    accountLast4: c.accountLast4 ? "•••• " + c.accountLast4 : "",
    issueDate: date(c.issueDate),
    location: c.location,
    country: c.country,
    received: date(c.received),
    deadline: date(c.deadline),
    days: waiting ? String(left) + (left < 0 ? " · " + t.late : "") : "",
    planned:
      date(c.planned) +
      (waiting && c.planned && date(c.planned) < today()
        ? " · " + t.delay
        : ""),
    DEPOSITED: date(c.deposited),
    CLEARED: date(c.cleared),
    BOUNCED: [date(c.rejected), c.rejection].join(" "),
    allocated: allocated.toFixed(2),
    remaining: c.amount.minus(allocated).toFixed(2),
    notes: c.notes,
  };
  return (
    <div className="min-w-0 space-y-5">
      <h1 className="hidden print:block">{t.voucher}</h1>
      <div className="flex items-center justify-between print:hidden">
        <Link href="/dashboard/cheques" className="underline">
          {t.title}
        </Link>
        {user.export && <Print />}
      </div>
      <div className="rounded-2xl border bg-card p-6 shadow-sm">
        <div className="flex flex-wrap justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              {c.bank} · #{c.number}
            </h1>
            <Link
              className="underline"
              href={
                "/dashboard/" +
                (c.customerId ? "customers" : "suppliers") +
                "/" +
                party
              }
            >
              {c.customer?.name ?? c.supplier?.name}
            </Link>
          </div>
          <div>
            <strong className="block text-2xl">
              {c.amount.toFixed(2)} MAD
            </strong>
            {t[c.status]}
          </div>
        </div>
        <dl className="mt-5 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(info).map(
            ([k, v]) =>
              v?.trim() && (
                <div key={k}>
                  <dt className="text-muted-foreground">{t[k as Key]}</dt>
                  <dd className="break-all font-medium">{v}</dd>
                </div>
              ),
          )}
        </dl>
      </div>
      {user.manage && (
        <Actions
          key={`status-${c.version}`}
          id={id}
          version={c.version}
          reverse={user.reverse}
          status={c.status}
        />
      )}
      <section className="rounded-xl border p-4">
        <h2 className="font-semibold">{t.allocated}</h2>
        {c.allocations.map((a) => (
          <div
            className="flex flex-wrap justify-between gap-3 border-b py-2"
            key={a.id}
          >
            <Link
              href={
                "/dashboard/" +
                (a.invoiceId
                  ? "invoices/" + a.invoiceId
                  : "purchases/" + a.purchaseId)
              }
              className="underline"
            >
              {a.invoice?.invoiceNumber ?? a.purchase?.orderNumber}
            </Link>
            {date(a.createdAt)} · {t[a.phase]} <b>{a.amount.toFixed(2)} MAD</b>
          </div>
        ))}
      </section>
      {user.manage && active(c.status) && (
        <Editor
          key={c.version}
          rows={await documents(prisma, c, id)}
          party={party}
          type={c.type}
          existing={{
            bankAccount: c.bankAccount?.alias ?? "",
            id,
            version: c.version,
            amount: c.amount.toFixed(2),
            planned: date(c.planned),
            notes: c.notes ?? "",
            amounts: Object.fromEntries(
              current.map((a) => [
                a.invoiceId ?? a.purchaseId!,
                a.amount.toFixed(2),
              ]),
            ),
          }}
        />
      )}
      <section id="images" className="scroll-mt-20 space-y-3 print:hidden">
        <h2 className="text-xl font-semibold">{t.image}</h2>
        <div className="flex flex-wrap gap-4">
          {c.attachments.map((a) => (
            <a
              key={a.id}
              href={"/api/cheques/files?id=" + a.id}
              className="block underline"
              target="_blank"
              rel="noreferrer"
            >
              <Image
                unoptimized
                width={480}
                height={240}
                alt={t[a.kind as Key]}
                className="mb-2 h-auto max-h-64 w-full max-w-lg rounded-lg border object-contain"
                src={"/api/cheques/files?id=" + a.id}
              />
              {t[a.kind as Key]} ↗ · {a.actor.name} · {date(a.createdAt)}
            </a>
          ))}
        </div>
        {user.manage && <ImageForm id={id} />}
      </section>
      <h2 className="text-xl font-semibold">{t.history}</h2>
      <ol className="space-y-5 border-s ps-5">
        {c.events.map((e) => (
          <li className="relative" key={e.id}>
            <div className="absolute -start-[1.65rem] top-1 size-3 rounded-full bg-teal-500" />
            <b>
              {e.previous && t[e.previous] + " → "}
              {t[e.status]}
            </b>{" "}
            · {e.actor.name} ·{" "}
            {e.createdAt.toLocaleString(locale, {
              timeZone: "Africa/Casablanca",
            })}
            <p>
              {[e.previous === e.status
                ? e.reason === "DEADLINE"
                  ? t.deadlineChange
                  : t.EDIT
                : !e.previous
                  ? t.CREATE
                  : e.reason, e.notes].filter(Boolean).join(" · ")}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
