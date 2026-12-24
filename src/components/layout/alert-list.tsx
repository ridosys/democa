import type { ChequeAlert } from "@/features/cheques/notifications";
import { labels } from "@/features/cheques/labels";
import type { AdminNavBadgeKey } from "./admin-nav-items";
import Link from "next/link";
import { BellCheck, Landmark, Undo2, X, type LucideIcon } from "lucide-react";
import type { Locale } from "@/i18n/config";

const copy = {
  ar: {
    view: "عرض الشيك",
    one: "تأخر بيوم واحد",
    two: "تأخر بيومين",
    few: "تأخر بـ {n} أيام",
    many: "تأخر بـ {n} يومًا",
    summary: "المتابعة اليومية",
    cheques: "الشيكات",
    pendingOrders: "طلبات قيد الانتظار",
    onlineOrders: "طلبات المتجر المعلّقة",
    unpaidInvoices: "فواتير غير مدفوعة",
    lowStock: "مخزون منخفض",
    empty: "لا توجد تنبيهات حاليًا",
    hidden: "تم إخفاء التنبيه",
    undo: "تراجع",
  },
  fr: {
    view: "Voir le chèque",
    one: "1 jour de retard",
    two: "2 jours de retard",
    few: "{n} jours de retard",
    many: "{n} jours de retard",
    summary: "À suivre",
    cheques: "Chèques",
    pendingOrders: "Commandes en attente",
    onlineOrders: "Commandes en ligne en attente",
    unpaidInvoices: "Factures impayées",
    lowStock: "Stock faible",
    empty: "Aucune alerte pour le moment",
    hidden: "Alerte masquée",
    undo: "Annuler",
  },
  en: {
    view: "View cheque",
    one: "1 day overdue",
    two: "2 days overdue",
    few: "{n} days overdue",
    many: "{n} days overdue",
    summary: "Needs attention",
    cheques: "Cheques",
    pendingOrders: "Pending orders",
    onlineOrders: "Pending online orders",
    unpaidInvoices: "Unpaid invoices",
    lowStock: "Products low in stock",
    empty: "No active alerts",
    hidden: "Alert dismissed",
    undo: "Undo",
  },
};

const tones = {
  pendingOrders: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  onlineOrders: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  unpaidInvoices: "bg-orange-500/10 text-orange-800 dark:text-orange-300",
  lowStock: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  cleared: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
};

type Row = { id: string; href: string } & (
  | { category: AdminNavBadgeKey; count: number; icon: LucideIcon }
  | (ChequeAlert & { category: "cheque"; title: string })
);

