import type { MetadataRoute } from "next";
import { liveStore, catalog } from "@/features/store/service";
import { getRequestOrigin } from "@/lib/request-origin";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const c = await liveStore();
  if (!c || c.maintenance) return [];
  const origin = await getRequestOrigin(),
    items = await catalog(c, "fr");
  const paths = new Set([
    "/",
    "/products",
    "/about",
    "/contact",
    "/faq",
    ...items.flatMap((p) => [
      "/products/" + p.slug,
      "/categories/" + p.categorySlug,
      ...(p.brandSlug ? ["/brands/" + p.brandSlug] : []),
    ]),
    ...c.pages.map((x) => "/pages/" + x.slug),
  ]);
  return [...paths].map((path) => ({ url: new URL(path, origin).href }));
}
