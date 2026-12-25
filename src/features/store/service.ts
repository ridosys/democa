import "server-only";
import { listingPrice } from "./listing-price";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { hasFeature } from "@/lib/features";
import { auth } from "@/lib/auth";
import { getEffectivePermissions, hasPermission } from "@/lib/permissions";
import type { PermissionKey, Prisma } from "@/generated/prisma/client";
import { config, listingContent, local, type Config } from "./config";
import type { Locale } from "@/i18n/config";

export async function canManageListings() {
  if (!(await hasFeature("ECOMMERCE"))) return false;
  const session = await auth();
  if (!session?.user) return false;
  const access = await getEffectivePermissions(session.user.id);
  return (
    access === "full" ||
    (access.has("ECOMMERCE_VIEW") &&
      access.has("ECOMMERCE_MANAGE") &&
      access.has("PRODUCTS_VIEW") &&
      access.has("PRODUCTS_MANAGE"))
  );
}

export async function authorize(...required: PermissionKey[]) {
  if (!(await hasFeature("ECOMMERCE"))) throw Error("disabled");
  for (const permission of [
    "ECOMMERCE_VIEW",
    "ECOMMERCE_MANAGE",
    ...required,
  ] as const)
    if (!(await hasPermission(permission))) throw Error("forbidden");
}
export const liveStore = cache(async () => {
  if (!(await hasFeature("ECOMMERCE"))) return null;
  const row = await prisma.store.findUnique({
    where: { id: "main" },
    select: { published: true, live: true },
  });
  return row?.published && row.live ? config.parse(row.live) : null;
});

export function visible(now: Date): Prisma.StoreListingWhereInput {
  return {
    visible: true,
    product: { status: "ACTIVE" },
    AND: [
      { OR: [{ starts: null }, { starts: { lte: now } }] },
      { OR: [{ ends: null }, { ends: { gt: now } }] },
    ],
  };
}
export const projection = {
  productId: true,
  slug: true,
  content: true,
  price: true,
  compare: true,
  featured: true,
  product: {
    select: {
      name: true,
      description: true,
      quantity: true,
      price1: true,
      price2: true,
      price3: true,
      createdAt: true,
      category: {
        select: {
          id: true,
          slug: true,
          name: true,
          imageSecureUrl: true,
          parent: { select: { slug: true } },
        },
      },
      brand: { select: { slug: true, name: true, logoUrl: true } },
      images: {
        orderBy: { position: "asc" },
        select: { secureUrl: true },
        take: 12,
      },
      optionGroups: {
        orderBy: { position: "asc" },
        select: {
          name: true,
          isRequired: true,
          allowMultiple: true,
          options: {
            where: { isActive: true },
            orderBy: { position: "asc" },
            select: { id: true, name: true, priceAdjustment: true },
          },
        },
      },
    },
  },
} satisfies Prisma.StoreListingSelect;
export type Listing = Prisma.StoreListingGetPayload<{
  select: typeof projection;
}>;
export function project(row: Listing, c: Config, l: Locale) {
  const p = row.product,
    v = listingContent.parse(row.content);
  const price = listingPrice(c.tier, p, row.price)?.toDecimalPlaces(2);
  if (!price || price.lte(0)) return null;
  return {
    id: row.productId,
    slug: row.slug,
    title: local(v.title, l) || p.name,
    description: local(v.description, l) || p.description || "",
    seo: local(v.seo, l),
    specs: local(v.specs, l),
    packaging: local(v.packaging, l),
    brandLogo: p.brand?.logoUrl?.startsWith("https://res.cloudinary.com/") ? p.brand.logoUrl : undefined,
    related: v.related,
    images: v.gallery.length ? v.gallery : p.images.map((x) => x.secureUrl),
    categoryImage: p.category.imageSecureUrl,
    parentSlug: p.category.parent?.slug,
    category: p.category.name,
    categorySlug: p.category.slug,
    brand: p.brand?.name,
    brandSlug: p.brand?.slug,
    price: price.toDecimalPlaces(2).toNumber(),
    compare: Number(row.compare),
    stock: c.flags.stock
      ? Math.max(0, Math.floor(Number(p.quantity)))
      : undefined,
    available: p.quantity.gte(1),
    featured: row.featured,
    recent: Date.now() - p.createdAt.getTime() < 30 * 86400000,
    groups: p.optionGroups.map((g) => ({
      ...g,
      options: g.options.map((o) => ({
        id: o.id,
        name: o.name,
        extra: Number(o.priceAdjustment),
      })),
    })),
  };
}
export type Item = NonNullable<ReturnType<typeof project>>;
export const catalog = cache(async (c: Config, l: Locale) => {
  const rows = await prisma.storeListing.findMany({
    where: visible(new Date()),
    select: projection,
    orderBy: [{ product: { createdAt: "desc" } }, { productId: "asc" }],
  });
  return rows.map((r) => project(r, c, l)).filter((p): p is Item => !!p);
});
export async function bestIds() {
  const rows = await prisma.orderItem.groupBy({
    by: ["productId"],
    where: { order: { source: "ECOMMERCE", status: "COMPLETED" } },
    _sum: { quantity: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 12,
  });
  return rows.map((r) => r.productId);
}
export async function saveConfig(
  c: Config,
  revision: number,
  mode: "draft" | "publish" | "unpublish",
  backup?: Config,
) {
  return prisma.$transaction(async (tx) => {
    await tx.store.upsert({
      where: { id: "main" },
      create: { draft: c },
      update: {},
    });
    const publish = mode === "publish";
    const updated = await tx.store.updateMany({
      where: { id: "main", revision },
      data: {
        revision: { increment: 1 },
        ...(mode === "unpublish" ? { published: false } : { draft: c }),
        ...(publish ? { live: c, published: true } : {}),
      },
    });
    if (!updated.count) throw Error("conflict");
    if (backup && mode === "draft")
      await tx.storeRevision.create({
        data: { storeId: "main", config: backup },
      });
    if (publish)
      await tx.storeRevision.create({ data: { storeId: "main", config: c } });
    return revision + 1;
  });
}
