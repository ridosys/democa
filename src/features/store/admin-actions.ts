"use server";
import { messageStates } from "./contact-message";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { uploadCloudinaryAsset } from "@/lib/cloudinary";
import {
  config,
  slug,
  amount,
  listingContent,
  emptyListing,
  path,
  local,
} from "./config";
import { authorize, saveConfig } from "./service";
import sharp from "sharp";

export async function saveDesign(
  input: unknown,
  revision: number,
  mode: "draft" | "publish" | "unpublish",
  backup?: unknown,
) {
  await authorize(...(mode === "draft" ? [] : ["SETTINGS_MANAGE" as const]));
  if (!input || Buffer.byteLength(JSON.stringify(input)) > 900000)
    return { error: "invalid" };
  const parsed = config.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].path.join(".") };
  if (mode !== "unpublish") {
    const store = await prisma.store.findUnique({
      where: { id: "main" },
      select: { draft: true, live: true },
    });
    const previous = config.safeParse(
      mode === "publish" ? store?.live : store?.draft,
    );
    if (parsed.data.tier !== (previous.data?.tier ?? "price1"))
      await authorize("PRODUCTS_VIEW", "PRODUCTS_MANAGE");
  }
  if (mode === "publish" && !local(parsed.data.name, "en"))
    return { error: "name" };
  if (
    new Set(parsed.data.pages.map((p) => p.slug)).size !==
    parsed.data.pages.length
  )
    return { error: "slug" };
  if (mode === "publish" && !parsed.data.maintenance) {
    const { delivery, pickup, methods } = parsed.data;
    if (!(
      (delivery && (methods.cod.enabled || methods.bank.enabled)) ||
      (pickup && (methods.pickup.enabled || methods.bank.enabled))
    ))
      return { error: "payments" };
  }
  try {
    if (
      backup !== undefined &&
      (mode !== "draft" || Buffer.byteLength(JSON.stringify(backup)) > 900000)
    )
      return { error: "invalid" };
    const version = await saveConfig(
      parsed.data,
      z.number().int().nonnegative().parse(revision),
      z.enum(["draft", "publish", "unpublish"]).parse(mode),
      backup === undefined ? undefined : config.parse(backup),
    );
    revalidatePath("/", "layout");
    return { version };
  } catch {
    return { error: "conflict" };
  }
}
export async function uploadImage(form: FormData) {
  await authorize();
  const file = form.get("image");
  if (
    !(file instanceof File) ||
    file.size > 2097152 ||
    !["image/webp", "image/jpeg", "image/png"].includes(file.type)
  )
    return null;
  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const source = sharp(bytes, { limitInputPixels: 24000000 });
    const info = await source.metadata();
    if (file.type !== "image/" + info.format || (info.pages ?? 1) > 1)
      return null;
    const data = await source
      .rotate()
      .resize({
        width: 2400,
        height: 2400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 86 })
      .toBuffer();
    return (
      await uploadCloudinaryAsset(
        "data:image/webp;base64," + data.toString("base64"),
        { folder: "storefront" },
      )
    ).secureUrl;
  } catch {
    return null;
  }
}
const date = z.coerce.date().nullable();
const id = z.string().min(1).max(120);
const listing = z.object({
  slug,
  visible: z.boolean(),
  featured: z.boolean(),
  starts: date,
  ends: date,
  price: amount.positive().nullable(),
  compare: amount.nullable(),
  content: listingContent,
});
export async function saveListing(productId: string, input: unknown) {
  await authorize("PRODUCTS_MANAGE", "PRODUCTS_VIEW");
  const data = listing.parse(input);
  if (data.starts && data.ends && data.starts >= data.ends)
    throw Error("dates");
  await prisma.storeListing.upsert({
    where: { productId: id.parse(productId) },
    create: { productId, ...data },
    update: data,
  });
  revalidatePath(path + "/products");
}
export async function publishProducts(ids: string[], show: boolean) {
  await authorize("PRODUCTS_MANAGE", "PRODUCTS_VIEW");
  const rows = await prisma.product.findMany({
    where: { id: { in: z.array(id).max(100).parse(ids) } },
    select: { id: true, slug: true },
  });
  const visible = z.boolean().parse(show);
  await prisma.$transaction(
    rows.map((p) =>
      prisma.storeListing.upsert({
        where: { productId: p.id },
        create: {
          productId: p.id,
          slug: slug.parse(p.slug),
          content: emptyListing,
          visible,
        },
        update: { visible },
      }),
    ),
  );
  revalidatePath(path + "/products");
}
export async function saveCoupon(input: unknown) {
  await authorize("PRODUCTS_MANAGE", "PRODUCTS_VIEW");
  const limit = z.number().int().positive().nullable();
  const data = z
    .object({
      code: z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z0-9_-]{2,40}$/),
      active: z.boolean(),
      kind: z.enum(["percentage", "fixed", "shipping"]),
      value: amount,
      minimum: amount,
      starts: date,
      ends: date,
      maximum: limit,
      perBuyer: limit,
      productId: id.nullable(),
      categoryId: id.nullable(),
    })
    .parse(input);
  if (data.starts && data.ends && data.starts >= data.ends)
    throw Error("dates");
  if (data.kind === "percentage" && data.value > 100) throw Error("percentage");
  await prisma.storeCoupon.upsert({
    where: { code: data.code },
    create: data,
    update: data,
  });
  revalidatePath(path + "/discounts");
}