export function AlertList({
  locale,
  summary,
  cheques,
  dismissLabel,
  onOpen,
  onDismiss,
  onUndo,
}: {
  locale: Locale;
  summary: Row[];
  cheques: Row[];
  dismissLabel: string;
  onOpen: () => void;
  onDismiss: (id: string) => void;
  onUndo?: () => void;
}) {
  const t = copy[locale];
  const words = labels(locale);
  const dates = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const amounts = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  function renderRow(row: Row) {
    if (row.category === "cheque") {
      const { cheque, remaining, kind } = row;
      const late = remaining !== null && remaining < 0;
      const n = Math.abs(remaining ?? 0);
      const overdue = (
        n === 1
          ? t.one
          : n === 2
            ? t.two
            : n % 100 >= 3 && n % 100 <= 10
              ? t.few
              : t.many
      ).replace("{n}", n.toLocaleString(locale));
      const title =
        remaining === null
          ? row.title
          : kind === "delay" || kind === "plannedSoon"
            ? words.planned
            : words.deadline;
      const timing =
        remaining === null
          ? null
          : late
            ? overdue
            : relative.format(remaining, "day");
      const tone =
        kind === "CLEARED"
          ? tones.cleared
          : late || kind === "BOUNCED" || remaining === 0
            ? tones.lowStock
            : n > 3
              ? tones.pendingOrders
              : tones.unpaidInvoices;
      return (
        <li key={row.id} className="p-4">
          <div className="flex items-start gap-2.5">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}
            >
              <Landmark className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                {title}
                {timing && (
                  <span className={`rounded-md px-2 py-0.5 text-xs ${tone}`}>
                    {timing}
                  </span>
                )}
              </div>
              <time
                dateTime={row.target}
                className="text-xs text-muted-foreground"
              >
                {dates.format(new Date(row.target))}
              </time>
            </div>
          </div>
          <div className="my-3 space-y-1 text-sm [overflow-wrap:anywhere]">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
              <bdi>{cheque.party}</bdi>
              <bdi className="font-semibold tabular-nums">
                {amounts.format(Number(cheque.amount))} {cheque.currency}
              </bdi>
            </div>
            <div className="text-xs text-muted-foreground">
              {words.number} <bdi>{cheque.number}</bdi>
              {cheque.reference !== cheque.number && (
                <>
                  {" "}
                  · <bdi>{cheque.reference}</bdi>
                </>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <Link
              href={row.href}
              onClick={onOpen}
              className="inline-flex min-h-9 items-center rounded-lg bg-primary px-3 text-primary-foreground hover:bg-primary/90"
            >
              {t.view}
            </Link>
            <button
              type="button"
              aria-label={dismissLabel + " · " + title + " " + cheque.reference}
              onClick={() => onDismiss(row.id)}
              className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-lg px-2 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-3.5" />
              {dismissLabel}
            </button>
          </div>
        </li>
      );
    }
    const Icon = row.icon;
    const title = t[row.category];
    const tone = tones[row.category];
    return (
      <li
        key={row.id}
        className="flex items-center pe-1 transition-colors hover:bg-muted/60 focus-within:bg-muted/60"
      >
        <Link
          href={row.href}
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3.5 focus-visible:outline-primary sm:px-4"
        >
          <span
            className={`grid size-9 shrink-0 place-items-center rounded-xl ${tone}`}
          >
            <Icon className="size-[18px]" />
          </span>
          <span className="min-w-0 font-medium leading-5">{title}</span>
          <span
            className={`ms-auto min-w-7 rounded-lg px-2 py-1 text-center text-sm font-semibold tabular-nums ${tone}`}
          >
            {row.count.toLocaleString(locale)}
          </span>
        </Link>
        <button
          type="button"
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-primary"
          title={dismissLabel}
          aria-label={[dismissLabel, title].join(" ").trim()}
          onClick={() => onDismiss(row.id)}
        >
          <X className="size-4" />
        </button>
      </li>
    );
  }
  return (
    <>
      <div className="min-h-0 overflow-y-auto overscroll-contain bg-muted/30 px-3 pb-4 sm:px-5">
        {(
          [
            ["summary", summary],
            ["cheques", cheques],
          ] as const
        ).map(
          ([key, rows]) =>
            rows.length > 0 && (
              <section key={key}>
                <h3 className="px-1 pb-2 pt-4 text-xs font-semibold text-muted-foreground">
                  {t[key]}
                </h3>
                <ul className="divide-y overflow-hidden rounded-2xl border bg-card shadow-xs">
                  {rows.map(renderRow)}
                </ul>
              </section>
            ),
        )}
        {!summary.length && !cheques.length && (
          <div
            role="status"
            className="flex flex-col items-center gap-3 pb-8 pt-12 font-medium"
          >
            <span
              className={`grid size-14 place-items-center rounded-full ${tones.cleared}`}
            >
              <BellCheck />
            </span>
            {t.empty}
          </div>
        )}
      </div>
      {onUndo && (
        <div className="flex items-center justify-between border-t px-5 py-2 text-sm">
          <span role="status">{t.hidden}</span>
          <button
            type="button"
            onClick={onUndo}
            className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 font-semibold text-primary hover:bg-muted"
          >
            <Undo2 className="size-4 rtl:-scale-x-100" />
            {t.undo}
          </button>
        </div>
      )}
    </>
  );
}
