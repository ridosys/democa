"use client";
import {
  Fragment,
  useEffect,
  useState,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import Form from "next/form";
import { StoreHeader, useStoreBasket, useStoreNavigate } from "./store-navigation";
import {
  Globe,
  Heart,
  ShoppingBag,
  ShoppingCart,
  Minus,
  Plus,
  Package,
  Search,
  UserRound,
  X,
  CreditCard,
  Truck,
  MessageCircle,
  Phone,
  Mail,
  MapPin,
  Clock,
  Eye,
  Menu,
  Home,
  Grid2X2,
  Maximize2,
} from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useLocale } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/config";
import { headerHref, headerKeys, pageAvailable } from "./page-settings";
import { templates, keys, local, isBuiltInPage, type Config } from "./config";
import { translator } from "./labels";
import type { Item } from "./service";
import { Announcement, SectionView } from "./sections";
import type { Shopper } from "./shopper";
import { Account } from "./account";
import { Checkout, Tracking } from "./checkout";
import { tokens, ink } from "./presentation";
import { CategoryArt } from "./sections";
import { Catalog, Finder, Thumb, matches } from "./discovery";
import { ContactForm, GroceryContact } from "./grocery-contact";
import { FooterBanner, FooterSocial } from "./grocery-footer";
import "./shop.css";
export const cartSchema = z
  .array(
    z.object({
      id: z.string().max(120),
      quantity: z.number().int().min(1).max(999),
      options: z.array(z.string().max(120)).max(50),
    }),
  )
  .max(80);
