"use client";
import { Check, ChevronDown, FileText, Truck, X, Undo2, PackageCheck } from "lucide-react";
import Link from "next/link";
import { useConfirmation } from "@/components/shared/confirmation";
import { useId, useState, type ReactNode } from "react";
import { useTransition } from "@/hooks/use-activity";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/i18n/locale-provider";
import { Fields, type Tree } from "./fields";
import { translator } from "./labels";
import {
  saveCoupon,
  publishProducts,
  fulfill,
  shippingDetails,
  invoiceOnline,
} from "./admin-actions";
import { ListingRow, type AdminProduct } from "./listing-editor";

function useTask() {
  const [busy, run] = useTransition(),
    { locale } = useLocale(),
    t = translator(locale);
  const [action, setAction] = useState("");
  function task(fn: () => Promise<void>, key = "save") {
    if (busy) return;
    setAction(key);
    run(async () => {
      try {
        await fn();
        toast.success(t("saved"));
      } catch {
        toast.error(t("invalid"));
      }
    });
  }
  return { busy, action: busy ? action : null, task, t, locale };
}
function Form({
  initial,
  submit,
  extra,
}: {
  initial: Tree;
  submit: (x: Tree) => Promise<void>;
  extra?: ReactNode;
}) {
  const [data, set] = useState(initial),
    { busy, task, t } = useTask();
  return (
    <form
      className="my-3 grid max-w-xl gap-3 rounded-lg border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        task(() => submit(data));
      }}
    >
      {extra}
      <Fields data={data} change={set} />
      <Button
        className="app-working"
        aria-busy={busy}
        disabled={busy}
        type="submit"
      >
        {t(busy ? "loading" : "save")}
      </Button>
    </form>
  );
}
export function Listings({ rows }: { rows: AdminProduct[] }) {
  const ask = useConfirmation();
  const [selected, pick] = useState<string[]>([]),
    { busy, action, task, t } = useTask();
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-label={t("all")}
          type="checkbox"
          checked={!!rows.length && selected.length === rows.length}
          onChange={(e) => pick(e.target.checked ? rows.map((x) => x.id) : [])}
        />
        {[true, false].map((show) => (
          <Button
            key={String(show)}
            className="app-working"
            aria-busy={action === String(show)}
            variant={show ? "default" : "outline"}
            disabled={busy || !selected.length}
            onClick={async () => {
              if (
                await ask({
                  title:
                    t(show ? "publish" : "unpublish") +
                    " (" +
                    selected.length +
                    ")",
                  description: t("confirm"),
                })
              )
                task(async () => {
                  await publishProducts(selected, show);
                  pick([]);
                }, String(show));
            }}
          >
            {t(show ? "publish" : "unpublish")} ({selected.length})
          </Button>
        ))}
      </div>
      <div className="divide-y">
        {rows.map((p) => (
          <ListingRow
            key={p.id}
            product={p}
            products={rows}
            checked={selected.includes(p.id)}
            toggle={(checked) =>
              pick(
                checked
                  ? [...selected, p.id]
                  : selected.filter((id) => id !== p.id),
              )
            }
          />
        ))}
      </div>
    </div>
  );
}
export function Coupons({
  rows,
  products,
  categories,
}: {
  rows: Tree[];
  products: { id: string; name: string }[];
  categories: { id: string; name: string }[];
}) {
  const { t } = useTask();
  return (
    <div>
      {[null, ...rows].map((row, i) => (
        <div key={String(row?.code || i)} className="border-b py-3">
          {row && typeof row.counted === "number" && (
            <Link
              className="float-end text-sm font-medium text-primary hover:underline"
              href={
                "/dashboard/ecommerce/orders?coupon=" +
                encodeURIComponent(String(row.code))
              }
            >
              {t("usageHistory")} · {t("countedUses")} {row.counted}
              {row.maximum ? " / " + String(row.maximum) : ""}
            </Link>
          )}
          <details>
            <summary className="cursor-pointer font-semibold">
              {String(row?.code || t("add"))}
            </summary>
            <CouponForm
              initial={row}
              products={products}
              categories={categories}
            />
          </details>
        </div>
      ))}
    </div>
  );
}
function CouponForm({
  initial,
  products,
  categories,
}: {
  initial: Tree | null;
  products: { id: string; name: string }[];
  categories: { id: string; name: string }[];
}) {
  const { t } = useTask(),
    [kind, set] = useState(String(initial?.kind || "percentage")),
    [productId, product] = useState(String(initial?.productId || "")),
    [categoryId, category] = useState(String(initial?.categoryId || ""));
  return (
    <Form
      initial={{
        code: initial?.code || "",
        active: initial?.active ?? true,
        value: initial?.value || 0,
        minimum: initial?.minimum || 0,
        maximum: initial?.maximum || 0,
        perBuyer: initial?.perBuyer || 0,
        starts: initial?.starts || "",
        ends: initial?.ends || "",
      }}
      extra={
        <>
          <select
            className="border bg-card p-2"
            value={kind}
            onChange={(e) => set(e.target.value)}
          >
            {["percentage", "fixed", "shipping"].map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
          {(
            [
              ["products", products, productId, product],
              ["categories", categories, categoryId, category],
            ] as const
          ).map(([k, opts, value, change]) => (
            <select
              className="border bg-card p-2"
              key={k}
              value={value}
              onChange={(e) => change(e.target.value)}
            >
              <option value="">
                {t("all")} · {t(k)}
              </option>
              {opts.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          ))}
        </>
      }
      submit={(x) =>
        saveCoupon({
          ...x,
          kind,
          productId: productId || null,
          categoryId: categoryId || null,
          starts: x.starts || null,
          ends: x.ends || null,
          maximum: x.maximum || null,
          perBuyer: x.perBuyer || null,
        })
      }
    />
  );
}
export function OrderDetails({
  number,
  summary,
  children,
}: {
  number: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { locale } = useLocale();
  const t = translator(locale);
  const label = t(open ? "close" : "orderDetails");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {summary}
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          aria-controls={id}
          aria-label={label + " " + number}
          onClick={() => setOpen((v) => !v)}
        >
          {label}
        </Button>
      </div>
      <div id={id} hidden={!open} className="min-w-0 space-y-3 border-t pt-3">
        {children}
      </div>
    </>
  );
}

export function OrderTools({
  receipt,
  children,
  id,
  stages,
  details,
  invoice,
  editable,
}: {
  children: ReactNode;
  receipt: string | null;
  id: string;
  stages: string[];
  details: Tree;
  invoice: boolean;
  editable: boolean;
}) {
  const ask = useConfirmation();
  const { busy, action, t, task } = useTask();
  return (
    <div className="space-y-3 empty:hidden">
      <div className="flex flex-wrap items-center gap-2 empty:hidden @max-lg:[&>button]:grow">
        <div className="me-auto flex flex-wrap items-center gap-2 empty:hidden @max-lg:w-full @max-lg:[&>button]:grow">
        {invoice && (
          <Button
            disabled={busy}
            className="app-working"
            variant="default"
            aria-busy={action === "invoice"}
            size="sm"
            onClick={async () => {
              if (await ask({ title: t("generateInvoice"), description: t("confirm") }))
                task(() => invoiceOnline(id), "invoice");
            }}
          >
            <FileText />{t("generateInvoice")}
          </Button>
        )}
        {stages.map((k) => (
          <Button
            size="sm"
            variant={k === "CANCELLED" ? "destructive" : k === "RETURNED" || invoice ? "outline" : "default"}
            disabled={busy}
            key={k}
            className="app-working"
            aria-busy={action === k}
            onClick={async () => {
              if (await ask({ title: t(k), description: t("confirm") }))
                task(async () => {
                  await fulfill(id, k);
                  window.dispatchEvent(new Event("store:orders-changed"));
                }, k);
            }}
          >
            {k === "CANCELLED" ? <X /> : k === "RETURNED" ? <Undo2 /> :
              k === "SHIPPED" ? <Truck /> : k === "PREPARING" ? <PackageCheck /> : <Check />}
            {t(k === "CONFIRMED" ? "confirmOrderAction" : k === "CANCELLED" ? "cancelOrderAction" : k)}
          </Button>
        ))}
        </div>
        {children}
      </div>
      {editable && (
        <details className="group/shipping rounded-xl border bg-card px-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 py-3 text-sm font-medium hover:text-primary [&::-webkit-details-marker]:hidden">
            <Truck size={17} className="text-primary" />
            {t("editShipping")}
            <ChevronDown size={16} className="ms-auto transition-transform group-open/shipping:rotate-180" />
          </summary>
          <Form
            key={JSON.stringify(details)}
            initial={details}
            submit={(x) => shippingDetails(id, x)}
            extra={receipt && (
              <label className="grid min-w-0 gap-1.5 text-sm">
                {t("token")}
                <input dir="ltr" readOnly value={receipt} onFocus={(e) => e.target.select()}
                  className="h-10 min-w-0 rounded-xl border bg-muted px-3 font-mono text-sm" />
              </label>
            )}
          />
        </details>
      )}
    </div>
  );
}
