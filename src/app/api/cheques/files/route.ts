import { parseScan } from "@/features/cheques/ocr";
import { chequePrompt } from "@/features/cheques/ocr-prompt";
import { rules } from "@/features/cheques/config";
import "@/lib/cloudinary";
import { v2 as cloud } from "cloudinary";
import { imageData, uploadImage, removeImage } from "@/features/cheques/images";
import { z } from "zod";
import { access } from "@/features/cheques/access";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

export async function GET(req: Request) {
  if (!(await access())) return new Response(null, { status: 403 });
  const id = new URL(req.url).searchParams.get("id") || "";
  const doc = await prisma.chequeAttachment.findUnique({ where: { id } });
  if (!doc) return new Response(null, { status: 404 });
  const url = cloud.url(doc.asset, {
    resource_type: "image",
    type: "authenticated",
    sign_url: true,
    secure: true,
    format: "jpg",
    ...(new URL(req.url).searchParams.get("thumb") === "1"
      ? { width: 240, height: 120, crop: "limit" }
      : {}),
  });
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) return new Response(null, { status: 502 });
  return new Response(res.body, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "Content-Disposition": 'inline; filename="cheque.jpg"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export async function POST(req: Request) {
  const user = await access();
  if (!user?.manage || req.headers.get("origin") !== new URL(req.url).origin)
    return new Response(null, { status: 403 });
  if (Number(req.headers.get("content-length") || Infinity) > 4500000)
    return new Response(null, { status: 413 });
  let stage: "image" | "scan" | "storage" = "image";
  try {
    const data = await req.formData();
    const scanning = data.get("kind") === "scan";
    if (scanning && !(await rules()).ocr)
      return new Response(null, { status: 403 });
    if (scanning && !process.env.DEEPSEEK_API_KEY)
      return new Response(null, { status: 503 });
    const file = data.get("file");
    const url = await imageData(file);
    if (scanning) {
      stage = "scan";
      const res = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + process.env.DEEPSEEK_API_KEY,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          model: "deepseek-flash",
          temperature: 0,
          thinking: { type: "disabled" },
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: chequePrompt,
                },
                { type: "image_url", image_url: { url } },
              ],
            },
          ],
        }),
      });
      if (!res.ok) {
        console.warn("Cheque OCR provider HTTP status", res.status);
        return new Response(null, { status: res.status === 429 ? 429 : 502 });
      }
      const reply = await res.json().catch(() => null);
      const scan = parseScan(reply?.choices?.[0]?.message?.content);
      if ("error" in scan) {
        console.warn("Cheque OCR invalid response", scan.error);
        return Response.json({ error: "scanInvalid" }, { status: 422 });
      }
      const values = scan.data;
      if (scan.rejected.length) {
        console.warn("Cheque OCR rejected fields", scan.rejected);
      }
      if (
        !values.warnings.length &&
        Object.entries(values).every(
          ([key, value]) =>
            key === "confidence" || key === "warnings" || value === null,
        )
      )
        return new Response(null, { status: 422 });
      return Response.json(
        { ...values, rejected: scan.rejected },
        {
          headers: { "Cache-Control": "no-store" },
        },
      );
    }
    const kind = z
      .enum(["front", "back", "receipt", "rejection"])
      .parse(data.get("kind"));
    const id = z.string().min(1).parse(data.get("id"));
    stage = "storage";
    await prisma.cheque.findUniqueOrThrow({
      where: { id },
      select: { id: true },
    });
    const asset = await uploadImage(url);
    try {
      await prisma.chequeAttachment.create({
        data: { chequeId: id, kind, asset, actorId: user.id },
      });
    } catch (e) {
      await removeImage(asset);
      throw e;
    }
    revalidatePath("/dashboard/cheques/" + id);
    revalidatePath("/dashboard/cheques");
    return Response.json({ ok: true });
  } catch (error) {
    if (stage === "scan") {
      const timeout = error instanceof Error && error.name === "TimeoutError";
      console.warn(
        "Cheque OCR request failed",
        timeout ? "timeout" : "upstream",
      );
      return new Response(null, { status: timeout ? 504 : 502 });
    }
    return new Response(null, { status: stage === "image" ? 400 : 502 });
  }
}
