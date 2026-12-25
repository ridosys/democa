"use client";
import Image from "next/image";
import { useState, useRef, useEffect, type CSSProperties } from "react";
import { Check, Maximize, Menu, ShoppingBag, Search, X } from "lucide-react";
import {
  applyTemplate,
  keys,
  local,
  templates,
  type Config,
  type TemplateId,
} from "./config";
import { translator } from "./labels";
import { tokens } from "./presentation";
import { Hero } from "./hero";
import { Shop } from "./shop";
import type { Item } from "./service";
import type { Locale } from "@/i18n/config";
type Data = { c: Config; l: Locale; items: Item[]; best: string[] };
function Frame({
  width,
  children,
  limit,
}: {
  width: number;
  children: React.ReactNode;
  limit?: number;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [scale, set] = useState(0.35);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([e]) =>
      set(Math.min(1, e.contentRect.width / width)),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div
      ref={ref}
      style={{
        overflow: "hidden",
        maxHeight: limit ? limit * scale : undefined,
      }}
    >
      <div style={{ width, zoom: scale, marginInline: "auto" }}>{children}</div>
    </div>
  );
}
function Snapshot({
  c,
  l,
  items,
  mobile,
}: {
  c: Config;
  l: Locale;
  items: Item[];
  mobile: boolean;
}) {
  const s = c.sections.find((x) => x.kind === "hero" || x.kind === "carousel"),
    t = translator(l),
    colors = tokens(c.colors);
  const style = {
    ...Object.fromEntries(keys(colors).map((k) => ["--" + k, colors[k]])),
    "--font": l === "ar" ? c.style.arabicFont : c.style.latinFont,
    "--body": "sans-serif",
    "--weight": 400,
    "--headingWeight": c.sizes.headingWeight,
    "--size": "16px",
    "--lh": 1.5,
    "--gap": "14px",
    "--heading": c.sizes.heading + "px",
    "--radius": c.sizes.radius + "px",
    "--buttonRadius": c.sizes.buttonRadius + "px",
    "--buttonSize": "15px",
    "--borderWidth": "1px",
  } as CSSProperties;
  return (
    <div aria-hidden inert>
      <Frame width={mobile ? 390 : 1100} limit={mobile ? 745 : 870}>
        <div
          className="storefront"
          data-theme={c.template}
          dir={l === "ar" ? "rtl" : "ltr"}
          lang={l}
          style={style}
        >
          <div className="bar" style={{ paddingInline: 20 }}>
            <Menu />
            <strong>{local(c.name, l) || t("store")}</strong>
            {!mobile && (
              <span>
                {t("products")}　 {t("categories")}
              </span>
            )}
            <Search />
            <ShoppingBag />
          </div>
          {s && <Hero s={s} c={c} l={l} items={items} preview />}
          <div style={{ padding: "20px 3%" }}>
            <h3>{t("products")}</h3>
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(" + (mobile ? 2 : c.sizes.desktop) + ",1fr)",
                gap: 16,
              }}
            >
              {items.slice(0, mobile ? 2 : c.sizes.desktop).map((p) => (
                <div key={p.id}>
                  {p.images[0] && (
                    <Image
                      width={240}
                      height={150}
                      sizes="180px"
                      src={p.images[0]}
                      loading="lazy"
                      alt=""
                      style={{
                        background: colors.surface,
                        width: "100%",
                        height: 150,
                        objectFit: "contain",
                      }}
                    />
                  )}
                  {p.title}
                </div>
              ))}
            </div>
          </div>
        </div>
      </Frame>
    </div>
  );
}
export function TemplateGallery({
  c,
  l,
  items,
  best,
  apply,
  busy,
}: {
  apply: (next: Config, backup: boolean) => Promise<boolean>;
  busy: boolean;
} & Data) {
  const t = translator(l),
    dialog = useRef<HTMLDialogElement>(null);
  const [open, show] = useState(false),
    [selected, pick] = useState<TemplateId | null>(null),
    [mobile, phone] = useState(false),
    [complete, replace] = useState(false),
    [page, go] = useState("/"),
    [compare, mark] = useState<TemplateId[]>([]);
  const [expanded, expand] = useState(false);
  const active = selected || c.template;
  function preview(id: TemplateId | null) {
    pick(id);
    go("/");
    dialog.current?.scrollTo(0, 0);
  }
  return (
    <div className="space-y-2">
      <button
        type="button"
        className="w-full rounded-lg border p-3 text-start font-semibold"
        onClick={() => {
          show(true);
          preview(null);
          dialog.current?.showModal();
        }}
      >
        {t("browseTemplates")} · {t(templates[c.template].label)}
      </button>
      <dialog
        ref={dialog}
        aria-label={t("browseTemplates")}
        style={
          expanded
            ? {
                width: "100vw",
                height: "100dvh",
                maxWidth: "100vw",
                maxHeight: "100dvh",
                borderRadius: 0,
              }
            : undefined
        }
        className="template-window m-auto h-[94dvh] max-h-screen w-[96vw] max-w-screen overflow-auto rounded-xl bg-background text-foreground backdrop:bg-black/60"
        onClose={() => show(false)}
      >
        {open && (
          <>
            <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b bg-background p-4">
              <button onClick={() => preview(null)} className="font-semibold">
                {t("browseTemplates")}
              </button>
              <button
                className="rounded-md border px-3 py-2"
                onClick={() => phone(!mobile)}
              >
                {t(mobile ? "desktop" : "mobile")}
              </button>
              {selected ? (
                <>
                  <strong>{t(templates[active].label)}</strong>
                  <select
                    aria-label={t("template")}
                    className="rounded border bg-background p-2"
                    value={complete ? "full" : "keep"}
                    onChange={(e) => replace(e.target.value === "full")}
                  >
                    <option value="keep">{t("keepContent")}</option>
                    <option value="full">{t("fullDesign")}</option>
                  </select>
                  <button
                    className="rounded bg-primary p-2 text-primary-foreground"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        await apply(
                          applyTemplate(c, active, complete),
                          complete,
                        )
                      )
                        dialog.current?.close();
                    }}
                  >
                    {t("applyTemplate")}
                  </button>
                </>
              ) : (
                <button
                  disabled={compare.length < 2}
                  className="rounded border p-2 disabled:opacity-40"
                  onClick={() => mark([])}
                >
                  {t(compare.length === 2 ? "showAll" : "compareTwo")}
                </button>
              )}
              <button
                className="ms-auto"
                aria-label={t("fullscreen")}
                aria-pressed={expanded}
                onClick={() => expand(!expanded)}
              >
                <Maximize size={18} />
              </button>
              <button
                aria-label={t("close")}
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
            {selected ? (
              <>
                <p className="p-3 text-sm">
                  {t(complete ? "backupHint" : "keepHint")}
                </p>
                <Frame width={mobile ? 390 : expanded ? 1440 : 1280}>
                  <Shop
                    c={applyTemplate(c, active, complete)}
                    l={l}
                    page={page}
                    preview={go}
                    items={items}
                    best={best}
                  />
                </Frame>
              </>
            ) : (
              <div className="template-list grid gap-5 p-5 md:grid-cols-2">
                {keys(templates)
                  .filter((id) => compare.length !== 2 || compare.includes(id))
                  .map((id) => (
                    <article
                      className="overflow-hidden rounded-xl border bg-card"
                      key={id}
                    >
                      <Snapshot
                        c={applyTemplate(c, id, true)}
                        items={items}
                        l={l}
                        mobile={mobile}
                      />
                      <div className="grid gap-2 p-4">
                        <strong className="flex gap-2 text-lg">
                          {t(templates[id].label)}{" "}
                          {c.template === id && (
                            <Check aria-label={t("active")} />
                          )}
                        </strong>
                        <p>{t(id + "Pitch")}</p>
                        <small>{t(id + "For")}</small>
                        <div className="flex flex-wrap items-center gap-3">
                          <label>
                            <input
                              type="checkbox"
                              checked={compare.includes(id)}
                              onChange={() =>
                                mark(
                                  compare.includes(id)
                                    ? compare.filter((x) => x !== id)
                                    : [...compare, id],
                                )
                              }
                            />{" "}
                            {t("compareTwo")}
                          </label>
                          <button
                            data-preview={id}
                            className="rounded border p-2"
                            onClick={() => {
                              replace(true);
                              preview(id);
                            }}
                          >
                            {t("preview")}
                          </button>
                          <button
                            className="rounded bg-primary p-2 text-primary-foreground"
                            onClick={() => {
                              replace(id === "grocery");
                              preview(id);
                            }}
                          >
                            {t("applyTemplate")}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
              </div>
            )}
          </>
        )}
      </dialog>
    </div>
  );
}