export type Cart = z.infer<typeof cartSchema>;
export const money = (n: number) => "\u2066" + n.toFixed(2) + " MAD\u2069";
function cost(p: Item, ids: string[]) {
  return (
    Math.round(
      (p.price +
        p.groups
          .flatMap((g) => g.options)
          .filter((o) => ids.includes(o.id))
          .reduce((s, o) => s + o.extra, 0)) *
        100,
    ) / 100
  );
}
function Details({
  p,
  l,
  add,
  c,
}: {
  c: Config;
  p: Item;
  l: Locale;
  add: (p: Item, q: number, ids: string[], buy?: boolean) => void;
}) {
  const zoom = useRef<HTMLDialogElement>(null),
    start = useRef(0);
  const [photo, set] = useState(0),
    [ids, choose] = useState<string[]>([]),
    t = translator(l);
  return (
    <form
      className="pair panel product-detail"
      onSubmit={(e) => {
        e.preventDefault();
        add(
          p,
          Number(new FormData(e.currentTarget).get("quantity")),
          ids,
          (e.nativeEvent as SubmitEvent).submitter?.hasAttribute("data-buy"),
        );
      }}
    >
      <div className="stack">
        <div
          className="media gallery"
          onTouchStart={(e) => (start.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const d =
              (start.current - e.changedTouches[0].clientX) *
              (l === "ar" ? -1 : 1);
            if (Math.abs(d) > 45 && p.images.length)
              set((photo + Math.sign(d) + p.images.length) % p.images.length);
          }}
        >
          {p.images[photo] ? (
            <Image
              sizes="(max-width:640px) 92vw, 46vw"
              width={950}
              height={950}
              alt={p.title}
              src={p.images[photo]}
            />
          ) : (
            <Package />
          )}
          {p.images.length > 0 && (
            <button
              className="enlarge"
              aria-label={t("zoom")}
              type="button"
              onClick={() => zoom.current?.showModal()}
            >
              <Maximize2 size={18} /> {photo + 1}/{p.images.length}
            </button>
          )}
        </div>
        <dialog ref={zoom} className="viewer" aria-label={p.title}>
          <button
            type="button"
            aria-label={t("close")}
            onClick={() => zoom.current?.close()}
          >
            <X />
          </button>
          {p.images[photo] && (
            <Image
              alt={p.title}
              width={1800}
              height={1800}
              sizes="100vw"
              src={p.images[photo]}
            />
          )}
        </dialog>
        <div className="row">
          {p.images.map((src, i) => (
            <button
              type="button"
              key={i}
              aria-pressed={photo === i}
              onClick={() => set(i)}
            >
              <Image
                width={80}
                height={80}
                className="size-14 rounded object-cover"
                alt={p.title + " " + (i + 1)}
                src={src}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="stack">
        <a href={"/categories/" + p.categorySlug}>{p.category}</a>
        {c.template === "premium" && <div className="signature-rule" />}
        {p.brand && <small>{p.brand}</small>}
        <h1>{p.title}</h1>
        {p.packaging && <p>{p.packaging}</p>}
        {p.compare > p.price && c.flags.compare && (
          <del>{money(p.compare)}</del>
        )}
        {c.flags.availability && p.available && (
          <small>
            {t("availability")} {p.stock}
          </small>
        )}
        {p.description &&
          (c.template === "minimal" || c.template === "classic" ? (
            <details open={c.template === "classic"}>
              <summary>{t("description")}</summary>
              <div className="whitespace-pre-line">{p.description}</div>
            </details>
          ) : (
            <p className="whitespace-pre-line">{p.description}</p>
          ))}
        {p.specs && (
          <details>
            <summary>{t("specs")}</summary>
            <div>{p.specs}</div>
          </details>
        )}
        {c.delivery && local(c.estimate, l) && (
          <details>
            <summary>{t("shipping")}</summary>
            <div>{local(c.estimate, l)}</div>
          </details>
        )}
        {p.groups.map((g, i) => (
          <fieldset key={i}>
            <legend>
              {g.name}
              {g.isRequired ? " *" : ""}
            </legend>
            {!g.isRequired && !g.allowMultiple && (
              <button
                type="button"
                onClick={() =>
                  choose(ids.filter((v) => !g.options.some((o) => o.id === v)))
                }
              >
                {t("clear")}
              </button>
            )}
            {g.options.map((o) => (
              <label className="row" key={o.id}>
                <input
                  required={g.isRequired && !g.allowMultiple}
                  type={g.allowMultiple ? "checkbox" : "radio"}
                  name={"group" + i}
                  checked={ids.includes(o.id)}
                  onChange={(e) =>
                    choose(
                      e.target.checked
                        ? [
                            ...ids.filter(
                              (v) =>
                                g.allowMultiple ||
                                !g.options.some((x) => x.id === v),
                            ),
                            o.id,
                          ]
                        : ids.filter((v) => v !== o.id),
                    )
                  }
                />
                {o.name} {o.extra !== 0 && money(o.extra)}
              </label>
            ))}
          </fieldset>
        ))}
        <strong style={{ color: "var(--price)" }}>{money(cost(p, ids))}</strong>
        {p.available ? (
          <div className="row purchase">
            <input
              className="w-20"
              name="quantity"
              aria-label={t("quantity")}
              type="number"
              min={1}
              max={999}
              defaultValue={1}
              required
            />
            <button className="action">{t("addButton")}</button>
            <button data-buy className="action secondary">
              {t("buyNow")}
            </button>
          </div>
        ) : (
          t("outOfStock")
        )}
      </div>
    </form>
  );
}
export function Shop({
  customer = null,
  c,
  l,
  page,
  items,
  best,
  preview,
  query = "",
}: {
  customer?: Shopper;
  query?: string;
  c: Config;
  l: Locale;
  page: string;
  items: Item[];
  best: string[];
  preview?: (page: string) => void;
}) {
  const { setLocale } = useLocale(),
    t = translator(l),
    f = c.flags,
    b = c.style,
    s = c.sizes;
  const { cart, update, wish, favorite } = useStoreBasket();
  const [open, modal] = useState<Item | "cart" | "menu" | "search" | null>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const [prices, rememberPrices] = useState<Record<string, number>>({});
  const [searchTerm, suggest] = useState("");
  const [coupon, setCoupon] = useState("");
  const [viewed, seen] = useState<string[]>([]);
  const navigate = useStoreNavigate();
  const header = useRef<HTMLElement>(null);
  useEffect(() => {

    const scroll = () => {
      header.current?.classList.toggle("compact", !f.sticky && window.scrollY > 72);
      header.current?.classList.toggle("pinned", f.sticky && window.scrollY > 0);
    };
    scroll();
    const close = (e: Event) =>
      header.current?.querySelectorAll("details[open]").forEach((d) => {
        if (
          e.type === "keydown"
            ? (e as KeyboardEvent).key === "Escape"
            : !d.contains(e.target as Node)
        )
          d.removeAttribute("open");
      });
    if (!f.sticky || f.transparent) window.addEventListener("scroll", scroll, { passive: true });
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("scroll", scroll);
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, [f.sticky, f.transparent]);
  const [path, slug] = page.slice(1).split("/"),
    product =
      path === "products" && slug ? items.find((x) => x.slug === slug) : null;
  useEffect(() => {
    if (preview) return;
    const timer = setTimeout(() => {
      try {
        setCoupon(sessionStorage.getItem("store-coupon") || "");
        const history = z
          .array(z.string())
          .parse(JSON.parse(localStorage.getItem("store-viewed") || "[]"));
        seen(history);
        if (product)
          localStorage.setItem(
            "store-viewed",
            JSON.stringify(
              [product.id, ...history.filter((x) => x !== product.id)].slice(
                0,
                9,
              ),
            ),
          );
        const saved = JSON.parse(localStorage.getItem("shop:v1") || "null");
        if (saved) {
          update(cartSchema.parse(saved.cart));
          if (saved.prices) rememberPrices(saved.prices);
          favorite(z.array(z.string()).parse(saved.wish));
        }
      } catch {}
    }, 0);
    return () => clearTimeout(timer);
  }, [preview, product, update, favorite]);
  useEffect(() => {
    if (open) {
      dialog.current?.showModal();
      if (open === "search")
        dialog.current
          ?.querySelector<HTMLInputElement>('input[type="search"]')
          ?.focus();
    } else dialog.current?.close();
  }, [open]);
  function persist(rows: Cart, hearts = wish) {
    update(rows);
    favorite(hearts);
    if (!preview)
      try {
        localStorage.setItem(
          "shop:v1",
          JSON.stringify({
            cart: rows,
            wish: hearts,
            prices: Object.fromEntries(
              rows.flatMap((r) => {
                const p = items.find((x) => x.id === r.id);
                return p
                  ? [[JSON.stringify([r.id, ...r.options]), cost(p, r.options)]]
                  : [];
              }),
            ),
          }),
        );
      } catch {
        toast.error(t("invalid"));
      }
  }
  function add(p: Item, q: number, ids: string[], buy = false) {
    if (
      p.groups.some(
        (g) => g.isRequired && !g.options.some((o) => ids.includes(o.id)),
      )
    ) {
      toast.error(t("required"));
      if (!product) modal(p);
      return;
    }
    const row = cart.find(
      (r) =>
        r.id === p.id &&
        r.options.slice().sort().join() === ids.slice().sort().join(),
    );
    const next = cartSchema.safeParse(
      row
        ? cart.map((x) => (x === row ? { ...x, quantity: x.quantity + q } : x))
        : [...cart, { id: p.id, quantity: q, options: ids }],
    );
    if (!next.success) {
      toast.error(t("invalid"));
      return;
    }
    persist(next.data);
    if (buy) {
      if (preview) preview("/checkout");
      else navigate?.("/checkout");
    } else if (f.cartDrawer) modal("cart");
    else {
      modal(null);
      toast.success(t("added"));
    }
  }
  const total = cart.reduce((sum, r) => {
    const p = items.find((x) => x.id === r.id);
    return sum + (p ? cost(p, r.options) * r.quantity : 0);
  }, 0);
  const deliveryFee =
    c.delivery && !c.zones.length
      ? c.free && total >= c.free
        ? 0
        : c.fee
      : undefined;
  const unavailable = cart.some((row) => {
    const item = items.find((p) => p.id === row.id);
    return (
      !item?.available ||
      row.options.some(
        (id) => !item.groups.some((g) => g.options.some((o) => o.id === id)),
      ) ||
      item.groups.some(
        (g) =>
          g.isRequired && !g.options.some((o) => row.options.includes(o.id)),
      )
    );
  });
  const basket = (
    <div className="stack basket">
      <h2>
        {t("cart")} <small>({cart.reduce((n, x) => n + x.quantity, 0)})</small>
      </h2>
      {!cart.length ? (
        <div className="empty-bag">
          <ShoppingBag size={44} />
          <h3>{t("emptyBag")}</h3>
          <Link className="action" href="/products">
            {t("shop")}
          </Link>
        </div>
      ) : (
        <>
          {cart.map((row, i) => {
            const p = items.find((x) => x.id === row.id);
            const change = (value: number) =>
              persist(
                cart.map((x) =>
                  x === row
                    ? {
                        ...x,
                        quantity: Math.min(999, Math.max(1, Math.floor(value))),
                      }
                    : x,
                ),
              );
            const stepper = [
              "classic",
              "modern",
              "natural",
              "grocery",
            ].includes(c.template);
            const previous = prices[JSON.stringify([row.id, ...row.options])];
            return (
              <div key={i} className="row line">
                <Thumb p={p} />
                <span className="flex-1">
                  {p?.title || t("outOfStock")}
                  {p &&
                    typeof previous === "number" &&
                    previous !== cost(p, row.options) && (
                      <small role="status">
                        {t("priceChanged")} <del>{money(previous)}</del>
                      </small>
                    )}
                  {p && (
                    <small className="block">
                      {p.available
                        ? money(cost(p, row.options))
                        : t("outOfStock")}
                    </small>
                  )}
                  {p && c.flags.compare && p.compare > p.price && (
                    <del>{money(p.compare)}</del>
                  )}
                  {p?.packaging && (
                    <small className="block">{p.packaging}</small>
                  )}
                  <small className="block">
                    {p?.groups
                      .flatMap((g) => g.options)
                      .filter((o) => row.options.includes(o.id))
                      .map((o) => o.name)
                      .join(", ")}
                  </small>
                </span>
                <div className="line-quantity" dir="ltr">
                  {stepper && (
                    <button
                      type="button"
                      aria-label={t("decrease")}
                      disabled={row.quantity <= 1}
                      onClick={() => change(row.quantity - 1)}
                    >
                      <Minus size={14} />
                    </button>
                  )}
                  <input
                    aria-label={t("quantity")}
                    type="number"
                    min={1}
                    max={999}
                    value={row.quantity}
                    onChange={(e) => change(+e.target.value)}
                  />
                  {stepper && (
                    <button
                      type="button"
                      aria-label={t("increase")}
                      disabled={row.quantity >= 999}
                      onClick={() => change(row.quantity + 1)}
                    >
                      <Plus size={14} />
                    </button>
                  )}
                </div>
                {p && <bdi>{money(row.quantity * cost(p, row.options))}</bdi>}
                <button
                  aria-label={t("remove")}
                  onClick={() => persist(cart.filter((x) => x !== row))}
                >
                  <X />
                </button>
              </div>
            );
          })}
          <div className="stack totals">
            <strong>
              {t("subtotal")} · {money(total)}
            </strong>
            {c.delivery && c.free > 0 && (
              <label>
                {t("freeDelivery")} {money(c.free)}
                <progress max={c.free} value={Math.min(total, c.free)} />
              </label>
            )}
            {c.delivery && (
              <small>
                {local(c.estimate, l)}{" "}
                {!c.zones.length && (
                  <>
                    {t("shipping")} · {money(deliveryFee ?? 0)}
                  </>
                )}
              </small>
            )}
            {deliveryFee !== undefined && !c.pickup && !unavailable && (
              <strong>
                {t("total")} · {money(total + deliveryFee)}
              </strong>
            )}
            {!open && path === "cart" && !c.hiddenFields.includes("coupon") && (
              <label>
                {t("coupon")}{" "}
                <input
                  maxLength={180}
                  disabled={!!preview}
                  value={coupon}
                  onChange={(e) => {
                    setCoupon(e.target.value);
                    try {
                      sessionStorage.setItem("store-coupon", e.target.value);
                    } catch {
                      toast.error(t("invalid"));
                    }
                  }}
                />
              </label>
            )}
            {open && <a href="/cart">{t("cart")}</a>}
            {unavailable ? (
              <p role="alert">{t("unavailable")}</p>
            ) : (
              (path !== "checkout" || open) && (
                <a className="action" href="/checkout">
                  {t("checkout")}
                </a>
              )
            )}
            {open ? (
              <button onClick={() => modal(null)}>
                {t("continueShopping")}
              </button>
            ) : (
              <Link href="/products">{t("continueShopping")}</Link>
            )}
          </div>
        </>
      )}
    </div>
  );
  function grid(list: Item[]): ReactNode {
    return !list.length ? (
      <p className="panel text-center">{t("empty")}</p>
    ) : (
      <div className="grid-products">
        {list.map((p) => {
          const href = "/products/" + p.slug,
            discount = p.compare > p.price;
          const badge = f.badges &&
            (!p.available || (discount && f.percentage) || p.recent) && (
              <span
                className="flag"
                style={{
                  color: ink(
                    "#ffffff",
                    !p.available
                      ? c.colors.outOfStock
                      : discount && f.percentage
                        ? c.colors.discount
                        : c.colors.newBadge,
                  ),
                  background: !p.available
                    ? "var(--outOfStock)"
                    : discount && f.percentage
                      ? "var(--discount)"
                      : "var(--newBadge)",
                }}
              >
                {!p.available
                  ? t("outOfStock")
                  : discount && f.percentage
                    ? "−" + Math.round(100 * (1 - p.price / p.compare)) + "%"
                    : t("new")}
              </span>
            );
          return (
            <article
              key={p.id}
              className={b.card + " " + (f.motion ? b.hover : "")}
            >
              <Link prefetch={false} href={href} className="media">
                {p.images[0] ? (
                  <Image
                    width={640}
                    height={480}
                    sizes="(max-width:640px) 50vw, 30vw"
                    loading="lazy"
                    src={p.images[0]}
                    alt={p.title}
                  />
                ) : (
                  <Package aria-label={p.title} />
                )}
                {f.secondImage && p.images[1] && (
                  <Image
                    width={640}
                    height={480}
                    sizes="(max-width:640px) 50vw, 30vw"
                    className="swap"
                    loading="lazy"
                    alt=""
                    src={p.images[1]}
                  />
                )}
              </Link>
              {b.card !== "grocery" && badge}
              <form
                className="buy"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (p.groups.length) modal(p);
                  else
                    add(
                      p,
                      Number(
                        new FormData(e.currentTarget).get("quantity") || 1,
                      ),
                      [],
                    );
                }}
              >
                {c.template === "natural" && p.groups.length > 0 && (
                  <small>
                    {p.groups[0].options.map((o) => o.name).join(" · ")}
                  </small>
                )}
                {b.card === "grocery" && badge}
                {(f.category || p.packaging) && (
                  <small>
                    {[f.category && p.category, p.packaging]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                )}
                {f.brand && <small>{p.brand}</small>}
                <Link
                  prefetch={false}
                  href={href}
                  className="font-bold"
                  style={{
                    color: "var(--productTitle)",
                    fontSize: "var(--titleSize)",
                  }}
                >
                  {p.title}
                </Link>
                <div className="row">
                  {f.showPrice && (
                    <b
                      style={{
                        color: "var(--price)",
                        fontSize: "var(--priceSize)",
                      }}
                    >
                      {money(p.price)}
                    </b>
                  )}
                  {f.compare && discount && (
                    <del style={{ color: "var(--oldPrice)" }}>
                      {money(p.compare)}
                    </del>
                  )}
                </div>
                {f.availability && (
                  <small
                    style={{
                      color: p.available ? "var(--success)" : "var(--error)",
                    }}
                  >
                    {t(p.available ? "availability" : "outOfStock")}{" "}
                    {c.template !== "grocery" && p.stock}
                  </small>
                )}
                <div className="row">
                  {f.quantity && (
                    <input
                      type="number"
                      className="w-16"
                      aria-label={t("quantity")}
                      name="quantity"
                      defaultValue={1}
                      min={1}
                      max={999}
                    />
                  )}
                  {f.heart && f.wishlist && (
                    <button
                      type="button"
                      aria-label={t("wishlist")}
                      aria-pressed={wish.includes(p.id)}
                      onClick={() =>
                        persist(
                          cart,
                          wish.includes(p.id)
                            ? wish.filter((x) => x !== p.id)
                            : [...wish, p.id],
                        )
                      }
                    >
                      <Heart
                        size={18}
                        fill={wish.includes(p.id) ? "var(--accent)" : "none"}
                      />
                    </button>
                  )}
                  {f.quickView && (
                    <button
                      type="button"
                      className="quick-look"
                      aria-label={t("quickView")}
                      onClick={() => modal(p)}
                    >
                      <Eye size={18} />
                    </button>
                  )}
                  {f.addButton && p.available && (
                    <button
                      aria-label={t("addButton")}
                      className={"action " + b.addStyle}
                    >
                      <ShoppingBag size={16} />
                      {["full", "hover"].includes(b.addStyle) && t("addButton")}
                    </button>
                  )}
                </div>
              </form>
            </article>
          );
        })}
      </div>
    );
  }
  const address = local(c.address, l);
  const hours = local(c.hours, l);
  const contact = (
    <div className="stack contact-info">
      {c.phone && (
        <a href={"tel:" + c.phone}>
          <Phone size={16} aria-hidden="true" />
          <bdi dir="ltr">{c.phone}</bdi>
        </a>
      )}
      {c.whatsapp && (
        <a href={"https://wa.me/" + c.whatsapp.replace("+", "")}>
          <MessageCircle size={16} aria-hidden="true" />
          <span>
            WhatsApp · <bdi dir="ltr">{c.whatsapp}</bdi>
          </span>
        </a>
      )}
      {c.email && (
        <a href={"mailto:" + c.email}>
          <Mail size={16} aria-hidden="true" />
          <bdi dir="ltr">{c.email}</bdi>
        </a>
      )}
      {address && (
        <p>
          <MapPin size={16} aria-hidden="true" />
          {address}
        </p>
      )}
      {c.mapUrl && (
        <a href={c.mapUrl} target="_blank" rel="noopener noreferrer">
          <MapPin size={16} />
          {t("mapUrl")}
        </a>
      )}
      {hours && (
        <p>
          <Clock size={16} aria-hidden="true" />
          {hours}
        </p>
      )}
    </div>
  );
  const links = (list: Config["navigation"]) =>
    list.map((x, i) => (
      <a
        key={i}
        href={x.href}
        aria-current={page === x.href ? "page" : undefined}
      >
        {local(x.label, l)}
      </a>
    ));
  const social = <div className="row">{links(c.social)}</div>;
  const categories = Array.from(
    new Map(items.map((p) => [p.categorySlug, p.category])),
  );
  const hasContact = !!(
    c.mapUrl ||
    c.phone ||
    c.email ||
    c.whatsapp ||
    c.social.length ||
    address ||
    hours
  );
  const questions = c.sections
    .filter((x) => x.kind === "faq" && x.visible)
    .flatMap((x) => x.slides)
    .filter((x) => local(x.title, l));
  const footer = c.footerLayout;
  const footerStyle = {
    "--footer-gap": footer.footerGap >= 0 ? footer.footerGap + "px" : undefined,
    "--footer-padding":
      footer.footerPadding >= 0 ? footer.footerPadding + "px" : undefined,
  } as CSSProperties;
  const pageTitle = (key: string) =>
    (isBuiltInPage(key) &&
      local(c.pages.find((p) => p.slug === key)?.title, l)) ||
    t(
      key === "track-order"
        ? "track"
        : key === "account"
          ? "profile"
          : key || "homepage",
    );
  const showContactPage =
    !c.deletedPages.includes("contact");
  const footerLinks = [
    "about",
    ...(showContactPage ? ["contact"] : []),
    ...(questions.length || c.pages.some((x) => x.slug === "faq")
      ? ["faq"]
      : []),
    ...(f.account ? ["account", "track-order"] : []),
    ...(f.cartIcon ? ["cart"] : []),
  ].filter((key) => pageAvailable(c, "/" + key));
  const navigation = (
    <nav className={b.navPosition}>
      {!c.customNavigation && !c.navigation.length
        ? headerKeys(c)
            .map((key) => (
              <Link
                key={key}
                href={headerHref(key)}
                prefetch={false}
                aria-current={page === "/" + key ? "page" : undefined}
              >
                {pageTitle(key)}
              </Link>
            ))
        : c.navigation
            .filter((x) => !x.parent && x.href && local(x.label, l))
            .map((x, i) => {
              const children = c.navigation.filter(
                (y) => y.parent === x.href && y.href && local(y.label, l),
              );
              return children.length ? (
                <details key={i}>
                  <summary>{local(x.label, l)}</summary>
                  <div>{links([x, ...children])}</div>
                </details>
              ) : (
                <a
                  aria-current={page === x.href ? "page" : undefined}
                  key={i}
                  href={x.href}
                >
                  {local(x.label, l)}
                </a>
              );
            })}
      {f.categories && categories.length > 0 && (
        <details>
          <summary>{t("categories")}</summary>
          <div className={f.mega ? "mega" : ""}>
            {categories.map(([id, name]) => {
              const p = items.find((x) => x.categorySlug === id);
              return (
                <Link key={id} href={"/categories/" + id}>
                  <CategoryArt p={p} />
                  <span>
                    {p?.parentSlug && "↳ "}
                    {name}
                  </span>
                </Link>
              );
            })}
          </div>
        </details>
      )}
    </nav>
  );
  const language = f.language && (
    <select
      aria-label={t("language")}
      value={l}
      disabled={!!preview}
      onChange={(e) => setLocale(e.target.value as Locale)}
    >
      {["ar", "fr", "en"].map((x) => (
        <option key={x} value={x}>
          {x.toUpperCase()}
        </option>
      ))}
    </select>
  );
  const searchButton = f.searchBar && (
    <button
      className="search-trigger"
      aria-label={t("search")}
      onClick={() => modal("search")}
    >
      <Search size={20} />
      {(!f.expandSearch || c.template === "classic") && (
        <span>{t("search")}</span>
      )}
    </button>
  );
  const cartButton = f.cartIcon && (
    <button
      className="bag"
      aria-label={t("cart")}
      onClick={() => modal("cart")}
    >
      {c.template === "grocery" ? (
        <ShoppingCart size={21} />
      ) : (
        <ShoppingBag size={21} />
      )}
      {cart.length > 0 && (
        <small aria-live="polite">
          {cart.reduce((n, x) => n + x.quantity, 0)}
        </small>
      )}
    </button>
  );
  const selected = c.pages.find(
    (x) =>
      x.slug ===
      (path === "pages" ? slug : isBuiltInPage(path) ? path : undefined),
  );
  const auto = l === "ar" ? b.arabicFont : b.latinFont,
    body = b.bodyFont === "Auto" ? auto : b.bodyFont,
    font = b.headingFont === "Auto" ? auto : b.headingFont;
  const palette = tokens(c.colors);
  const css = {
    ...Object.fromEntries(keys(palette).map((k) => ["--" + k, palette[k]])),
    ...Object.fromEntries(
      keys(s).map((k) => [
        "--" + k,
        s[k] +
          (["desktop", "tablet", "mobile", "weight", "headingWeight"].includes(
            k,
          )
            ? ""
            : "px"),
      ]),
    ),
    "--lh": s.lineHeight / 100,
    "--font": font,
    "--body": body,
    "--aspect": b.aspect,
    "--logoAlign": b.logoAlign,
    "--width": f.fullWidth ? "100%" :
      c.template === "grocery" && s.width === 1160
        ? "min(90cqi, 1620px)"
        : s.width + "px",
  } as CSSProperties;
  const storeName = local(c.name, l);
  const design = templates[c.template];
  const grocery = c.template === "grocery";
  const policies = c.pages.filter(
    (x) =>
      ["privacy", "returns", "shipping", "terms"].includes(x.slug) &&
      (!footer.showCustomLinks ||
        !c.footer.some((f) => f.href === "/pages/" + x.slug)),
  );
  const directory = [
    {
      title: t("storeLinks"),
      paths: [
        "",
        "products",
        ...(categories.length && f.categories && footer.showCategories
          ? ["categories"]
          : []),
        ...(items.some((p) => p.compare > p.price) ? ["sale"] : []),
        ...(footer.showBrands && items.some((p) => p.brandSlug)
          ? ["brands"]
          : []),
        "about",
      ],
    },
    {
      title: t(c.delivery ? "footerDelivery" : "storeService"),
      paths: [
        ...footerLinks.filter((x) => ["account", "cart"].includes(x)),
        "track-order",
        ...(f.wishlist ? ["wishlist"] : []),
      ],
    },
    {
      title: t("footerHelp"),
      paths: footerLinks.filter((x) => ["contact", "faq"].includes(x)),
    },
  ];
  const footerContent = {
    showBrands: (
      <>
        {footer.showBrands &&
          !grocery &&
          design.footer === "directory" &&
          items.some((x) => x.brandSlug) && (
            <details open>
              <summary>{t("brands")}</summary>
              <div>
                {Array.from(
                  new Map(
                    items
                      .filter((x) => x.brandSlug)
                      .map((x) => [x.brandSlug, x.brand]),
                  ),
                )
                  .slice(0, 6)
                  .map(([slug, name]) => (
                    <Link key={slug} href={"/brands/" + slug}>
                      {name}
                    </Link>
                  ))}
              </div>
            </details>
          )}
      </>
    ),
    showIdentity: (
      <>
        {footer.showIdentity && design.footer === "signature" && (
          <div className="footer-signature">{storeName}</div>
        )}
        {footer.showIdentity &&
          (c.footerLogo || c.alternative || c.logo ? (
            <Image
              width={s.logoWidth}
              height={s.logoHeight}
              className="max-h-16 object-contain"
              src={c.footerLogo || c.alternative || c.logo}
              alt={storeName}
            />
          ) : (
            <h3 className="footer-name">
              {grocery && <ShoppingBag aria-hidden />}
              {storeName}
            </h3>
          ))}
      </>
    ),
    showDescription: (
      <>
        {footer.showDescription &&
          design.footer === "artisan" &&
          local(c.slogan, l) && <h3>{local(c.slogan, l)}</h3>}
        {footer.showDescription && local(c.description, l) && (
          <p>{local(c.description, l)}</p>
        )}
      </>
    ),
    showContact: (
      <>
        {footer.showContact && hasContact && (
          <section className="footer-contact">
            <h3>{t(grocery ? "footerContact" : "contact")}</h3>
            {contact}
            {(!grocery || !footer.showIdentity) &&
              c.social.length > 0 &&
              social}
          </section>
        )}
      </>
    ),
    showCategories: (
      <>
        {!grocery &&
          footer.showCategories &&
          f.categories &&
          categories.length > 0 && (
            <details open>
              <summary>{t("categories")}</summary>
              <div>
                {categories.slice(0, 6).map(([slug, name]) => (
                  <Link key={slug} href={"/categories/" + slug}>
                    {name}
                  </Link>
                ))}
              </div>
            </details>
          )}
      </>
    ),
    showCustomLinks: (
      <>
        {footer.showCustomLinks &&
          Array.from(new Set(c.footer.map((x) => x.column))).map((col) => (
            <details open key={col}>
              <summary>{col || t("navigation")}</summary>
              <div>{links(c.footer.filter((x) => x.column === col))}</div>
            </details>
          ))}
      </>
    ),
  };
  const top = (
    <>
      {f.announce && <Announcement c={c} l={l} />}
      <header
        data-layout={design.header}
        ref={header}
        style={{
          position: f.sticky ? "sticky" : "relative",
          background: f.transparent ? "transparent" : undefined,
        }}
      >
        <div className="wrap bar">
          <button
            className="hamburger"
            aria-label={t("menu")}
            onClick={() => modal("menu")}
          >
            <Menu />
          </button>
          <Link prefetch={false} className={"logo " + b.logoAlign} href="/">
            {c.logo ? (
              <>
                <Image
                  width={s.logoWidth}
                  height={s.logoHeight}
                  className={c.mobileLogo ? "noMobile" : ""}
                  src={c.logo}
                  alt={storeName}
                />
                {c.mobileLogo && (
                  <Image
                    width={s.logoWidth}
                    height={s.logoHeight}
                    className="mobileOnly"
                    alt={storeName}
                    src={c.mobileLogo}
                  />
                )}
              </>
            ) : (
              <>
                {c.template === "grocery" && <ShoppingBag aria-hidden />}
                {local(c.short, l) || storeName}
              </>
            )}
          </Link>
          {design.header === "artisan" && local(c.slogan, l) && (
            <span className="artisan-mark">{local(c.slogan, l)}</span>
          )}
          {design.header === "search" && f.searchBar && (
            <Form
              prefetch={false}
              className="market-search"
              action="/products"
              onSubmit={(e) => {
                if (preview) {
                  e.preventDefault();
                  preview("/products");
                }
              }}
            >
              <input
                type="search"
                key={page}
                name="q"
                onChange={(e) => suggest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") suggest("");
                }}
                placeholder={t(
                  c.template === "grocery" ? "grocerySearch" : "search",
                )}
                aria-label={t("search")}
              />
              <button aria-label={t("search")}>
                <Search />
              </button>
              {searchTerm.trim() && (
                <div className="suggestions">
                  {items
                    .filter((p) => matches(p, searchTerm))
                    .slice(0, 6)
                    .map((p) => (
                      <a key={p.id} href={"/products/" + p.slug}>
                        <Thumb p={p} />
                        <span>{p.title}</span>
                        {f.showPrice && money(p.price)}
                      </a>
                    ))}
                </div>
              )}
            </Form>
          )}
          {navigation}
          <div className="row tools">
            {searchButton}
            {f.wishlist && (
              <a className="bag" aria-label={t("wishlist")} href="/wishlist">
                <Heart size={19} />
                {wish.length > 0 && (
                  <small aria-live="polite">{wish.length}</small>
                )}
              </a>
            )}
            {f.account && (
              <a aria-label={t("profile")} href="/account">
                <UserRound size={19} />
                {c.template === "grocery" && <span>{t("profile")}</span>}
              </a>
            )}
            {cartButton}
            {language}
            {f.showPhone && c.phone && <a href={"tel:" + c.phone}>{c.phone}</a>}
            {f.showWhatsApp && c.whatsapp && (
              <a
                href={"https://wa.me/" + c.whatsapp.replace("+", "")}
                aria-label={`WhatsApp · ${c.whatsapp}`}
              >
                <MessageCircle />
              </a>
            )}
          </div>
        </div>
      </header>
    </>
  );
  return (
    <>
    {!preview && (
      <StoreHeader>
        <div
          className={"storefront store-header" + (f.motion ? " motion" : "")}
          style={css}
          dir={l === "ar" ? "rtl" : "ltr"}
          lang={l}
          data-theme={c.template}
          data-sticky={f.sticky}
        >
          {top}
        </div>
      </StoreHeader>
    )}
    <div
      dir={l === "ar" ? "rtl" : "ltr"}
      lang={l}
      className={
        "storefront " +
        (preview ? "" : "live-store ") +
        (f.motion ? "motion" : "")
      }
      style={css}
      data-theme={c.template}
      data-detail={design.detail}
      data-motion={design.motion}
      data-path={path}
      data-footer={b.footerStyle}
      data-bottom={
        f.bottomNav && !product && path !== "checkout" && path !== "cart"
      }
      onClick={(e) => {
        // Let the link handle client navigation before unmounting the drawer.
        if (open && (e.target as HTMLElement).closest("a")) modal(null);
      }}
      onClickCapture={(e) => {
        const link = (e.target as HTMLElement).closest("a");
        if (!link) return;

        if (preview) {
          e.preventDefault();
          const href = link.getAttribute("href");
          if (href?.startsWith("/")) preview(href.split("?")[0]);
        }
      }}
    >
      {Array.from(new Set([body, font])).map((name) => (
        <link
          key={name}
          rel="stylesheet"
          href={
            "https://fonts.googleapis.com/css2?family=" +
            encodeURIComponent(name) +
            "&display=swap"
          }
        />
      ))}
      {preview && top}
      <main className="wrap content">
        {path && !(grocery && path === "contact") && (
          <nav>
            <Link prefetch={false} href="/">
              {t("homepage")}
            </Link>{" "}
            /{" "}
            <a href={path === "pages" ? page : "/" + path}>
              {isBuiltInPage(path)
                ? pageTitle(path)
                : t(
                    path === "track-order"
                      ? "track"
                      : path === "order-confirmation"
                        ? "orders"
                        : path,
                  )}
            </a>
            {slug &&
              " / " +
                (product?.title ||
                  (selected && local(selected.title, l)) ||
                  items.find((x) => x.categorySlug === slug)?.category ||
                  items.find((x) => x.brandSlug === slug)?.brand ||
                  slug)}
          </nav>
        )}
        {!path ? (
          c.sections.map(
            (section, i) =>
              section.visible && (
                <section
                  key={i}
                  style={
                    section.spacing
                      ? { paddingBlock: section.spacing }
                      : undefined
                  }
                  data-wide={section.slides.some((slide) => slide.bleed)}
                  data-arrangement={section.arrangement}
                  data-kind={section.kind}
                  className={section.mobile ? "" : "noMobile"}
                >
                  <SectionView
                    viewed={viewed}
                    purchase={(p) =>
                      p.groups.length ? modal(p) : add(p, 1, [])
                    }
                    s={section}
                    c={c}
                    l={l}
                    items={items}
                    best={best}
                    grid={grid}
                    contact={contact}
                    social={social}
                    preview={!!preview}
                  />
                </section>
              ),
          )
        ) : product ? (
          <>
            <Details key={product.id} p={product} l={l} add={add} c={c} />
            {f.wishlist && (
              <button
                className="row"
                aria-pressed={wish.includes(product.id)}
                onClick={() =>
                  persist(
                    cart,
                    wish.includes(product.id)
                      ? wish.filter((id) => id !== product.id)
                      : [...wish, product.id],
                  )
                }
              >
                <Heart
                  fill={wish.includes(product.id) ? "currentColor" : "none"}
                />
                {t("wishlist")}
              </button>
            )}
            {c.whatsapp && (
              <a
                href={
                  "https://wa.me/" +
                  c.whatsapp.replace("+", "") +
                  "?text=" +
                  encodeURIComponent(product.title)
                }
              >
                WhatsApp
              </a>
            )}
            {questions.length > 0 && (
              <details>
                <summary>{t("faq")}</summary>
                <div>
                  {questions.map((q, i) => (
                    <div key={i}>
                      <h3>{local(q.title, l)}</h3>
                      {local(q.description, l)}
                    </div>
                  ))}
                </div>
              </details>
            )}
            {c.pages
              .filter((x) => ["returns", "shipping"].includes(x.slug))
              .map((x) => (
                <details key={x.slug}>
                  <summary>{local(x.title, l)}</summary>
                  <div className="whitespace-pre-line">{local(x.body, l)}</div>
                </details>
              ))}
            {viewed.some(
              (id) => id !== product.id && items.some((p) => p.id === id),
            ) && (
              <>
                <h2>{t("viewed")}</h2>
                {grid(
                  viewed
                    .flatMap((id) =>
                      items.filter((p) => p.id === id && p !== product),
                    )
                    .slice(0, 4),
                )}
              </>
            )}
            <h2>{t("related")}</h2>
            {grid(
              items
                .filter(
                  (x) =>
                    x.id !== product.id &&
                    (product.related.length
                      ? product.related.includes(x.id)
                      : x.categorySlug === product.categorySlug),
                )
                .slice(0, 6),
            )}
          </>
        ) : ["products", "categories", "brands"].includes(path) ? (
          <Catalog
            key={page}
            {...{ path, slug, items, l, grid, preview, query }}
          />
        ) : path === "wishlist" ? (
          <section className="stack">
            <h1>{t("wishlist")}</h1>
            {grid(items.filter((x) => wish.includes(x.id)))}
            <Link href="/products">{t("continueShopping")}</Link>
          </section>
        ) : path === "cart" ? (
          basket
        ) : path === "checkout" ? (
          <div className="pair checkout-layout">
            <details
              className="checkout-summary"
              ref={(node) => {
                if (node && !node.hasAttribute("data-ready")) {
                  node.open =
                    (node.closest(".storefront")?.clientWidth ?? 0) > 640;
                  node.dataset.ready = "true";
                }
              }}
            >
              <summary>
                {t("cart")} · {money(total)}
              </summary>
              {basket}
            </details>
            <Checkout
              customer={customer}
              coupon={coupon}
              c={c}
              l={l}
              cart={unavailable ? [] : cart}
              preview={!!preview}
              clear={() => persist([])}
            />
          </div>
        ) : path === "account" && f.account ? (
          <Account
            key={customer?.email || "guest"}
            customer={customer}
            l={l}
            preview={!!preview}
            contact={showContactPage}
            wishlist={f.wishlist}
          />
        ) : ["track-order", "order-confirmation"].includes(path) ? (
          <Tracking
            contact={showContactPage}
            preview={!!preview}
            l={l}
            confirmation={path === "order-confirmation"}
          />
        ) : path === "contact" && grocery ? (
          <GroceryContact c={c} l={l} preview={!!preview} />
        ) : path === "contact" ? (
          <section className="story">
            <h1>{pageTitle("contact")}</h1>
            {selected && (
              <p className="whitespace-pre-line">{local(selected.body, l)}</p>
            )}
            {contact}
            {social}
            <ContactForm l={l} preview={!!preview} />
          </section>
        ) : path === "pages" && selected ? (
          <div className="panel whitespace-pre-line">
            <h1>{local(selected.title, l)}</h1>
            {local(selected.body, l)}
          </div>
        ) : path === "about" ? (
          <section className="story">
            {c.aboutImage && (
              <Image
                src={c.aboutImage}
                width={1200}
                height={480}
                alt={storeName}
                sizes="(max-width: 760px) 100vw, 760px"
              />
            )}
            <h1>{local(selected?.title, l) || storeName}</h1>
            <p className="whitespace-pre-line">
              {selected
                ? local(selected.body, l)
                : local(c.description, l) || local(c.slogan, l)}
            </p>
            {contact}
            <Link className="action" href="/products">
              {t("shop")}
            </Link>
          </section>
        ) : (
          <section className="story">
            <h1>{pageTitle("faq")}</h1>
            {selected && (
              <p className="whitespace-pre-line">{local(selected.body, l)}</p>
            )}
            {questions.length
              ? questions.map((x, i) => (
                  <details key={i}>
                    <summary>{local(x.title, l)}</summary>
                    <div>{local(x.description, l)}</div>
                  </details>
                ))
              : !selected && <p>{t("empty")}</p>}
            {showContactPage ? (
              <Link href="/contact">{pageTitle("contact")}</Link>
            ) : (
              <Link href="/products">{t("continueShopping")}</Link>
            )}
          </section>
        )}
      </main>
      <footer
        data-layout={design.footer}
        data-align={
          footer.footerAlignment === "templateDefault" && footer.footerGap >= 0
            ? "center"
            : footer.footerAlignment
        }
        style={
          grocery
            ? ({
                ...footerStyle,
                ...(c.colors.footer === "#22222c" && {
                  "--footer": "#fff9f5",
                  "--footerText": "#22222c",
                  "--footerLink": "#22222c",
                  "--footerTitle": "var(--primary)",
                }),
              } as CSSProperties)
            : footerStyle
        }
      >
        {grocery && <FooterBanner c={c} l={l} preview={!!preview} />}
        <div className="wrap stack">
          <div className="footer-grid">
            {footer.footerOrder.map((column) =>
              grocery &&
              column === "showDescription" &&
              footer.showIdentity ? null : grocery &&
                column === "showIdentity" &&
                footer.showIdentity ? (
                <div key={column} className="footer-intro">
                  {footerContent.showIdentity}
                  {footer.showDescription && local(c.slogan, l) && (
                    <strong>{local(c.slogan, l)}</strong>
                  )}
                  {footerContent.showDescription}
                  {footer.showContact && <FooterSocial c={c} l={l} />}
                </div>
              ) : (
                <Fragment key={column}>{footerContent[column]}</Fragment>
              ),
            )}
            {grocery &&
              footer.showBottomLinks &&
              directory.map(({ title, paths }, i) => {
                const visible = paths.filter((x) => pageAvailable(c, "/" + x));
                return (
                  (visible.length > 0 || (i === 2 && policies.length > 0)) && (
                    <details open key={title} className="footer-directory">
                      <summary>{title}</summary>
                      <div>
                        {visible.map((x) => (
                          <a
                            key={x}
                            href={x === "sale" ? "/products?sale=1" : "/" + x}
                          >
                            {pageTitle(x)}
                          </a>
                        ))}
                        {i === 1 &&
                          footer.showPayments &&
                          f.paymentIcons &&
                          (["cod", "bank", "pickup"] as const)
                            .filter((k) => c.methods[k].enabled)
                            .map((k) => <span key={k}>{t(k)}</span>)}
                        {i === 2 &&
                          policies.map((x) => (
                            <Link key={x.slug} href={"/pages/" + x.slug}>
                              {local(x.title, l)}
                            </Link>
                          ))}
                      </div>
                    </details>
                  )
                );
              })}
          </div>
          <nav>
            {grocery && footer.showCopyright && (
              <small>
                © {new Date().getFullYear()} {storeName}{" "}
                {local(c.copyright, l) || t("footerRights")}
              </small>
            )}
            {!grocery &&
              footer.showBottomLinks &&
              footerLinks.map((x) => (
                <a key={x} href={"/" + x}>
                  {pageTitle(x)}
                </a>
              ))}
            {!grocery &&
              footer.showBottomLinks &&
              policies.map((x) => (
                <Link key={x.slug} href={"/pages/" + x.slug}>
                  {local(x.title, l)}
                </Link>
              ))}
            {footer.showLanguage &&
              language &&
              (grocery ? (
                <label className="footer-language">
                  <Globe size={19} />
                  {language}
                </label>
              ) : (
                language
              ))}
            {!grocery && footer.showPayments && f.paymentIcons && (
              <>
                {c.methods.bank.enabled && <CreditCard />}
                {c.methods.cod.enabled && <Truck />}
              </>
            )}
          </nav>
          {!grocery && footer.showPayments && f.paymentIcons && (
            <small>
              {(["cod", "bank", "pickup"] as const)
                .filter((k) => c.methods[k].enabled)
                .map((k) => t(k))
                .join(" · ")}
            </small>
          )}
          {!grocery && footer.showCopyright && local(c.copyright, l)}
        </div>
      </footer>
      {f.bottomNav && !product && path !== "checkout" && path !== "cart" && (
        <nav className="dock">
          <Link aria-label={t("homepage")} href="/">
            <Home />
          </Link>
          {f.categories && (
            <Link aria-label={t("categories")} href="/categories">
              <Grid2X2 />
            </Link>
          )}
          {searchButton}
          {f.wishlist && (
            <Link aria-label={t("wishlist")} href="/wishlist">
              <Heart />
            </Link>
          )}
          {cartButton}
          {f.account && (
            <Link aria-label={t("account")} href="/account">
              <UserRound />
            </Link>
          )}
        </nav>
      )}
      {open && (
        <dialog
          aria-label={typeof open === "string" ? t(open) : open.title}
          ref={dialog}
          className={
            typeof open === "string"
              ? open === "search"
                ? "search-dialog"
                : "drawer " + open
              : "quick"
          }
          onClose={() => modal(null)}
        >
          <button
            className="mb-3"
            aria-label={t("close")}
            onClick={() => modal(null)}
          >
            <X />
          </button>
          {open === "cart" ? (
            basket
          ) : open === "search" ? (
            <Finder {...{ items, l, preview, money }} />
          ) : open === "menu" ? (
            <div className="stack">
              <h2>{storeName}</h2>
              {navigation}
              {f.wishlist && <a href="/wishlist">{t("wishlist")}</a>}
              {f.account && <a href="/account">{t("account")}</a>}
              {language}
              {contact}
            </div>
          ) : (
            <Details p={open} l={l} add={add} c={c} />
          )}
        </dialog>
      )}
    </div>
    </>
  );
}
