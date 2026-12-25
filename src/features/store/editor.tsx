"use client";
import { useConfirmation } from "@/components/shared/confirmation";
import { useEffect, useState, useRef } from "react";
import { useActivity, useTransition } from "@/hooks/use-activity";
import {
  Monitor,
  Tablet,
  Smartphone,
  Maximize,
  RotateCcw,
  Undo2,
  Redo2,
  Save,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useUnsavedChanges } from "@/components/shared/unsaved-changes";
import { useLocale } from "@/i18n/locale-provider";
import {
  applyBrandPreset,
  contactPreview,
  isBuiltInPage,
  config,
  initial,
  theme,
  type Config,
  type Tab,
} from "./config";
import { HeaderLinks } from "./header-links";
import { BuiltInPages } from "./built-in-pages";
import { pageAvailable, pagePaths, storefrontPages } from "./page-settings";
import { BrandPresets } from "./brand-presets";
import { CheckoutFieldSettings } from "./checkout-field-settings";
import { Fields } from "./fields";
import { translator } from "./labels";
import { saveDesign } from "./admin-actions";
import { TemplateGallery } from "./template-gallery";
import { Shop } from "./shop";
import type { Item } from "./service";

const groups: Partial<Record<Tab, (keyof Config | "identity")[]>> = {
  appearance: [
    "logo",
    "colors",
    "navigation",
    "identity",
    "style",
    "sizes",
    "flags",
    "announcements",
  ],
  homepage: ["sections"],
  navigation: [
    "navigation",
    "footerLayout",
    "groceryFooter",
    "footer",
    "social",
    "footerLogo",
    "mapUrl",
    "aboutImage",
    "phone",
    "whatsapp",
    "email",
    "hours",
    "address",
    "copyright",
  ],
  shipping: [
    "delivery",
    "pickup",
    "fee",
    "free",
    "minimum",
    "estimate",
    "zones",
    "carriers",
  ],
  payments: ["methods", "hiddenFields"],
  pages: ["pages"],
  seo: ["seoTitle", "seoDescription", "share", "favicon"],
  settings: ["tier", "maintenance", "message"],
};
const identity = [
  "name",
  "short",
  "description",
  "slogan",
  "alternative",
  "mobileLogo",
] as const;
function luminance(hex: string) {
  return [1, 3, 5].reduce((s, i, j) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return (
      s +
      [0.2126, 0.7152, 0.0722][j] *
        (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    );
  }, 0.05);
}
export function Editor({
  draft,
  revision,
  history,
  tab,
  products,
  best,
  publish,
  priceAccess,
  published,
}: {
  draft: Config;
  revision: number;
  history: { date: string; config: Config }[];
  tab: Tab;
  products: Item[];
  best: string[];
  publish: boolean;
  priceAccess: boolean;
  published: boolean;
}) {
  const ask = useConfirmation();
  const { locale } = useLocale(),
    t = translator(locale);
  const [lang, language] = useState(locale),
    [page, go] = useState("/"),
    [size, resize] = useState(0),
    [query, search] = useState("");
  const [stack, push] = useState([draft]),
    [index, move] = useState(0),
    [base, saved] = useState(draft),
    [version, bump] = useState(revision);
  const [revisions, remember] = useState(history);
  const [applying, pending] = useState(false);
  useActivity(applying);
  const [saving, setSaving] = useState("");
  const [busy, run] = useTransition(),
    panel = useRef<HTMLDivElement>(null);
  const previewBox = useRef<HTMLDivElement>(null);
  const [width, measure] = useState(0);
  useEffect(() => {
    const box = previewBox.current;
    if (!box) return;
    const observer = new ResizeObserver((entries) =>
      measure(entries[0].contentRect.width),
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  const frame = [1120, 768, 375][size];
  const scale = width ? Math.min(1, width / frame) : 1;
  const c = stack[index],
    dirty = JSON.stringify(c) !== JSON.stringify(base);
  useUnsavedChanges(dirty);
  function update(next: Partial<Config>) {
    const list = [...stack.slice(0, index + 1), { ...c, ...next }].slice(-60);
    push(list);
    move(list.length - 1);
  }
  async function save(mode: "draft" | "publish" | "unpublish") {
    const parsed = config.safeParse(c);
    if (!parsed.success)
      return toast.error(
        t("invalid") + " · " + parsed.error.issues[0].path.join("."),
      );
    if (
      mode !== "draft" &&
      !(await ask({ title: t(mode), description: t("confirm") }))
    )
      return;
    setSaving(mode);
    run(async () => {
      try {
        const r = await saveDesign(c, version, mode);
        if (!r.version) return void toast.error(t(r.error || "invalid"));
        bump(r.version);
        if (mode !== "unpublish") saved(c);
        toast.success(t("saved"));
      } catch {
        toast.error(t("invalid"));
      }
    });
  }
  const defaults = { ...initial(), ...theme(c.template) };
  const valid = config.safeParse(c);
  const previewPage = pageAvailable(c, page) ? page : "/";
  const paths = pagePaths(c);
  return (
    <div className="@container space-y-4">
      <datalist id="store-links">
        {Array.from(
          new Set([
            "/",
            "/products",
            "/products?sale=1",
            "/brands",
            "/categories",
            "/account",
            ...paths,
            "/track-order",
            "/wishlist",
            "/cart",
            ...products.flatMap((p) => [
              "/products/" + p.slug,
              "/categories/" + p.categorySlug,
              ...(p.brandSlug ? ["/brands/" + p.brandSlug] : []),
            ]),
            ...c.navigation.map((n) => n.href).filter(href => href && pageAvailable(c, href)),
          ]),
        ).map((h) => (
          <option value={h} key={h} />
        ))}
      </datalist>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3">
        <div className="max-w-lg">
          <h2 className="text-xl font-semibold">{t("customize")}</h2>
          <p className="text-xs text-muted-foreground">{t("intro")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            focusableWhenDisabled
            className="aria-disabled:opacity-50 aria-disabled:cursor-default"
            title={t("undo")}
            disabled={!index}
            onClick={() => move(index - 1)}
          >
            <Undo2 />
          </Button>
          <Button
            variant="ghost"
            focusableWhenDisabled
            className="aria-disabled:opacity-50 aria-disabled:cursor-default"
            title={t("redo")}
            size="icon-sm"
            disabled={index === stack.length - 1}
            onClick={() => move(index + 1)}
          >
            <Redo2 />
          </Button>
          <Button
            size="sm"
            variant="outline"
            focusableWhenDisabled
            className="aria-disabled:opacity-50 aria-disabled:cursor-default"
            disabled={!dirty || busy}
            onClick={() => update(base)}
          >
            {t("discard")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || applying}
            aria-busy={busy && saving === "draft"}
            onClick={() => save("draft")}
          >
            <Save />
            {busy && saving === "draft" ? t("loading") : t("draft")}
          </Button>
          {publish && (
            <Button
              size="sm"
              className="bg-primary text-primary-foreground"
              disabled={busy || applying}
              aria-busy={busy && saving === "publish"}
              onClick={() => save("publish")}
            >
              <Send />
              {busy && saving === "publish" ? t("loading") : t("publish")}
            </Button>
          )}
        </div>
      </div>
      <div className="grid items-start gap-3 @3xl:grid-cols-[minmax(280px,35%)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-4 rounded-xl border bg-card p-4 shadow-panel @3xl:max-h-[78dvh] @3xl:overflow-auto">
          <div className="flex gap-2">
            <input
              className="min-w-0 flex-1 rounded-md border p-2 text-xs"
              type="search"
              placeholder={t("search")}
              onChange={(e) => search(e.target.value.toLowerCase())}
            />
            <select
              aria-label={t("language")}
              value={lang}
              onChange={(e) => language(e.target.value as typeof lang)}
              className="rounded border bg-card text-xs"
            >
              {["ar", "fr", "en"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          {!products.length && (
            <p className="text-xs text-muted-foreground">{t("noProducts")}</p>
          )}
          {tab === "shipping" && (
            <p className="text-xs text-muted-foreground">{t("rates")}</p>
          )}
          {tab === "payments" && (
            <p className="text-xs text-muted-foreground">{t("paymentHint")}</p>
          )}
          {tab === "appearance" && (
            <>
              <strong className="text-sm">{t("template")}</strong>
              <TemplateGallery
                c={valid.success ? valid.data : base}
                items={products}
                l={lang}
                best={best}
                busy={busy || applying}
                apply={async (next, backup) => {
                  if (!valid.success) {
                    toast.error(t("invalid"));
                    return false;
                  }
                  if (backup) {
                    pending(true);
                    try {
                      const result = await saveDesign(
                        next,
                        version,
                        "draft",
                        c,
                      );
                      if (!result.version) {
                        toast.error(t(result.error || "invalid"));
                        return false;
                      }
                      remember([
                        { date: new Date().toLocaleString(locale), config: c },
                        ...revisions,
                      ]);
                      bump(result.version);
                      saved(next);
                      toast.success(t("saved"));
                    } catch {
                      toast.error(t("invalid"));
                      return false;
                    } finally {
                      pending(false);
                    }
                  }
                  update(next);
                  go("/");
                  return true;
                }}
              />
              <button
                className="flex gap-1 text-xs text-primary"
                onClick={async () => {
                  if (
                    await ask({
                      title: t("reset") + " · " + t("template"),
                      description: t("confirm"),
                    })
                  )
                    update({
                      ...theme(c.template),
                      sections: c.sections,
                      sizes: {
                        ...defaults.sizes,
                        reservationMinutes: c.sizes.reservationMinutes,
                      },
                    });
                }}
              >
                <RotateCcw size={14} />
                {t("reset")} · {t("template")}
              </button>
            </>
          )}
          {groups[tab]?.map((key, i) => {
            if (key === "groceryFooter" && c.template !== "grocery") return null;
            if (key === "tier" && !priceAccess) return null;
            if (key === "navigation") {
              return <HeaderLinks key={key} c={c} lang={lang} update={update} />;
            }
            if (key === "pages") {
              const builtIns = c.pages.filter(p => !p.custom && isBuiltInPage(p.slug));
              const custom = c.pages.filter(p => !builtIns.includes(p));
              const reserved = custom.some(p => isBuiltInPage(p.slug.trim()));
              return (
                <div key={key} className="space-y-4">
                  <BuiltInPages c={c} language={lang} query={query} update={update} preview={go} />
                  <h3 className="border-t pt-3 text-sm font-bold">{t("customPages")}</h3>
                  <Fields
                    data={{ pages: custom.map(({ slug, title, body, seo }) => ({ slug, title, body, seo })) }}
                    hideOuter
                    language={lang}
                    query={query}
                    change={({ pages }) => update({
                      pages: [
                        ...builtIns,
                        ...(pages as Config["pages"]).map(p => ({ ...p, custom: true as const })),
                      ],
                    })}
                  />
                  {reserved && <p role="alert" className="text-xs text-destructive">{t("reservedPage")}</p>}
                </div>
              );
            }
            if (key === "hiddenFields") {
              return <CheckoutFieldSettings key={key} config={c} query={query} change={update} />;
            }
            const fields = key === "identity" ? identity : [key];
            return (
              <details
                className="border-t pt-3"
                key={key}
                open={i < 2 || !!query || tab !== "appearance"}
              >
                <summary className="cursor-pointer text-sm font-bold">
                  {t(key)}
                </summary>
                {key === "colors" && (
                  <div className="my-3 flex flex-wrap gap-2">
                    <BrandPresets
                      colors={c.colors}
                      locale={locale}
                      onSelect={(key) => update(applyBrandPreset(c, key))}
                    />
                    {(
                      [
                        ["text", "background"],
                        ["buttonText", "button"],
                        ["nav", "header"],
                        ["footerText", "footer"],
                        ["productTitle", "cardColor"],
                        ["price", "cardColor"],
                        ["announcementText", "announcement"],
                      ] as const
                    ).map(([a, b]) => {
                      const ratio =
                        luminance(c.colors[a]) / luminance(c.colors[b]);
                      return Math.max(ratio, 1 / ratio) < 4.5 ? (
                        <span key={a} className="text-xs text-orange-700">
                          {t("contrast")} · {t(a)}
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
                <div className="mt-2">
                  <Fields
                    data={Object.fromEntries(fields.map((k) => [k, c[k]]))}
                    defaults={defaults}
                    hideOuter={fields.length === 1}
                    change={update}
                    query={query}
                    language={lang}
                    products={products}
                  />
                  {(key === "email" || key === "whatsapp") &&
                    !valid.success &&
                    valid.error.issues.some(issue => issue.path[0] === key) && (
                      <p className="mt-1 text-xs text-destructive" role="alert">
                        {t(key === "email" ? "emailFormat" : "whatsappFormat")}
                      </p>
                    )}
                </div>
              </details>
            );
          })}
          {tab === "settings" && (
            <Fields
              data={{ reservationMinutes: c.sizes.reservationMinutes }}
              change={(x) =>
                update({
                  sizes: {
                    ...c.sizes,
                    reservationMinutes: Number(x.reservationMinutes),
                  },
                })
              }
            />
          )}
          {revisions.length > 0 && (
            <select
              className="w-full rounded border bg-card p-2 text-xs"
              aria-label={t("revision")}
              value=""
              onChange={(e) => update(revisions[+e.target.value].config)}
            >
              <option value="" disabled>
                {t("revision")}
              </option>
              {revisions.map((h, i) => (
                <option key={i} value={i}>
                  {h.date}
                </option>
              ))}
            </select>
          )}
          {publish && published && (
            <Button
              variant="outline"
              disabled={busy || applying}
              aria-busy={busy && saving === "unpublish"}
              onClick={() => save("unpublish")}
            >
              {busy && saving === "unpublish" ? t("loading") : t("unpublish")}
            </Button>
          )}
          {!valid.success && (
            <p role="alert">
              {t("invalid")} · {valid.error.issues[0].path.join(".")}
            </p>
          )}
        </div>
        <div
          ref={panel}
          className="min-w-0 overflow-auto rounded-xl border bg-card p-2 shadow-sm fullscreen:h-screen"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 p-1 text-sm">
            <strong>{t("preview")}</strong>
            <select
              className="max-w-36 rounded border bg-card p-1"
              aria-label={t("preview")}
              value={previewPage}
              onChange={(e) => go(e.target.value)}
            >
              {[
                "/",
                "/products",
            "/products?sale=1",
            "/brands",
                "/cart",
                "/checkout",
                ...paths,
                ...products.slice(0, 12).map((p) => "/products/" + p.slug),
                  ].map((p, i) => (
                <option key={i} value={p}>
                  {p === "/" ? t("homepage") : p}
                </option>
              ))}
            </select>
            <div className="flex">
              {[Monitor, Tablet, Smartphone, Maximize].map((Icon, i) => (
                <Button
                  key={i}
                  size="icon-xs"
                  title={t(["desktop", "tablet", "mobile", "fullscreen"][i])}
                  variant={size === i ? "secondary" : "ghost"}
                  onClick={() =>
                    i === 3
                      ? document.fullscreenElement
                        ? document.exitFullscreen()
                        : panel.current?.requestFullscreen()
                      : resize(i)
                  }
                >
                  <Icon />
                </Button>
              ))}
            </div>
          </div>
          <div
            ref={previewBox}
            className="max-h-[70dvh] overflow-auto rounded-lg border"
          >
            <div className="mx-auto" style={{ width: frame, zoom: scale }}>
              <Shop
                c={storefrontPages(valid.success ? valid.data : contactPreview(c, base))}
                l={lang}
                items={products}
                best={best}
                page={previewPage}
                preview={go}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
