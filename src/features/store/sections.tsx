"use client";
import { useTransition } from "@/hooks/use-activity";
import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { Hero } from "./hero";
import {
  LockKeyhole,
  ArrowRight,
  Shapes,
  BadgeCheck,
  Headset,
  ShieldCheck,
  CreditCard,
  Truck,
} from "lucide-react";
import {
  templates,
  bannerKinds,
  local,
  type Config,
  type Section,
} from "./config";
import { translator } from "./labels";
import type { Item } from "./service";
import type { Locale } from "@/i18n/config";
import { subscribe } from "./public-actions";
import { toast } from "sonner";

// Render a deliberately small rich-text vocabulary as React nodes.
function RichText({ value }: { value: string }) {
  return value.split("\n").map((line, i) => {
    const bullet = line.startsWith("- ");
    return (
      <p key={i}>
        {bullet && "• "}
        {(bullet ? line.slice(2) : line)
          .split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g)
          .map((part, j) =>
            part.startsWith("**") && part.endsWith("**") ? (
              <strong key={j}>{part.slice(2, -2)}</strong>
            ) : part.startsWith("*") && part.endsWith("*") ? (
              <em key={j}>{part.slice(1, -1)}</em>
            ) : (
              part
            ),
          )}
      </p>
    );
  });
}
function useSlide(n: number, seconds: number) {
  const [i, set] = useState(0),
    [paused, pause] = useState(false);
  useEffect(() => {
    if (
      n < 2 ||
      !seconds ||
      paused ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(() => set((x) => (x + 1) % n), seconds * 1000);
    return () => clearInterval(timer);
  }, [n, seconds, paused]);
  return { index: i % n || 0, set, pause };
}
export function Announcement({ c, l }: { c: Config; l: Locale }) {
  const [now, tick] = useState(0);
  useEffect(() => {
    const run = () => tick(Date.now());
    const start = setTimeout(run, 0),
      id = setInterval(run, 30000);
    return () => {
      clearTimeout(start);
      clearInterval(id);
    };
  }, []);
  const list = c.announcements.filter(
    (x) =>
      (!x.starts || Date.parse(x.starts) <= now) &&
      (!x.ends || Date.parse(x.ends) > now),
  );
  const { index } = useSlide(
    list.length,
    c.flags.motion ? c.sizes.rotation : 0,
  );
  const a = list[index];
  return now && a ? (
    <div
      className="p-2 text-center text-sm"
      style={{
        background: "var(--announcement)",
        color: "var(--announcementText)",
      }}
    >
      <a style={{ color: "inherit" }} href={a.href || undefined}>
        {local(a.label, l)}
      </a>
    </div>
  ) : null;
}
export function SectionView({
  s,
  c,
  l,
  items,
  best,
  grid,
  contact,
  social,
  preview,
  viewed,
  purchase,
}: {
  viewed: string[];
  purchase: (p: Item) => void;
  s: Section;
  c: Config;
  l: Locale;
  items: Item[];
  best: string[];
  grid: (items: Item[]) => ReactNode;
  contact: ReactNode;
  social: ReactNode;
  preview: boolean;
}) {
  const [joining, join] = useTransition();
  const [tab, select] = useState("");
  const t = translator(l),
    k = s.kind,
    a = s.slides[0],
    title = local(a.title, l),
    description = local(a.description, l);
  if (bannerKinds.includes(k))
    return <Hero {...{ s, c, l, items, preview, purchase }} />;
  const categories = Array.from(
    new Map(items.map((x) => [x.categorySlug, x.category])),
  );
  const byId = (ids: string[]) =>
    ids.flatMap((id) => items.filter((x) => x.id === id));
  const grocery = c.template === "grocery";
  const offer =
    grocery &&
    k === "categories" &&
    (items.find((p) => p.available && p.compare > p.price) ??
      items.find((p) => p.available && p.images.length && p.featured) ??
      items.find((p) => p.available && p.images.length));
  const featured = k === "featured" ? items.filter((x) => x.featured) : [];
  const candidates =
    k === "featured"
      ? grocery && !featured.length
        ? items
        : featured
      : k === "sale"
        ? items.filter((x) => x.compare > x.price)
        : k === "best"
          ? byId(best)
          : k === "viewed"
            ? byId(viewed)
            : k === "collection" && s.items.length
              ? byId(s.items)
              : items;
  const filteredCategory =
    ["collection", "featured", "best", "new", "sale", "viewed"].includes(k) &&
    s.categoryFilter;
  const products = filteredCategory
    ? candidates.filter(
        (p) =>
          p.categorySlug === filteredCategory ||
          p.parentSlug === filteredCategory,
      )
    : candidates;
  if (filteredCategory && !products.length) return null;
  const tabs =
    grocery && s.arrangement === "tabs"
      ? Array.from(new Map(products.map((p) => [p.categorySlug, p.category])))
      : categories;
  const arranged =
    s.arrangement === "tabs"
      ? products.filter((p) => !tab || p.categorySlug === tab)
      : products;
  const content = s.slides.filter((x) => {
    if (k === "benefits") {
      if (!x.enabled || (x.benefitIcon === "deliveryIcon" && !c.delivery))
        return false;
      if (x.benefitIcon === "paymentIcon" && !c.methods.cod.enabled)
        return false;
      if (
        x.benefitIcon === "supportIcon" &&
        !(c.email || c.whatsapp || c.phone || c.social.length)
      )
        return false;
    }
    return local(x.title, l) || local(x.description, l);
  });
  if (["faq", "testimonials", "benefits"].includes(k) && !content.length)
    return null;
  if (k === "viewed" && !products.length) return null;
  if (
    k === "featured" &&
    !products.length &&
    c.sections.some((x) => x.kind === "new" && x.visible)
  )
    return null;
  if (
    k === "text" &&
    !content.length &&
    !local(c.description, l) &&
    !local(c.slogan, l)
  )
    return null;
  if (
    k === "collection" &&
    s.arrangement === "pair" &&
    !s.items.length &&
    categories.length
  )
    return (
      <div className="feature-pair">
        {categories.slice(0, 2).map(([slug, name]) => (
          <a href={"/categories/" + slug} key={slug}>
            <CategoryArt p={items.find((x) => x.categorySlug === slug)} />
            <strong>{name}</strong>
            <ArrowRight />
          </a>
        ))}
      </div>
    );
  if (k === "text" && !title && !description)
    return (
      <div className="text-center">
        <h1>{local(c.slogan, l) || local(c.name, l)}</h1>
        <p>{local(c.description, l)}</p>
      </div>
    );
  if (k === "brands" && !items.some((x) => x.brandSlug)) return null;
  if (
    ["best", "sale", "collection", "brands", "new", "categories"].includes(k) &&
    !products.length
  )
    return null;
  return (
    <div
      className={offer ? "stack with-offer" : "stack"}
      style={
        a.bg === "#f2ede5"
          ? undefined
          : {
              background: a.bg,
              color: a.ink,
              padding: "var(--gap)",
              borderRadius: "var(--radius)",
            }
      }
    >
      {offer && (
        <aside className="grocery-offer">
          <strong>{t(offer.compare > offer.price ? "groceryOffer" : "groceryPick")}</strong>
          {grid([offer])}
        </aside>
      )}
      <div className="section-heading">
        <h2>
          {["faq", "benefits", "testimonials", "text"].includes(k)
            ? k === "text"
              ? ""
              : t(k)
            : title || t(k)}
        </h2>
        {[
          "featured",
          "new",
          "sale",
          "best",
          "categories",
          "brands",
          "collection",
          "viewed",
        ].includes(k) && (
          <a
            href={
              filteredCategory
                ? "/categories/" +
                  filteredCategory +
                  (k === "sale" ? "?sale=1" : "")
                : k === "categories" || k === "brands"
                  ? "/" + k
                  : k === "sale"
                    ? "/products?sale=1"
                    : "/products"
            }
          >
            {t(grocery ? "groceryView" : "shop")} <ArrowRight size={16} />
          </a>
        )}
      </div>
      {k === "categories" || k === "brands" ? (
        <div
          className={
            "collections " +
            (c.style.categoryStyle === "Auto"
              ? templates[c.template].category
              : c.style.categoryStyle)
          }
        >
          {Array.from(
            new Map(
              items.map((x) =>
                k === "categories"
                  ? [x.categorySlug, x.category]
                  : [x.brandSlug, x.brand],
              ),
            ),
          ).map(
            ([slug, name]) =>
              slug && (
                <a href={"/" + k + "/" + slug} key={slug}>
                  <CategoryArt
                    p={items.find((p) =>
                      k === "categories"
                        ? p.categorySlug === slug
                        : p.brandSlug === slug,
                    )}
                    category={k === "categories"}
                  />
                  <span>{name}</span>
                </a>
              ),
          )}
        </div>
      ) : k === "contact" ? (
        contact
      ) : k === "social" ? (
        social
      ) : k === "newsletter" ? (
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (preview || joining) return;
            const email = new FormData(e.currentTarget).get("email");
            join(async () => {
              try {
                toast((await subscribe(email)) ? t("saved") : t("invalid"));
              } catch {
                toast.error(t("invalid"));
              }
            });
          }}
        >
          <input
            aria-label={t("email")}
            required
            name="email"
            type="email"
            placeholder={t("email")}
          />
          <button
            aria-busy={joining}
            disabled={preview || joining}
            className="action app-working"
          >
            {t(joining ? "loading" : "newsletter")}
          </button>
        </form>
      ) : k === "video" ? (
        <video
          className="w-full"
          controls
          src={a.href || undefined}
          poster={a.desktop || undefined}
        />
      ) : ["text", "faq", "benefits", "testimonials"].includes(k) ? (
        content.map((x, i) =>
          k === "faq" ? (
            <details key={i}>
              <summary>{local(x.title, l)}</summary>
              <div>{local(x.description, l)}</div>
            </details>
          ) : (
            <div
              key={i}
              className="panel whitespace-pre-line"
              style={{
                background:
                  grocery && k === "benefits" && x.bg === "#f2ede5"
                    ? "#f7f5f6"
                    : x.bg,
                color: grocery && x.ink === "#153e32" ? "var(--text)" : x.ink,
                textAlign: x.align,
              }}
            >
              {k === "benefits" && (
                <BenefitIcon icon={x.benefitIcon} grocery={grocery} index={i} />
              )}
              <h3>{local(x.title, l)}</h3>
              <RichText value={local(x.description, l)} />
            </div>
          ),
        )
      ) : (
        <>
          {s.arrangement === "tabs" && (
            <div className="category-tabs">
              {[["", t(grocery ? "groceryAll" : "products")], ...tabs].map(
                ([id, name]) => (
                  <button
                    key={id}
                    aria-pressed={tab === id}
                    onClick={() => select(id)}
                  >
                    {name}
                  </button>
                ),
              )}
            </div>
          )}
          {grid(
            (k === "featured" && !products.length ? items : arranged).slice(
              0,
              k === "collection" ? 100 : c.sizes.desktop * 2,
            ),
          )}
        </>
      )}
    </div>
  );
}

function BenefitIcon({
  grocery,
  index,
  icon,
}: {
  grocery: boolean;
  index: number;
  icon: Section["slides"][number]["benefitIcon"];
}) {
  if (icon !== "Auto") {
    const Symbol = {
      supportIcon: Headset,
      qualityIcon: ShieldCheck,
      paymentIcon: CreditCard,
      deliveryIcon: Truck,
      secureIcon: LockKeyhole,
    }[icon];
    return <Symbol aria-hidden />;
  }
  const Icon = grocery
    ? ([Headset, ShieldCheck, CreditCard, Truck][index] ?? BadgeCheck)
    : BadgeCheck;
  return <Icon />;
}

export function CategoryArt({
  p,
  category = true,
}: {
  p?: Item;
  category?: boolean;
}) {
  const src = category ? p?.categoryImage || p?.images[0] : p?.brandLogo;
  return (
    <span className="category-art">
      {src && (
        <Image
          alt=""
          width={300}
          height={300}
          sizes="(max-width:640px) 100px, 200px"
          loading="lazy"
          src={src}
        />
      )}
      <Shapes size={22} />
    </span>
  );
}
