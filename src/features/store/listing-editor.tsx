"use client";

import { useState } from "react";
import Image from "next/image";
import { Package, Pencil, RotateCcw, Star } from "lucide-react";
import { toast } from "sonner";
import type { z } from "zod";
import { useTransition } from "@/hooks/use-activity";
import { useLocale } from "@/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Fields } from "./fields";
import { emptyListing, type listingContent } from "./config";
import { listingPrice, type Prices, type Tier } from "./listing-price";
import { translator } from "./labels";
import { saveListing } from "./admin-actions";

export type AdminProduct = {
  id: string;
  title: string;
  slug: string;
  sku: string;
  category: string;
  stock: string;
  image: string;
  tier: Tier;
  prices: Prices<string>;
  state: string;
  listing: null | {
    visible: boolean;
    featured: boolean;
    slug: string;
    price: string | null;
    compare: string | null;
    starts: string;
    ends: string;
    content: z.infer<typeof listingContent>;
  };
};

function Photo({ src, large = false }: { src: string; large?: boolean }) {
  const [broken, setBroken] = useState(false);
  const size = large ? 96 : 56;
  return (
    <span
      className={
        "grid shrink-0 place-items-center overflow-hidden rounded-lg border bg-white " +
        (large ? "size-20 sm:size-24" : "size-12 sm:size-14")
      }
    >
      {src && !broken ? (
        <Image
          alt=""
          src={src}
          width={size}
          height={size}
          className="size-full object-contain p-1"
          onError={() => setBroken(true)}
        />
      ) : (
        <Package className="size-5 text-slate-400" aria-hidden />
      )}
    </span>
  );
}

