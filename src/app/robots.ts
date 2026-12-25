import { getRequestOrigin } from "@/lib/request-origin";
import { liveStore } from "@/features/store/service";
export const dynamic = "force-dynamic";
export default async function robots() {
  const store = await liveStore();
  return {
    rules: {
      userAgent: "*",
      disallow:
        store && !store.maintenance
          ? [
              "/dashboard",
              "/caisse",
              "/login",
              "/choose",
              "/api/",
              "/checkout",
              "/account",
              "/cart",
              "/track-order",
              "/order",
              "/wishlist",
            ]
          : ["/"],
    },
    sitemap: (await getRequestOrigin()) + "/sitemap.xml",
  };
}
