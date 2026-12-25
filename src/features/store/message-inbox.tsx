"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Mail,
  MailOpen,
  MessageCircle,
  Phone,
  RefreshCw,
  Search,
  Undo2,
  X,
} from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { StoreMessage } from "@/generated/prisma/client";
import { translator } from "./labels";
import { changeMessageStatus } from "./admin-actions";
import {
  messageStates,
  whatsappNumber,
  type MessageState,
} from "./contact-message";

type Message = Omit<StoreMessage, "requestId" | "createdAt"> & {
  createdAt: string;
};
type Props = {
  rows: Message[];
  locale: Locale;
  status?: MessageState;
  counts: Partial<Record<MessageState, number>>;
  page: number;
  q: string;
};

const control =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-muted disabled:opacity-60";
const primary =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60";

export function MessageInbox({ rows, locale, status, counts, page, q }: Props) {
  const t = translator(locale);
  const router = useRouter();
  const [selected, select] = useState<Message | null>(null);
  const [busy, start] = useTransition();
  const [failed, fail] = useState(false);
  const current = rows.find((x) => x.id === selected?.id) ?? selected;
  const all = messageStates.reduce((sum, key) => sum + (counts[key] ?? 0), 0);
  const total = status ? (counts[status] ?? 0) : all;
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  });
  const filters = [undefined, ...messageStates];
  function href(filter?: MessageState, n = 1, term = q) {
    const params = new URLSearchParams();
    if (filter) params.set("status", filter);
    if (term) params.set("q", term);
    if (n > 1) params.set("page", String(n));
    return "/dashboard/ecommerce/inbox" + (params.size ? "?" + params : "");
  }
  function update(row: Message, next: MessageState) {
    fail(false);
    start(async () => {
      try {
        const ok = await changeMessageStatus({
          id: row.id,
          previous: row.status,
          status: next,
        });
        if (!ok) fail(true);
        else
          select((prev) =>
            prev?.id === row.id ? { ...row, status: next } : prev,
          );
      } catch {
        fail(true);
      }
    });
  }
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) router.refresh();
    }, 45000);
    return () => clearInterval(timer);
  }, [router]);
  return (
    <section className="@container space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Inbox size={24} />
          </span>
          <div>
            <h2 className="text-xl font-bold">{t("websiteInbox")}</h2>
            <p className="text-sm text-muted-foreground">{t("inboxHint")}</p>
          </div>
        </div>
        <div className="flex w-full gap-2 @2xl:w-auto">
          <form className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border bg-card px-3 focus-within:ring-2 focus-within:ring-primary">
            {status && <input type="hidden" name="status" value={status} />}
            <input
              className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none @2xl:w-64"
              name="q"
              type="search"
              aria-label={t("inboxSearch")}
              placeholder={t("inboxSearch")}
              defaultValue={q}
              maxLength={120}
            />
            {q && (
              <Link href={href(status, 1, "")} aria-label={t("clear")}>
                <X size={16} />
              </Link>
            )}
            <button aria-label={t("search")} className="p-1">
              <Search size={18} />
            </button>
          </form>
          <button
            className={control}
            disabled={busy}
            aria-label={t("inboxRefresh")}
            onClick={() => start(() => router.refresh())}
          >
            <RefreshCw size={17} className={busy ? "animate-spin" : ""} />
          </button>
        </div>
      </div>
      <nav className="flex flex-wrap gap-2">
        {filters.map((key) => (
          <Link
            key={key ?? "all"}
            href={href(key)}
            scroll={false}
            aria-current={status === key ? "page" : undefined}
            className="flex items-center gap-2 rounded-full border bg-card px-3 py-2 text-sm font-medium hover:bg-muted aria-[current=page]:border-primary/30 aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary"
          >
            {t(key ?? "inboxAll")}
            <span className="rounded-full bg-muted px-2 text-xs font-semibold tabular-nums text-foreground">
              {key ? (counts[key] ?? 0) : all}
            </span>
          </Link>
        ))}
      </nav>
      <div className="grid min-h-96 min-w-0 overflow-hidden rounded-2xl border bg-card shadow-sm @3xl:grid-cols-[minmax(270px,36%)_minmax(0,1fr)]">
        <div
          className={
            (current ? "hidden @3xl:flex" : "flex") +
            " min-w-0 flex-col @3xl:border-e"
          }
        >
          <div className="max-h-[65dvh] flex-1 divide-y overflow-auto">
            {!rows.length && (
              <div className="grid justify-items-center gap-3 p-10 text-center text-muted-foreground">
                <Inbox />
                {t("inboxEmpty")}
              </div>
            )}
            {rows.map((row) => (
              <button
                key={row.id}
                aria-pressed={row.id === current?.id}
                disabled={busy}
                onClick={() => {
                  select(row);
                  fail(false);
                  if (row.status === "UNREAD") update(row, "READ");
                }}
                className="flex w-full items-start gap-3 border-s-[3px] border-s-transparent p-4 text-start hover:bg-muted/60 aria-pressed:border-s-primary aria-pressed:bg-primary/5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 font-bold uppercase text-primary">
                  {Array.from(row.name)[0]}
                </span>
                <span className="grid min-w-0 flex-1 gap-1">
                  <span className="flex items-center gap-2">
                    <bdi className="truncate font-semibold">{row.name}</bdi>
                    {row.status === "UNREAD" && (
                      <span
                        aria-label={t("UNREAD")}
                        className="ms-auto size-2 shrink-0 rounded-full bg-primary"
                      />
                    )}
                    {row.status === "RESOLVED" && (
                      <CheckCheck
                        aria-label={t("RESOLVED")}
                        size={17}
                        className="ms-auto text-emerald-600"
                      />
                    )}
                  </span>
                  <span className="text-sm font-medium">{t(row.subject)}</span>
                  <bdi className="truncate text-sm text-muted-foreground">
                    {row.message}
                  </bdi>
                  <time
                    className="mt-1 text-xs text-muted-foreground"
                    dateTime={row.createdAt}
                  >
                    {date.format(new Date(row.createdAt))}
                  </time>
                </span>
              </button>
            ))}
          </div>
          {(page > 1 || total > 30) && (
            <div className="flex items-center justify-between border-t p-3 text-sm">
              {page > 1 && (
                <Link
                  className={control}
                  href={href(status, page - 1)}
                  aria-label={t("previous")}
                >
                  <ChevronLeft className="rtl:rotate-180" size={16} />
                </Link>
              )}
              <span className="mx-auto">
                {page} / {Math.max(1, Math.ceil(total / 30))}
              </span>
              {total > page * 30 && (
                <Link
                  className={control}
                  href={href(status, page + 1)}
                  aria-label={t("next")}
                >
                  <ChevronRight className="rtl:rotate-180" size={16} />
                </Link>
              )}
            </div>
          )}
        </div>
        {current ? (
          <article className="flex min-w-0 flex-col gap-5 p-4 @3xl:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <button
                className={control + " @3xl:hidden"}
                onClick={() => select(null)}
                aria-label={t("inbox")}
              >
                <ArrowLeft className="rtl:rotate-180" size={18} />
              </button>
              <span
                className={
                  "rounded-full px-3 py-1 text-xs font-semibold " +
                  (current.status === "RESOLVED"
                    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "bg-primary/10 text-primary")
                }
              >
                {t(current.status)}
              </span>
              <time
                dateTime={current.createdAt}
                className="ms-auto text-xs text-muted-foreground"
              >
                {date.format(new Date(current.createdAt))}
              </time>
            </div>
            <div className="space-y-3">
              <h3 className="text-xl font-bold">{t(current.subject)}</h3>
              <p className="font-semibold [overflow-wrap:anywhere]">
                <bdi>{current.name}</bdi>
              </p>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <a
                  className="flex items-center gap-2 hover:text-primary"
                  href={"tel:" + current.phone}
                >
                  <Phone size={15} />
                  <bdi dir="ltr">{current.phone}</bdi>
                </a>
                {current.email && (
                  <a
                    className="flex min-w-0 items-center gap-2 hover:text-primary"
                    href={"mailto:" + current.email}
                  >
                    <Mail className="shrink-0" size={15} />
                    <bdi className="[overflow-wrap:anywhere]">
                      {current.email}
                    </bdi>
                  </a>
                )}
              </div>
            </div>
            <p
              dir="auto"
              className="min-h-32 whitespace-pre-wrap rounded-xl bg-muted/50 p-5 leading-7 [overflow-wrap:anywhere]"
            >
              {current.message}
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                className={primary}
                target="_blank"
                rel="noopener noreferrer"
                href={"https://wa.me/" + whatsappNumber(current.phone)}
              >
                <MessageCircle size={17} />
                WhatsApp
              </a>
              {current.email && (
                <a
                  className={control}
                  href={
                    "mailto:" +
                    current.email +
                    "?subject=" +
                    encodeURIComponent(t(current.subject))
                  }
                >
                  <Mail size={17} />
                  {t("inboxReply")}
                </a>
              )}
            </div>
            {failed && (
              <p role="alert" className="text-sm text-destructive">
                {t("inboxFailed")}
              </p>
            )}
            <div className="mt-auto flex flex-wrap gap-2 border-t pt-4">
              <button
                disabled={busy}
                className={control}
                onClick={() =>
                  update(
                    current,
                    current.status === "RESOLVED" ? "READ" : "RESOLVED",
                  )
                }
              >
                {current.status === "RESOLVED" ? (
                  <Undo2 size={16} />
                ) : (
                  <CheckCheck size={17} />
                )}
                {t(
                  current.status === "RESOLVED"
                    ? "inboxReopen"
                    : "inboxResolve",
                )}
              </button>
              <button
                disabled={busy}
                className={control}
                onClick={() =>
                  update(
                    current,
                    current.status === "UNREAD" ? "READ" : "UNREAD",
                  )
                }
              >
                {current.status === "UNREAD" ? (
                  <MailOpen size={16} />
                ) : (
                  <Mail size={16} />
                )}
                {t(current.status === "UNREAD" ? "inboxRead" : "inboxUnread")}
              </button>
            </div>
          </article>
        ) : (
          <div className="hidden place-content-center justify-items-center gap-4 bg-muted/20 p-10 text-center text-muted-foreground @3xl:grid">
            <MailOpen size={38} strokeWidth={1.4} />
            {t("inboxSelect")}
          </div>
        )}
      </div>
    </section>
  );
}