export function ListingRow({
  product: p,
  products,
  checked,
  toggle,
}: {
  product: AdminProduct;
  products: AdminProduct[];
  checked: boolean;
  toggle: (v: boolean) => void;
}) {
  const { locale } = useLocale(),
    t = translator(locale);
  const [open, setOpen] = useState(false);
  const price = listingPrice(p.tier, p.prices, p.listing?.price ?? null);
  const status =
    p.state === "published" && !Number(price) ? "noPrice" : p.state;
  return (
    <div className="flex items-center gap-3 py-3">
      <input
        type="checkbox"
        className="size-4 shrink-0 accent-primary"
        aria-label={p.title}
        checked={checked}
        onChange={(e) => toggle(e.target.checked)}
      />
      <Photo key={p.image} src={p.image} />
      <div className="grid min-w-0 flex-1 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-5">
        <div className="min-w-0">
          <button
            type="button"
            className="flex max-w-full items-center gap-1 text-start font-semibold hover:text-primary"
            onClick={() => setOpen(true)}
          >
            <bdi className="truncate">{p.title}</bdi>
            {p.listing?.featured && (
              <Star
                className="size-3.5 shrink-0 fill-current text-amber-500"
                aria-label={t("featured")}
              />
            )}
          </button>
          <div className="truncate text-xs text-muted-foreground">
            <bdi>{p.sku}</bdi> · {p.category} · {t("stock")} {p.stock}
          </div>
        </div>
        <span
          className={
            "w-fit rounded-full px-2.5 py-1 text-xs " +
            (status === "published"
              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "bg-muted text-muted-foreground")
          }
        >
          {t(status)}
        </span>
        <div className="sm:min-w-32 sm:text-end">
          <strong className="tabular-nums">
            <bdi>{Number(price) ? price + " MAD" : t("noPrice")}</bdi>
          </strong>
          <div className="text-xs text-muted-foreground">
            {p.listing?.price || p.tier === "custom"
              ? t("custom")
              : t("defaultPrice")}
            {p.listing?.price && p.tier !== "custom" && (
              <>
                {" "}
                · {t("defaultPrice")} <bdi>{p.prices[p.tier]}</bdi>
              </>
            )}
          </div>
        </div>
      </div>
      <Button
        size="sm"
        variant="outline"
        aria-label={t("edit") + " " + p.title}
        onClick={() => setOpen(true)}
      >
        <Pencil />
        <span className="hidden md:inline">{t("edit")}</span>
      </Button>
      {open && (
        <ProductEditor
          product={p}
          products={products}
          close={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function ProductEditor({
  product: p,
  products,
  close,
}: {
  product: AdminProduct;
  products: AdminProduct[];
  close: () => void;
}) {
  const { locale } = useLocale(),
    t = translator(locale);
  const r = p.listing;
  const [lang, setLang] = useState(locale);
  const [busy, run] = useTransition();
  const [error, fail] = useState("");
  const [settings, update] = useState({
    visible: r?.visible ?? false,
    featured: r?.featured ?? false,
    slug: r?.slug ?? p.slug,
    starts: r?.starts ?? "",
    ends: r?.ends ?? "",
  });
  const [content, setContent] = useState(r?.content ?? emptyListing);
  const [override, setOverride] = useState<string | null>(r?.price ?? null);
  const [compare, setCompare] = useState(r?.compare ?? "");
  const base = listingPrice(p.tier, p.prices, null);
  const value = override ?? (Number(base) ? (base ?? "") : "");
  const effective = Number(value);
  const linked = override === null && p.tier !== "custom";
  const { title, description, seo, specs, gallery, related } = content;
  function submit() {
    if (busy) return;
    if (settings.starts && settings.ends && settings.starts >= settings.ends)
      return fail(t("invalidDates"));
    if ((settings.visible || override !== null) && !effective)
      return fail(t("needPrice"));
    fail("");
    run(async () => {
      try {
        await saveListing(p.id, {
          ...settings,
          content,
          starts: settings.starts || null,
          ends: settings.ends || null,
          price: override === null ? null : effective,
          compare: Number(compare) || null,
        });
        toast.success(t("saved"));
        close();
      } catch {
        fail(t("invalid"));
      }
    });
  }
  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !busy) close();
      }}
    >
      <DialogContent
        className="flex min-w-0 flex-col gap-0 p-0 sm:max-w-3xl"
        style={{ maxBlockSize: "92dvh", overflow: "hidden" }}
      >
        <DialogTitle className="shrink-0 truncate border-b px-5 py-4 pe-12">
          {t("edit")} · <bdi>{p.title}</bdi>
        </DialogTitle>
        <form
          className="flex min-h-0 min-w-0 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain">
            <fieldset disabled={busy} className="min-w-0 space-y-5 p-3 sm:p-6">
              <div className="flex items-center gap-4">
                <Photo
                  key={gallery.find(Boolean) || p.image}
                  src={gallery.find(Boolean) || p.image}
                  large
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {p.category} · <bdi>{p.sku}</bdi>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("stock")} · {p.stock}
                  </p>
                  <div
                    className="mt-2 flex flex-wrap items-center gap-2"
                    aria-live="polite"
                  >
                    <strong className="text-xl tabular-nums">
                      <bdi>
                        {effective
                          ? effective.toFixed(2) + " MAD"
                          : t("noPrice")}
                      </bdi>
                    </strong>
                    {effective > 0 && Number(compare) > effective && (
                      <del className="text-muted-foreground">
                        <bdi>{Number(compare).toFixed(2)} MAD</bdi>
                      </del>
                    )}
                    <span className="rounded-md bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
                      {linked ? t("defaultPrice") : t("custom")}
                    </span>
                  </div>
                </div>
              </div>
              <section className="space-y-4 rounded-xl border p-3 sm:p-4">
                <div className="grid grid-cols-3 gap-1 sm:gap-2">
                  {(["price1", "price2", "price3"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      disabled={!Number(p.prices[k])}
                      className={
                        "min-w-0 break-words rounded-lg border px-1 py-2 text-center text-xs disabled:opacity-60 " +
                        (p.tier === k
                          ? "border-primary bg-primary/5"
                          : "hover:bg-muted")
                      }
                      onClick={() =>
                        setOverride(k === p.tier ? null : p.prices[k])
                      }
                    >
                      <span>
                        {t(k)}
                        {p.tier === k ? " · " + t("defaultPrice") : ""}
                      </span>
                      <bdi className="mt-1 block font-semibold tabular-nums">
                        {Number(p.prices[k]) ? p.prices[k] + " MAD" : "—"}
                      </bdi>
                    </button>
                  ))}
                </div>
                <div className="grid items-start gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <label className="grid gap-1.5 font-medium">
                      {t("onlinePrice")} (MAD)
                      <Input
                        name="price"
                        type="number"
                        inputMode="decimal"
                        min="0.01"
                        max={linked ? undefined : 9999999}
                        step="0.01"
                        dir="ltr"
                        required={settings.visible || override !== null}
                        placeholder="—"
                        value={value}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setOverride(e.target.value)}
                      />
                    </label>
                    <p className="text-xs text-muted-foreground">
                      {t(linked ? "linkedPrice" : "overridePrice")}
                    </p>
                    {base !== null && !linked && (
                      <button
                        type="button"
                        className="flex w-fit items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        onClick={() => {
                          setOverride(null);
                          fail("");
                        }}
                      >
                        <RotateCcw className="size-3.5" />
                        {t("useDefault")} · <bdi>{base} MAD</bdi>
                      </button>
                    )}
                  </div>
                  <label className="grid gap-1.5 font-medium">
                    {t("compare")} (MAD)
                    <Input
                      type="number"
                      name="compare"
                      min="0"
                      max="9999999"
                      step="0.01"
                      dir="ltr"
                      inputMode="decimal"
                      placeholder="—"
                      value={compare}
                      onChange={(e) => setCompare(e.target.value)}
                    />
                    <span className="text-xs font-normal text-muted-foreground">
                      {t("compareHint")}
                    </span>
                  </label>
                </div>
              </section>
              <div className="grid gap-3 sm:grid-cols-2">
                <Fields
                  data={{ visible: settings.visible }}
                  change={(x) => update({ ...settings, ...x })}
                />
                <Fields
                  data={{ featured: settings.featured }}
                  change={(x) => update({ ...settings, ...x })}
                />
              </div>
              <details className="border-t pt-3">
                <summary className="cursor-pointer font-semibold">
                  {t("listingContent")}
                </summary>
                <div className="mt-3 space-y-3">
                  <select
                    aria-label={t("language")}
                    className="rounded-md border bg-card p-2"
                    value={lang}
                    onChange={(e) => setLang(e.target.value as typeof lang)}
                  >
                    {["ar", "fr", "en"].map((l) => (
                      <option value={l} key={l}>
                        {l.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <Fields
                    data={{ title, description, packaging: content.packaging, specs, seo }}
                    language={lang}
                    change={(x) => setContent({ ...content, ...x })}
                  />
                </div>
              </details>
              <details className="border-t pt-3">
                <summary className="cursor-pointer font-semibold">
                  {t("gallery")} · {gallery.length}
                </summary>
                <Fields
                  data={{ gallery }}
                  change={(x) => setContent({ ...content, ...x })}
                />
              </details>
              <details className="border-t pt-3">
                <summary className="cursor-pointer font-semibold">
                  {t("related")} · {related.length}
                </summary>
                <Fields
                  data={{ related }}
                  products={products.filter((x) => x.id !== p.id)}
                  change={(x) => setContent({ ...content, ...x })}
                />
              </details>
              <details className="border-t pt-3">
                <summary className="cursor-pointer font-semibold">
                  {t("listingSettings")}
                </summary>
                <Fields
                  data={{
                    slug: settings.slug,
                    starts: settings.starts,
                    ends: settings.ends,
                  }}
                  change={(x) => update({ ...settings, ...x })}
                />
              </details>
            </fieldset>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t px-5 py-3">
            {error && (
              <p role="alert" className="me-auto text-destructive">
                {error}
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={close}
            >
              {t("close")}
            </Button>
            <Button
              type="submit"
              className="app-working"
              disabled={busy}
              aria-busy={busy}
            >
              {t(busy ? "loading" : "save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