export async function fulfill(orderId: string, next: string) {
  await authorize(
    "ORDERS_VIEW",
    "ORDERS_MANAGE",
    ...(next === "RETURNED" ? ["RETURNS_MANAGE" as const] : []),
  );
  const { changeStage } = await import("./transactions");
  await changeStage(
    id.parse(orderId),
    z
      .enum([
        "CONFIRMED",
        "PREPARING",
        "SHIPPED",
        "DELIVERED",
        "CANCELLED",
        "RETURNED",
      ])
      .parse(next),
  );
  revalidatePath(path + "/orders");
}
export async function shippingDetails(orderId: string, input: unknown) {
  await authorize("ORDERS_VIEW", "ORDERS_MANAGE");
  const value = z.string().trim().max(180);
  const { carrier, tracking, address, extra, postal, instructions } = z
    .object({
      carrier: value,
      tracking: value,
      address: value,
      extra: value,
      postal: value,
      instructions: value,
    })
    .parse(input);
  const { lockOrder } = await import("./transactions");
  await prisma.$transaction(async (tx) => {
    const w = await lockOrder(tx, id.parse(orderId));
    if (["CANCELLED", "DELIVERED", "RETURNED"].includes(w.stage)) throw Error();
    const old = w.address as Record<string, string>;
    await tx.webOrder.update({
      where: { orderId },
      data: {
        carrier,
        tracking,
        address: { ...old, address, extra, postal, instructions },
      },
    });
  });
  revalidatePath(path + "/orders");
}
export async function invoiceOnline(orderId: string) {
  await authorize(
    "ORDERS_VIEW",
    "ORDERS_MANAGE",
    "INVOICES_VIEW",
    "INVOICES_MANAGE",
  );
  const { getOrCreateInvoiceForOrder } =
    await import("@/features/invoices/actions");
  const { getLocale } = await import("@/i18n/server");
  const locale = await getLocale();
  if (
    !(await prisma.webOrder.findUnique({
      where: { orderId: id.parse(orderId) },
    }))
  )
    throw Error();
  const result = await getOrCreateInvoiceForOrder(orderId, {
    language: locale === "ar" ? "AR" : locale === "fr" ? "FR" : "EN",
    payments: [],
    redirect: false,
  });
  if (result.error) throw Error();
  revalidatePath(path + "/orders");
}

