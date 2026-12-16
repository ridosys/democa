import { PublicStore, metadataFor } from "@/features/store/public";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return metadataFor("/wishlist");
}
export default function Page() {
  return <PublicStore page="/wishlist" />;
}
