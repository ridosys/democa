import { shopper } from "./shopper";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import type { Metadata } from "next";
import { getLocale } from "@/i18n/server";
import { hasFeature } from "@/lib/features";
import { getRequestOrigin } from "@/lib/request-origin";
import { pageAvailable, storefrontPages } from "./page-settings";
import { local } from "./config";
import { catalog, liveStore, bestIds } from "./service";
import { Shop } from "./shop";
import { translator } from "./labels";

const context = cache(async () => {
  const [c, l] = await Promise.all([liveStore(), getLocale()]);
  const items = c && !c.maintenance ? await catalog(c, l) : [];
  return { c, l, items };
});
const privatePages = [
  "checkout",
  "account",
  "cart",
  "wishlist",
  "order-confirmation",
  "track-order",
];
export async function metadataFor(page: string): Promise<Metadata> {
  const { c, l, items } = await context();
  if (!c || c.maintenance || !pageAvailable(c, page))
    return { robots: { index: false, follow: false } };
  const [kind, slug] = page.slice(1).split("/");
  const item =
    kind === "products" ? items.find((x) => x.slug === slug) : undefined;
  const content = c.pages.find(
    (x) => x.slug === (kind === "pages" ? slug : kind),
  );
  const category = items.find((x) => x.categorySlug === slug)?.category;
  const brand = items.find((x) => x.brandSlug === slug)?.brand;
  const title =
    item?.title ||
    local(content?.title, l) ||
    (kind === "categories" && category) ||
    (kind === "brands" && brand) ||
    (kind &&
      !slug &&
      translator(l)(
        kind === "track-order"
          ? "track"
          : kind === "account"
            ? "profile"
            : kind,
      )) ||
    local(c.seoTitle, l) ||
    local(c.name, l);
  const description =
    (kind === "categories" && category ? category + " · " : "") +
    (item?.seo ||
      item?.description ||
      local(content?.seo, l) ||
      local(c.seoDescription, l) ||
      local(c.description, l));
  const images = item?.images.length ? item.images : c.share ? [c.share] : [];
  return {
    title,
    description,
    robots: {
      index: !privatePages.includes(kind),
      follow: !privatePages.includes(kind),
    },
    icons: c.favicon ? { icon: c.favicon } : undefined,
    alternates: { canonical: (await getRequestOrigin()) + page },
    openGraph: { title, description, images, locale: l },
  };
}
export async function PublicStore({
  page,
  query = "",
}: {
  page: string;
  query?: string;
}) {
  if (!(await hasFeature("ECOMMERCE"))) redirect("/dashboard");
  const { c, l, items } = await context();
  if (!c) notFound();
  if (page === "/account" && !c.flags.account) notFound();
  if (c.maintenance)
    return (
      <main className="grid min-h-screen place-items-center p-10">
        <h1>{local(c.message, l) || translator(l)("maintenance")}</h1>
      </main>
    );
  const [kind, slug] = page.slice(1).split("/"),
    p = kind === "products" && slug ? items.find((x) => x.slug === slug) : null;
  if (
    (kind === "products" && slug && !p) ||
    (kind === "categories" &&
      slug &&
      !items.some((x) => x.categorySlug === slug)) ||
    (kind === "brands" && slug && !items.some((x) => x.brandSlug === slug)) ||
    !pageAvailable(c, page)
  )
    notFound();
  const structured = p
    ? {
        "@context": "https://schema.org",
        "@type": "Product",
        name: p.title,
        brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
        description: p.description,
        image: p.images,
        offers: {
          "@type": "Offer",
          url: (await getRequestOrigin()) + page,
          price: p.price,
          priceCurrency: "MAD",
          availability:
            "https://schema.org/" + (p.available ? "InStock" : "OutOfStock"),
        },
      }
    : null;
  return (
    <>
      {structured && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <Shop
        customer={
          c.flags.account && ["account", "checkout"].includes(kind)
            ? await shopper(kind === "account")
            : null
        }
        c={{
          ...storefrontPages({
            ...c,
            sections: c.sections.filter((s) => s.visible),
          }),
          tier: "custom",
          methods: {
            ...c.methods,
            ...Object.fromEntries(
              Object.entries(c.methods)
                .filter(([, m]) => !m.enabled)
                .map(([key]) => [
                  key,
                  { enabled: false, instructions: { en: "", ar: "", fr: "" } },
                ]),
            ),
          },
        }}
        page={page}
        items={items}
        l={l}
        best={
          page === "/" &&
          c.sections.some(
            (section) => section.visible && section.kind === "best",
          )
            ? await bestIds()
            : []
        }
        query={query}
      />
    </>
  );
}
