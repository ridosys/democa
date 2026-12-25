"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { Select } from "@base-ui/react/select";
import Form from "next/form";
import Link from "next/link";
import Image from "next/image";
import {
  Check,
  ChevronDown,
  RotateCcw,
  Layers,
  Tags,
  Boxes,
  ArrowDownUp,
  BadgePercent,
  PackageCheck,
  LayoutGrid,
  List,
  Search,
  SlidersHorizontal,
  X,
  Package,
} from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Item } from "./service";
import { translator } from "./labels";

export function Thumb({ p }: { p?: Item }) {
  return (
    <span className="thumb">
      {p?.images[0] ? (
        <Image src={p.images[0]} width={88} height={88} alt="" />
      ) : (
        <Package />
      )}
    </span>
  );
}
export function matches(p: Item, q: string) {
  const clean = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return clean([p.title, p.brand, p.category].join(" ")).includes(
    clean(q.trim()),
  );
}
type Props = { items: Item[]; l: Locale; preview?: (page: string) => void };
export function Finder({
  items,
  l,
  preview,
  money,
}: { money: (n: number) => string } & Props) {
  const t = translator(l),
    [q, set] = useState(""),
    [term, search] = useState(""),
    [recent, remember] = useState<string[]>([]);
  useEffect(() => {
    const timer = setTimeout(() => {
      search(q);
      try {
        const values = JSON.parse(localStorage.getItem("store-search") || "[]");
        if (!preview && Array.isArray(values))
          remember(values.filter((x) => typeof x === "string").slice(0, 5));
      } catch {}
    }, 140);
    return () => clearTimeout(timer);
  }, [q, preview]);
  const results = items.filter((p) => matches(p, term)).slice(0, 8);
  function save() {
    if (q.trim() && !preview)
      try {
        localStorage.setItem(
          "store-search",
          JSON.stringify(
            [q.trim(), ...recent.filter((x) => x !== q.trim())].slice(0, 5),
          ),
        );
      } catch {}
  }
  return (
    <Form
      prefetch={false}
      className="stack finder"
      action="/products"
      onSubmit={(e) => {
        save();
        if (preview) {
          e.preventDefault();
          preview("/products");
        }
      }}
      onKeyDown={(e) => {
        if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
        const nodes = Array.from(
          e.currentTarget.querySelectorAll<HTMLElement>("input,a,button"),
        );
        e.preventDefault();
        nodes[
          (nodes.indexOf(e.target as HTMLElement) +
            (e.key === "ArrowDown" ? 1 : -1) +
            nodes.length) %
            nodes.length
        ]?.focus();
      }}
    >
      <div className="row">
        <Search />
        <input
          autoFocus
          name="q"
          type="search"
          maxLength={120}
          aria-label={t("search")}
          placeholder={t("search")}
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      {!q && recent.length > 0 && (
        <div className="row">
          {t("searchHistory")}
          {recent.map((x) => (
            <button key={x} onClick={() => set(x)} type="button">
              {x}
            </button>
          ))}
        </div>
      )}
      <div className="row">
        {Array.from(
          new Map(
            (results.length ? results : items).map((p) => [
              p.categorySlug,
              p.category,
            ]),
          ),
        )
          .slice(0, 6)
          .map(([id, name]) => (
            <Link key={id} href={"/categories/" + id}>
              {name}
            </Link>
          ))}
      </div>
      {q !== term ? (
        <div className="pending-search" />
      ) : results.length ? (
        results.map((p) => (
          <Link
            className="row"
            key={p.id}
            href={"/products/" + p.slug}
            onClick={save}
          >
            <Thumb p={p} />
            <span>{p.title}</span>
            <b>{money(p.price)}</b>
          </Link>
        ))
      ) : (
        <p role="status">{t("empty")}</p>
      )}
      <button className="action">{t("search")}</button>
    </Form>
  );
}

