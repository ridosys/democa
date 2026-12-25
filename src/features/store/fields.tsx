"use client";
import { useActivity } from "@/hooks/use-activity";
import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  GripVertical,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/i18n/locale-provider";
import { translator } from "./labels";
import {
  bannerKinds,
  blank,
  block,
  choices,
  footerAlignments,
  benefitIcons,
  layouts,
  arrangements,
  keys,
  ranges,
  slide,
  types,
} from "./config";
import { uploadImage } from "./admin-actions";

export type Tree = Record<string, unknown>;
const isRecord = (v: unknown): v is Tree =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const media = [
  "logo",
  "alternative",
  "mobileLogo",
  "favicon",
  "share",
  "footerLogo",
  "aboutImage",
  "desktop",
  "mobile",
  "gallery",
];
const newRow: Record<string, () => unknown> = {
  sections: () => block("hero"),
  slides: slide,
  pages: () => ({ slug: "", title: blank(), body: blank(), seo: blank() }),
  zones: () => ({ city: "", region: "", fee: 0, restricted: false }),
  announcements: () => ({ label: blank(), href: "", starts: "", ends: "" }),
  gallery: () => "",
};
const newLink = () => ({ label: blank(), href: "", column: "", parent: "" });
const options: Record<string, readonly string[]> = {
  ...choices,
  footerAlignment: footerAlignments,
  benefitIcon: benefitIcons,
  layout: layouts,
  arrangement: arrangements,
  vertical: ["start", "center", "end"],
  effect: ["fade", "slide", "none"],
  kind: types.filter((kind) => kind !== "newsletter"),
  align: ["start", "center", "end"],
  position: ["left", "center", "right", "top", "bottom"],
  fit: ["cover", "contain"],
  tier: ["price1", "price2", "price3", "custom"],
};
const limits: Record<string, number[]> = {
  ...ranges,
  footerGap: [-1, -1, 160],
  footerPadding: [-1, -1, 120],
  bannerGap: [-1, -1, 160],
  sideCardGap: [-1, -1, 160],
  mobileHeight: [380, 180, 800],
  copyWidth: [90, 25, 100],
  imageWidth: [50, 30, 70],
  zoomFactor: [100, 100, 200],
  inset: [44, 0, 120],
  heroRadius: [-1, -1, 64],
  headlineSize: [0, 0, 110],
  spacing: [0, 0, 120],
  opacity: [0, 0, 100],
  height: [0, 120, 900],
  focal: [0, 0, 100],
  duration: [0, 2, 60],
  transition: [0, 0, 3000],
};
function Asset({ value, set }: { value: string; set: (v: string) => void }) {
  const { locale } = useLocale(),
    t = translator(locale);
  const [busy, start] = useState(false);
  useActivity(busy);
  return (
    <div className="flex items-center gap-2">
      {value && (
        <>
          <span
            className="h-12 w-16 rounded border bg-contain bg-center bg-no-repeat"
            style={{ backgroundImage: "url(" + JSON.stringify(value) + ")" }}
          />
          <button
            type="button"
            aria-label={t("remove")}
            onClick={() => set("")}
          >
            <Trash2 size={15} />
          </button>
        </>
      )}
      <label className="relative flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-xs focus-within:ring">
        <Upload size={14} />
        {busy ? t("loading") : "PNG, JPG, WebP · 2MB"}
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/png,image/webp"
          className="absolute inset-0 w-full opacity-0"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = "";
            const form = new FormData();
            form.set("image", file);
            start(true);
            try {
              const url = await uploadImage(form);
              if (!url) throw Error();
              set(url);
            } catch {
              toast.error(t("invalid"));
            } finally {
              start(false);
            }
          }}
        />
      </label>
    </div>
  );
}
export function Fields({
  data,
  change,
  defaults = {},
  query = "",
  group = "",
  kind,
  language,
  products = [],
  hideOuter = false,
}: {
  hideOuter?: boolean;
  data: Tree;
  change: (data: Tree) => void;
  defaults?: Tree;
  query?: string;
  group?: string;
  kind?: string;
  language?: "ar" | "en" | "fr";
  products?: {
    id: string;
    title: string;
    category?: string;
    categorySlug?: string;
  }[];
}) {
  const { locale } = useLocale(),
    t = translator(locale),
    lang = language || locale;
  const drag = (a: unknown[], i: number, j: number) => {
    const b = a.slice();
    b.splice(j, 0, ...b.splice(i, 1));
    return b;
  };
  function field(
    k: string,
    v: unknown,
    set: (v: unknown) => void,
    base: unknown,
  ) {
    const title = t(k);
    if (isRecord(v)) {
      if ("ar" in v && "fr" in v && "en" in v)
        return (
          <textarea
            aria-label={title}
            className="w-full rounded-md border p-2 text-sm"
            rows={
              ["body", "description", "instructions", "specs"].includes(k)
                ? 4
                : 1
            }
            dir="auto"
            value={String(v[lang])}
            onChange={(e) => set({ ...v, [lang]: e.target.value })}
          />
        );
      return (
        <Fields
          data={v}
          defaults={isRecord(base) ? base : {}}
          change={set}
          group={k}
          kind={String(data.kind ?? kind ?? "")}
          query={query}
          language={lang}
          products={products}
        />
      );
    }
    if (Array.isArray(v)) {
      const ordering = k === "footerOrder";
      if (k === "items" || k === "related") {
        return (
          <div className="max-h-48 overflow-y-auto">
            {products.map((p) => (
              <label key={p.id} className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  checked={v.includes(p.id)}
                  onChange={(e) =>
                    set(
                      e.target.checked
                        ? [...v, p.id]
                        : v.filter((id) => id !== p.id),
                    )
                  }
                />
                {p.title}
              </label>
            ))}
          </div>
        );
      }
      return (
        <div className="space-y-2">
          {v.map((row, i) => (
            <div
              key={ordering ? row : i}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const from = e.dataTransfer.getData("application/x-store-" + k);
                if (from !== "" && v[+from]) set(drag(v, +from, i));
              }}
              className="rounded-lg border p-2"
            >
              <div className="mb-2 flex items-center gap-2">
                <span
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData(
                      "application/x-store-" + k,
                      String(i),
                    )
                  }
                  className="cursor-grab"
                >
                  <GripVertical size={16} />
                </span>
                <strong className="flex-1">
                  {ordering ? t(row) : row?.kind ? t(row.kind) : i + 1}
                </strong>
                {(
                  [
                    [
                      "previous",
                      ChevronUp,
                      () => set(drag(v, i, i - 1)),
                      i === 0,
                    ],
                    [
                      "next",
                      ChevronDown,
                      () => set(drag(v, i, i + 1)),
                      i === v.length - 1,
                    ],
                    [
                      "duplicate",
                      Copy,
                      () =>
                        set([
                          ...v.slice(0, i),
                          structuredClone(row),
                          ...v.slice(i),
                        ]),
                      false,
                    ],
                    [
                      "remove",
                      Trash2,
                      () => set(v.filter((_, j) => i !== j)),
                      k === "slides" && v.length === 1,
                    ],
                  ] as const
                )
                  .slice(0, ordering ? 2 : 4)
                  .map(([key, Icon, run, disabled]) => (
                    <button
                      type="button"
                      key={key}
                      title={t(key)}
                      disabled={disabled}
                      className="p-1 disabled:opacity-30"
                      onClick={run}
                    >
                      <Icon size={14} />
                    </button>
                  ))}
              </div>
              {k === "sections" &&
                bannerKinds.some((kind) => kind === row.kind) &&
                Array.isArray(row.slides) &&
                row.slides.map((banner: Tree, n: number) => (
                  <div key={n} className="my-2 grid gap-2 rounded border p-2">
                    {(["desktop", "mobile"] as const).map((device) => (
                      <div key={device}>
                        <strong className="text-xs">
                          {t(device + "Banner")}{" "}
                          {row.slides.length > 1 ? n + 1 : ""}
                        </strong>
                        <Asset
                          value={String(banner[device] || "")}
                          set={(url) =>
                            set(
                              v.map((section, j) =>
                                j === i
                                  ? {
                                      ...section,
                                      slides: section.slides.map(
                                        (item: Tree, index: number) =>
                                          index === n
                                            ? { ...item, [device]: url }
                                            : item,
                                      ),
                                    }
                                  : section,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                  </div>
                ))}
              {ordering ? null : k === "gallery" ? (
                field(
                  k,
                  row,
                  (x) => set(v.map((r, j) => (i === j ? x : r))),
                  "",
                )
              ) : (
                <details>
                  <summary className="cursor-pointer text-primary">
                    {t("edit")}
                  </summary>
                  {field(
                    k,
                    row,
                    (x) => set(v.map((r, j) => (i === j ? x : r))),
                    (newRow[k] || newLink)(),
                  )}
                </details>
              )}
            </div>
          ))}
          <button
            type="button"
            className="rounded border px-3 py-2 font-semibold text-primary"
            hidden={
              ordering ||
              (k === "slides" &&
                ![
                  ...bannerKinds,
                  "faq",
                  "testimonials",
                  "benefits",
                  "text",
                ].includes(String(data.kind)))
            }
            onClick={() => set([...v, (newRow[k] || newLink)()])}
          >
            + {t("add")} · {title}
          </button>
        </div>
      );
    }
    if (typeof v === "boolean")
      return <Switch aria-label={title} checked={v} onCheckedChange={set} />;
    if (typeof v === "number") {
      const r = limits[k];
      return (
        <div className="flex items-center gap-2">
          {r && (
            <input
              aria-label={title}
              className="min-w-0 flex-1 accent-primary"
              type="range"
              min={r[1]}
              max={r[2]}
              value={v}
              onChange={(e) => set(+e.target.value)}
            />
          )}
          <Input
            aria-label={title}
            className="h-8 w-24"
            type="number"
            min={r?.[1] ?? 0}
            max={r?.[2]}
            step={r ? 1 : 0.01}
            value={v}
            onChange={(e) => set(+e.target.value)}
          />
        </div>
      );
    }
    const value = String(v ?? "");
    if (k === "categoryFilter") {
      const categories = new Map(
        products.map((p) => [p.categorySlug, p.category]),
      );
      return (
        <select
          aria-label={title}
          value={value}
          onChange={(e) => set(e.target.value)}
          className="w-full rounded border bg-card p-2"
        >
          <option value="">{t("groceryAll")}</option>
          {value && !categories.has(value) && (
            <option value={value}>{value}</option>
          )}
          {Array.from(
            categories,
            ([id, name]) =>
              id && (
                <option key={id} value={id}>
                  {name}
                </option>
              ),
          )}
        </select>
      );
    }
    if (
      group === "colors" ||
      [
        "ink",
        "bg",
        "overlay",
        "ctaBackground",
        "ctaInk",
        "descriptionInk",
      ].includes(k)
    )
      return (
        <div className="flex gap-2">
          <input
            aria-label={title}
            className="size-8 cursor-pointer"
            type="color"
            value={/^#[a-f0-9]{6}$/i.test(value) ? value : "#000000"}
            onChange={(e) => set(e.target.value)}
          />
          <Input
            dir="ltr"
            aria-label={title + " HEX"}
            className="h-8 w-24"
            pattern="#[A-Fa-f0-9]{6}"
            value={value}
            onChange={(e) => set(e.target.value)}
          />
        </div>
      );
    if (media.includes(k)) return <Asset value={value} set={set} />;
    if (options[k])
      return (
        <select
          aria-label={title}
          className="w-full rounded-md border bg-card p-2"
          value={value}
          onChange={(e) => set(e.target.value)}
        >
          {options[k].map((o) => (
            <option key={o} value={o}>
              {t(o)}
            </option>
          ))}
        </select>
      );
    if (k === "starts" || k === "ends")
      return (
        <Input
          aria-label={title + " UTC"}
          type="datetime-local"
          value={value.slice(0, 16)}
          onChange={(e) =>
            set(e.target.value ? e.target.value + ":00.000Z" : "")
          }
        />
      );
    return (
      <Input
        aria-label={title}
        dir="auto"
        list={
          ["href", "secondHref", "parent"].includes(k)
            ? "store-links"
            : k === "carrier"
              ? "store-carriers"
              : undefined
        }
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    );
  }
  return (
    <div className="store-fields space-y-3 text-[13px]">
      {keys(data).map((k) => {
        if (k === "benefitIcon" && kind !== "benefits") return null;
        if (group === "slides" && !bannerKinds.some((b) => b === kind)) {
          const relevant = ["title", "bg", "ink", "align"];
          if (["text", "faq", "benefits", "testimonials"].includes(kind || ""))
            relevant.push("description");
          if (kind === "benefits") relevant.push("benefitIcon", "enabled");
          if (kind === "video") relevant.push("href", "desktop");
          if (!relevant.includes(k)) return null;
        }
        if (group === "sections") {
          if (
            k === "categoryFilter" &&
            ![
              "collection",
              "featured",
              "best",
              "new",
              "sale",
              "viewed",
            ].includes(String(data.kind))
          )
            return null;
          if (
            k === "items" &&
            data.kind !== "collection" &&
            !bannerKinds.some((b) => b === data.kind)
          )
            return null;
          if (k === "arrangement" && bannerKinds.some((b) => b === data.kind))
            return null;
          if (
            [
              "effect",
              "arrows",
              "dots",
              "duration",
              "transition",
              "autoplay",
            ].includes(k) &&
            !bannerKinds.some((b) => b === data.kind)
          )
            return null;
        }
        const v = data[k],
          base = defaults[k],
          set = (x: unknown) => change({ ...data, [k]: x });
        if (
          query &&
          !t(k).toLowerCase().includes(query) &&
          (!isRecord(v) || "ar" in v) &&
          !Array.isArray(v)
        )
          return null;
        return (
          <div
            key={k}
            className={
              group === "colors" || typeof v === "boolean"
                ? "flex flex-wrap items-center justify-between gap-1"
                : "space-y-1"
            }
          >
            <div className="flex min-w-0 items-center gap-1 font-medium">
              {!hideOuter &&
                t(
                  group === "slides" && ["desktop", "mobile"].includes(k)
                    ? k + "Banner"
                    : k,
                )}
              {["ends", "starts"].includes(k) && " UTC"}
              {base !== undefined &&
                JSON.stringify(base) !== JSON.stringify(v) && (
                  <button
                    type="button"
                    title={t("reset") + " " + t(k)}
                    onClick={() => set(base)}
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
            </div>
            {field(k, v, set, base)}
            {k === "description" && kind === "text" && (
              <small>
                **{t("title")}** · *{t("text")}* · - {t("items")}
              </small>
            )}
            {["href", "secondHref", "parent"].includes(k) && (
              <small className="text-muted-foreground">{t("hint")}</small>
            )}
            {["maximum", "perBuyer", "free"].includes(k) && (
              <small className="text-muted-foreground">{t("zero")}</small>
            )}
            {k === "price" && !group && (
              <small className="text-muted-foreground">{t("priceHint")}</small>
            )}
          </div>
        );
      })}
    </div>
  );
}
