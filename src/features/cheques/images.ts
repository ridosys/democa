import sharp from "sharp";
import "@/lib/cloudinary";
import { v2 as cloud } from "cloudinary";

export async function imageData(file: FormDataEntryValue | null) {
  if (
    !(file instanceof File) ||
    file.size > 4500000 ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type)
  )
    throw Error();
  const bytes = await file.arrayBuffer();
  const img = sharp(Buffer.from(bytes), { limitInputPixels: 24000000 });
  if (!["jpeg", "png", "webp"].includes((await img.metadata()).format ?? ""))
    throw Error();
  const url =
    "data:image/jpeg;base64," +
    (
      await img
        .rotate()
        .resize({ width: 2200, withoutEnlargement: true })
        .jpeg({ quality: 90 })
        .toBuffer()
    ).toString("base64");
  return url;
}

export async function uploadImage(url: string) {
  const result = await cloud.uploader.upload(url, {
    type: "authenticated",
    resource_type: "image",
    folder: "cheques",
    overwrite: false,
  });
  return result.public_id;
}

export async function removeImage(asset: string) {
  await cloud.uploader.destroy(asset, { type: "authenticated" });
}