function CatalogSelect({
  label,
  value,
  options,
  change,
  icon: Icon,
  compact = false,
}: {
  label: string;
  value: string;
  options: Map<string, string>;
  change: (value: string) => void;
  icon: typeof Tags;
  compact?: boolean;
}) {
  // Keep the popup inside the native drawer and the store's theme boundary.
  const host = useRef<HTMLDivElement>(null);
  return (
    <div
      className={compact ? "facet-select facet-sort" : "facet-select"}
      ref={host}
    >
      {!compact && <span className="facet-caption">{label}</span>}
      <Select.Root
        modal={false}
        value={value}
        onValueChange={(v) => change(v ?? "")}
      >
        <Select.Trigger
          className="facet-picker"
          aria-label={label}
          data-active={!!value}
        >
          <Icon size={17} aria-hidden />
          <span>{options.get(value) || options.get("")}</span>
          <Select.Icon>
            <ChevronDown size={16} />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal container={host}>
          <Select.Positioner
            className="facet-position"
            alignItemWithTrigger={false}
            sideOffset={6}
            align="start"
          >
            <Select.Popup className="facet-options">
              <Select.List>
                {Array.from(options, ([id, name]) => (
                  <Select.Item className="facet-option" key={id} value={id}>
                    <Select.ItemText>{name}</Select.ItemText>
                    <Select.ItemIndicator>
                      <Check size={16} />
                    </Select.ItemIndicator>
                  </Select.Item>
                ))}
              </Select.List>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}

export function Catalog({
  items,
  l,
  preview,
  path,
  slug,
  grid,
  query,
}: Props & {
  path: string;
  slug: string;
  grid: (list: Item[]) => ReactNode;
  query: string;
}) {
  const t = translator(l),
    [params, write] = useState(
      () => new URLSearchParams(query ? { q: query } : {}),
    ),
    sheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (preview) return;
    const read = () => write(new URLSearchParams(location.search));
    const timer = setTimeout(read, 0);
    window.addEventListener("popstate", read);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", read);
    };
  }, [preview]);
  const get = (k: string) => params.get(k) || "";
  function commit(next: URLSearchParams) {
    write(next);
    if (!preview)
      history.replaceState(
        null,
        "",
        location.pathname + (next.size ? "?" + next : ""),
      );
  }
  function set(k: string, v: string) {
    const next = new URLSearchParams(params);
    next.delete("limit");
    if (v) next.set(k, v);
    else next.delete(k);
    commit(next);
  }
  const base = items.filter(
    (p) =>
      !slug ||
      (path === "categories"
        ? p.categorySlug === slug || p.parentSlug === slug
        : p.brandSlug === slug),
  );
  const banner =
    path === "categories" && slug
      ? base.find((x) => x.categorySlug === slug)?.categoryImage
      : null;
  const groups = Array.from(
    new Set(base.flatMap((p) => p.groups.map((g) => g.name))),
  );
  const filtered = base.filter(
    (p) =>
      matches(p, get("q")) &&
      (!get("availability") || p.available) &&
      (!get("sale") || p.compare > p.price) &&
      (!get("category") || p.categorySlug === get("category")) &&
      (!get("brand") || p.brandSlug === get("brand")) &&
      (!get("minPrice") || p.price >= +get("minPrice")) &&
      (!get("maxPrice") || p.price <= +get("maxPrice")) &&
      groups.every(
        (name) =>
          !get("v." + name) ||
          p.groups.some(
            (g) =>
              g.name === name &&
              g.options.some((o) => o.name === get("v." + name)),
          ),
      ),
  );
  if (get("sort"))
    filtered.sort(
      (a, b) => (a.price - b.price) * (get("sort") === "ascending" ? 1 : -1),
    );
  const limit = Math.max(24, Number(get("limit")) || 24);
  function select(key: string, label: string, values: Map<string, string>) {
    if (!values.size) return null;
    const options = new Map([
      [
        "",
        t(
          key === "category"
            ? "allCategories"
            : key === "brand"
              ? "allBrands"
              : "all",
        ),
      ],
    ]);
    values.forEach((name, id) => {
      if (id) options.set(id, name);
    });
    return (
      <CatalogSelect
        key={key}
        label={label}
        value={get(key)}
        options={options}
        icon={key === "category" ? Layers : key === "brand" ? Tags : Boxes}
        change={(v) => set(key, v)}
      />
    );
  }
  const cats = new Map(base.map((p) => [p.categorySlug, p.category])),
    brands = new Map(
      base.flatMap((p) =>
        p.brand && p.brandSlug ? [[p.brandSlug, p.brand] as const] : [],
      ),
    );
  const active = [
    "q",
    "category",
    "brand",
    "minPrice",
    "maxPrice",
    "availability",
    "sale",
    ...groups.map((name) => "v." + name),
  ].filter((key) => !!get(key));
  function reset() {
    const next = new URLSearchParams(params);
    for (const k of [...active, "limit"]) next.delete(k);
    commit(next);
  }
  const controls = (
    <div className="stack facets">
      <div className="facet-top">
        <SlidersHorizontal size={19} />
        <strong>{t("filters")}</strong>
        {active.length > 0 && <span>{active.length}</span>}
        <button type="button" onClick={reset} disabled={!active.length}>
          <RotateCcw size={14} />
          {t("clear")}
        </button>
      </div>
      <div className="facet-search">
        <Search size={17} aria-hidden />
        <input
          type="search"
          aria-label={t("search")}
          placeholder={t("search")}
          value={get("q")}
          onChange={(e) => set("q", e.target.value)}
        />
      </div>
      {select("category", t("category"), cats)}
      {select("brand", t("brand"), brands)}
      {groups.map((name) =>
        select(
          "v." + name,
          name,
          new Map(
            base.flatMap((p) =>
              p.groups
                .filter((g) => g.name === name)
                .flatMap((g) =>
                  g.options.map((o) => [o.name, o.name] as const),
                ),
            ),
          ),
        ),
      )}
      <fieldset className="facet-range">
        <legend>
          {t("price")} <small>MAD</small>
        </legend>
        {["minPrice", "maxPrice"].map((k) => (
          <label key={k}>
            {t(k)}
            <input
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              placeholder={k === "minPrice" ? "0" : "—"}
              value={get(k)}
              onChange={(e) => set(k, e.target.value)}
            />
          </label>
        ))}
      </fieldset>
      <div className="facet-switches">
        {(["availability", "sale"] as const).map((k) => {
          const Icon = k === "sale" ? BadgePercent : PackageCheck;
          return (
            <label key={k}>
              <Icon size={18} aria-hidden />
              {t(k)}
              <input
                type="checkbox"
                role="switch"
                checked={!!get(k)}
                onChange={(e) => set(k, e.target.checked ? "1" : "")}
              />
            </label>
          );
        })}
      </div>
    </div>
  );
  return (
    <div className="stack">
      {banner && (
        <Image
          className="category-banner"
          width={1280}
          height={280}
          sizes="100vw"
          alt=""
          src={banner}
        />
      )}
      <div className="section-heading catalog-tools">
        <h1>
          {slug ? (path === "categories" ? cats : brands).get(slug) : t(path)}{" "}
          <small>({filtered.length})</small>
        </h1>
        <div className="row">
          <button
            className="mobileOnly facet-trigger"
            onClick={() => sheet.current?.showModal()}
          >
            <SlidersHorizontal size={18} /> {t("filters")}
          </button>
          <button
            aria-label={t("grid")}
            aria-pressed={get("view") !== "list"}
            onClick={() => set("view", "")}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            aria-label={t("listView")}
            aria-pressed={get("view") === "list"}
            onClick={() => set("view", "list")}
          >
            <List size={18} />
          </button>
          <CatalogSelect
            compact
            icon={ArrowDownUp}
            label={t("sortProducts")}
            value={get("sort")}
            options={
              new Map(
                ["", "ascending", "descending"].map((k) => [k, t(k || "new")]),
              )
            }
            change={(v) => set("sort", v)}
          />
        </div>
      </div>
      <div className="row chips">
        {active
          .map((k) => [k, get(k)])
          .map(([k, v]) => (
            <button key={k} onClick={() => set(k, "")}>
              {k.startsWith("v.") ? k.slice(2) : t(k)}{" "}
              {k === "category"
                ? cats.get(v)
                : k === "brand"
                  ? brands.get(v)
                  : ["sale", "availability"].includes(k)
                    ? ""
                    : v}
              <X size={14} />
            </button>
          ))}
      </div>
      <div className="catalog" data-view={get("view")}>
        <aside className="noMobile">{controls}</aside>
        <div className="stack">
          {grid(filtered.slice(0, limit))}
          {!filtered.length && <button onClick={reset}>{t("clear")}</button>}
          {filtered.length > limit && (
            <button
              className="action secondary"
              onClick={() => set("limit", String(limit + 24))}
            >
              {t("next")}
            </button>
          )}
        </div>
      </div>
      <dialog
        ref={sheet}
        className="drawer filter-drawer"
        aria-label={t("filters")}
      >
        <button aria-label={t("close")} onClick={() => sheet.current?.close()}>
          <X />
        </button>
        {controls}
        <button className="action" onClick={() => sheet.current?.close()}>
          {t("products")} ({filtered.length})
        </button>
      </dialog>
    </div>
  );
}