export async function orderProducts() {
  await authorize("ORDERS_VIEW", "ORDERS_MANAGE", "PRODUCTS_VIEW");
  const { catalog } = await import("./service");
  const { getLocale } = await import("@/i18n/server");
  const store = await prisma.store.findUniqueOrThrow({
    where: { id: "main" },
    select: { live: true },
  });
  return (await catalog(config.parse(store.live), await getLocale())).map(
    ({ id, title, price, groups, available }) => ({
      id,
      title,
      price,
      groups,
      available,
    }),
  );
}

export async function editOnlineItems(input: unknown) {
  await authorize("ORDERS_VIEW", "ORDERS_MANAGE", "PRODUCTS_VIEW");
  const { reviseOrder } = await import("./transactions");
  const { getLocale } = await import("@/i18n/server");
  try {
    const result = await reviseOrder(input, await getLocale());
    if (result.saved) {
      revalidatePath(path + "/orders");
      revalidatePath("/dashboard/orders");
      revalidatePath("/dashboard/inventory");
      revalidatePath("/dashboard/products");
    }
    return result;
  } catch (error) {
    return {
      error:
        error instanceof Error && error.message === "changed"
          ? "orderChanged"
          : "editUnavailable",
    };
  }
}

export async function payOnlineOrder(input: unknown) {
  await authorize(
    "ORDERS_VIEW",
    "ORDERS_MANAGE",
    "INVOICES_VIEW",
    "INVOICES_MANAGE",
  );
  const data = z
    .object({
      orderId: id,
      version: z.iso.datetime(),
      invoiceId: id.nullable(),
      expectedPaid: z.string().regex(/^\d+\.\d{2}$/),
      amount: z.string().regex(/^\d{1,8}(\.\d{1,2})?$/),
      method: z.enum(["CASH", "BANK_TRANSFER", "BANK_CARD", "OTHER"]),
    })
    .parse(input);
  const { getOrCreateInvoiceForOrder, recordPayment } =
    await import("@/features/invoices/actions");
  const { getLocale, getDictionary } = await import("@/i18n/server");
  const [locale, t, w] = await Promise.all([
    getLocale(),
    getDictionary(),
    prisma.webOrder.findUniqueOrThrow({
      where: { orderId: data.orderId },
      select: {
        stage: true,
        order: {
          select: {
            updatedAt: true,
            total: true,
            invoice: { select: { id: true, total: true, paidAmount: true } },
          },
        },
      },
    }),
  ]);
  const invoice = w.order.invoice;
  const payment = { method: data.method, amount: Number(data.amount) };
  if (
    !["CONFIRMED", "PREPARING", "SHIPPED", "DELIVERED"].includes(w.stage) ||
    w.order.updatedAt.toISOString() !== data.version ||
    (invoice?.id ?? null) !== data.invoiceId ||
    (invoice?.paidAmount.toFixed(2) ?? "0.00") !== data.expectedPaid
  )
    return { error: t.invoices.paymentError };
  const remaining = invoice
    ? invoice.total.minus(invoice.paidAmount)
    : w.order.total;
  if (!payment.amount || remaining.lt(data.amount))
    return { error: t.invoices.invalidAmountError };
  const result = invoice
    ? await recordPayment(invoice.id, {
        ...payment,
        expectedPaid: data.expectedPaid,
      })
    : await getOrCreateInvoiceForOrder(data.orderId, {
        language: locale === "ar" ? "AR" : locale === "fr" ? "FR" : "EN",
        payments: [payment],
        expectedOrderVersion: data.version,
        redirect: false,
      });
  revalidatePath(path + "/orders");
  return { error: result.error };
}

export async function changeMessageStatus(input:unknown) {
  await authorize();
  const {id, previous, status}=z.object({
    id:z.cuid(), previous:z.enum(messageStates),status:z.enum(messageStates),
  }).parse(input);
  const changed=await prisma.storeMessage.updateMany({where:{id,status:previous},data:{status}});
  revalidatePath(path,"layout");
  return changed.count===1;
}
