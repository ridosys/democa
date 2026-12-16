import { PublicStore, metadataFor } from "@/features/store/public";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return metadataFor("/products");
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <PublicStore
      page="/products"
      query={String((await searchParams).q || "").slice(0, 120)}
    />
  );
}
