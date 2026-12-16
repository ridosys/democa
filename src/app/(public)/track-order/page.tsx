import { PublicStore, metadataFor } from "@/features/store/public";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return metadataFor("/track-order");
}
export default function Page() {
  return <PublicStore page="/track-order" />;
}
