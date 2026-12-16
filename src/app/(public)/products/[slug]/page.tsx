import { PublicStore, metadataFor } from "@/features/store/public";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  return metadataFor("/products/" + (await params).slug);
}
export default async function Page({ params }: Props) {
  return <PublicStore page={"/products/" + (await params).slug} />;
}
