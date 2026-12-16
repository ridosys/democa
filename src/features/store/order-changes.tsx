"use client";
import { useState } from "react";
import { useTransition } from "@/hooks/use-activity";
import { useLocale } from "@/i18n/locale-provider";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pencil, Wallet, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { translator } from "./labels";
import {
  orderProducts,
  editOnlineItems,
  payOnlineOrder,
} from "./admin-actions";

type Base = { orderId: string; number: string; version: string };
type Line = {
  id: string;
  quantity: number;
  options: string[];
  title: string;
  price: string;
  variant: string;
};
type Preview = Exclude<
  Awaited<ReturnType<typeof editOnlineItems>>,
  { error: string }
>;

export function EditOnlineProducts({
  orderId,
  number,
  version,
  initial,
  notes,
  total,
}: Base & { initial: Line[]; notes: string; total: string }) {
  const { locale } = useLocale(),
    t = translator(locale);
  const [open, setOpen] = useState(false),
    [busy, run] = useTransition();
  const [products, setProducts] = useState<
    Awaited<ReturnType<typeof orderProducts>>
  >([]);
  const [lines, setLines] = useState(initial),
    [text, setText] = useState(notes),
    [query, search] = useState("");
  const [replacing, replace] = useState<number | null>(null);
  const [selected, choose] = useState(""),
    [options, pick] = useState<string[]>([]);
  const [review, setReview] = useState<Preview>(),
    [error, fail] = useState("");
  const product = products.find((p) => p.id === selected);
  const filtered = products.filter((p) =>
    p.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  function change(next: Line[]) {
    setLines(next);
    setReview(undefined);
    fail("");
  }
  function add() {
    if (!product) return;
    const variants = product.groups.flatMap((g) =>
      g.options.filter((v) => options.includes(v.id)),
    );
    const previous = replacing === null ? undefined : lines[replacing];
    const quantity = previous?.quantity ?? 1;
    const other = lines.filter((_, k) => k !== replacing);
    const existing = other.findIndex(
      (i) =>
        i.id === product.id &&
        i.options.length === options.length &&
        i.options.every((o) => options.includes(o)),
    );
    if (existing >= 0)
      change(
        other.map((i, k) =>
          k === existing ? { ...i, quantity: i.quantity + quantity } : i,
        ),
      );
    else
      change([
        ...other,
        {
          id: product.id,
          title: product.title,
          quantity,
          options,
          variant: variants.map((o) => o.name).join(" · "),
          price: variants
            .reduce((s, v) => s + v.extra, product.price)
            .toFixed(2),
        },
      ]);
    replace(null);
    choose("");
    pick([]);
    search("");
  }
  function submit() {
    if (busy) return;
    fail("");
    run(async () => {
      try {
        const result = await editOnlineItems({
          orderId,
          version,
          notes: text,
          items: lines.map(({ id, quantity, options }) => ({
            id,
            quantity,
            options,
          })),
          quote: review?.quote,
        });
        if ("error" in result) {
          fail(t(result.error));
          setReview(undefined);
          return;
        }
        if (result.saved) {
          setOpen(false);
          toast.success(t("saved"));
        } else setReview(result);
      } catch {
        fail(t("invalid"));
        setReview(undefined);
      }
    });
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (busy) return;
        setOpen(v);
        if (!v) return;
        change(initial);
        replace(null);
        setText(notes);
        search("");
        choose("");
        pick([]);
        run(async () => {
          try {
            setProducts(await orderProducts());
          } catch {
            setProducts([]);
            fail(t("editUnavailable"));
          }
        });
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            <Pencil />
            {t("editItems")}
          </Button>
        }
      />
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogTitle>
          {t("editItems")} · <bdi>{number}</bdi>
        </DialogTitle>
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          {lines.map((i, k) => (
            <div
              key={i.id + k}
              className="flex items-center gap-2 border-b pb-2"
            >
              <div className="min-w-0 flex-1 break-words">
                {i.title}
                <div className="text-xs text-muted-foreground">
                  {i.variant} <bdi>{review?.prices[k] ?? i.price} MAD</bdi>
                </div>
              </div>
              <Input
                type="number"
                min={1}
                max={999}
                step={1}
                className="w-20"
                aria-label={t("quantity") + " " + i.title}
                value={i.quantity || ""}
                onChange={(e) =>
                  change(
                    lines.map((l, n) =>
                      n === k
                        ? { ...l, quantity: e.target.valueAsNumber || 0 }
                        : l,
                    ),
                  )
                }
              />
              <Button
                variant={replacing === k ? "secondary" : "ghost"}
                size="icon"
                aria-label={t("replaceItem") + " " + i.title}
                onClick={() => {
                  replace(k);
                  choose(products.some((p) => p.id === i.id) ? i.id : "");
                  search("");
                  pick(i.options);
                  setReview(undefined);
                }}
              >
                <Pencil />
              </Button>
              <Button
                disabled={replacing !== null}
                variant="ghost"
                size="icon"
                aria-label={t("remove") + " " + i.title}
                onClick={() => change(lines.filter((_, n) => k !== n))}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          {replacing !== null && (
            <div className="flex items-center justify-between gap-2">
              <span>
                {t("replaceItem")} · {lines[replacing].title}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  replace(null);
                  choose("");
                  search("");
                  pick([]);
                }}
              >
                {t("close")}
              </Button>
            </div>
          )}
          <Input
            type="search"
            placeholder={t("search")}
            aria-label={t("search")}
            value={query}
            onChange={(e) => {
              search(e.target.value);
              choose("");
              pick([]);
            }}
          />
          <div className="flex gap-2">
            <select
              className="min-w-0 flex-1 rounded-md border bg-card px-2"
              aria-label={t("products")}
              value={selected}
              onChange={(e) => {
                choose(e.target.value);
                pick([]);
              }}
            >
              <option value="">
                {filtered.length ? t("products") : t("empty")}
              </option>
              {filtered.map((p) => (
                <option
                  value={p.id}
                  key={p.id}
                  disabled={!p.available && !initial.some((i) => i.id === p.id)}
                >
                  {p.title} · {p.price.toFixed(2)} MAD{" "}
                  {!p.available &&
                    !initial.some((i) => i.id === p.id) &&
                    t("outOfStock")}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              disabled={
                !product ||
                (replacing === null && lines.length >= 80) ||
                product.groups.some(
                  (g) =>
                    g.isRequired &&
                    !g.options.some((o) => options.includes(o.id)),
                )
              }
              onClick={add}
            >
              {replacing === null ? <Plus /> : <Pencil />}
              {t(replacing === null ? "add" : "replaceItem")}
            </Button>
          </div>
          {product?.groups.map((g, index) => (
            <fieldset key={index} className="flex flex-wrap gap-3">
              <legend>
                {g.name}
                {g.isRequired ? " *" : ""}
              </legend>
              {g.options.map((o) => (
                <label key={o.id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={options.includes(o.id)}
                    onChange={(e) =>
                      pick(
                        e.target.checked
                          ? [
                              ...options.filter(
                                (id) =>
                                  g.allowMultiple ||
                                  !g.options.some((v) => v.id === id),
                              ),
                              o.id,
                            ]
                          : options.filter((id) => id !== o.id),
                      )
                    }
                  />
                  {o.name} {o.extra !== 0 && <bdi>{o.extra} MAD</bdi>}
                </label>
              ))}
            </fieldset>
          ))}
          <label className="grid gap-1">
            {t("notes")}
            <Input
              maxLength={180}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setReview(undefined);
              }}
            />
          </label>
        </fieldset>
        <div className="rounded-md bg-muted p-3" aria-live="polite">
          <div className="flex justify-between">
            {t("previousTotal")}
            <bdi>{total} MAD</bdi>
          </div>
          {review &&
            Object.entries(review.summary).map(([k, v]) => (
              <div
                key={k}
                className={
                  "flex justify-between " +
                  (k === "total" ? "font-semibold" : "")
                }
              >
                {t(k)}
                <bdi>
                  {k === "discount" && Number(v) > 0 ? "−" : ""}
                  {v} MAD
                </bdi>
              </div>
            ))}
        </div>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
        <Button
          disabled={
            busy ||
            !!selected ||
            replacing !== null ||
            !lines.length ||
            lines.some(
              (i) =>
                !Number.isInteger(i.quantity) ||
                i.quantity < 1 ||
                i.quantity > 999,
            )
          }
          aria-busy={busy}
          className="app-working"
          onClick={submit}
        >
          {t(busy ? "loading" : review ? "save" : "review")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export function OnlinePayment({
  orderId,
  number,
  version,
  invoiceId,
  expectedPaid,
  remaining,
  bank,
}: Base & {
  invoiceId: string | null;
  expectedPaid: string;
  remaining: string;
  bank: boolean;
}) {
  const { locale, t: dict } = useLocale(),
    t = translator(locale);
  const [open, setOpen] = useState(false),
    [busy, run] = useTransition(),
    [error, fail] = useState("");
  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          fail("");
          setOpen(v);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button size="sm">
            <Wallet />
            {dict.invoices.recordPayment}
          </Button>
        }
      />
      <DialogContent>
        <DialogTitle>
          {dict.invoices.recordPayment} · <bdi>{number}</bdi>
        </DialogTitle>
        <p>
          {dict.invoices.remainingBalance} · <bdi>{remaining} MAD</bdi>
        </p>
        {!invoiceId && (
          <p className="rounded-md bg-muted p-3">
            {t("paymentCreatesInvoice")}
          </p>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) return;
            const values = new FormData(e.currentTarget);
            fail("");
            run(async () => {
              try {
                const result = await payOnlineOrder({
                  orderId,
                  version,
                  invoiceId,
                  expectedPaid,
                  amount: values.get("amount"),
                  method: values.get("method"),
                });
                if (result.error) return fail(result.error);
                setOpen(false);
                toast.success(dict.purchases.paymentRecordedToast);
              } catch {
                fail(dict.invoices.paymentError);
              }
            });
          }}
        >
          <fieldset disabled={busy} className="grid gap-4">
            <label className="grid gap-1">
              {dict.invoices.amountPaid}
              <Input
                name="amount"
                dir="ltr"
                type="number"
                min="0.01"
                max={remaining}
                step="0.01"
                required
                defaultValue={remaining}
              />
            </label>
            <label className="grid gap-1">
              {dict.invoices.paymentMethod}
              <select
                name="method"
                defaultValue={bank ? "BANK_TRANSFER" : "CASH"}
                className="rounded-md border bg-card p-2"
              >
                {(
                  ["CASH", "BANK_TRANSFER", "CREDIT_CARD", "OTHER"] as const
                ).map((m) => (
                  <option key={m} value={m}>
                    {dict.statusLabels.paymentMethod[m]}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="app-working" aria-busy={busy}>
              {busy ? t("loading") : dict.invoices.recordPayment}
            </Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
