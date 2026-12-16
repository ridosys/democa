import "server-only";
import { prisma } from "@/lib/prisma";
import { withDbRetry } from "@/lib/db-retry";
import { getOutstandingInvoicesSummary } from "@/features/invoices/queries";
import { getCustomersOwingSummary } from "@/features/customers/queries";

// The sidebar needs counts only, not the full dashboard's financial summaries.
export async function getSidebarCounts() {
  const [counts] = await withDbRetry(() =>
    prisma.$queryRaw<
      { pendingOrders: bigint; lowStockCount: bigint; unpaidInvoices: bigint }[]
    >`
      SELECT
        (SELECT COUNT(*) FROM "Order" WHERE status = 'PENDING') AS "pendingOrders",
        (SELECT COUNT(*) FROM "Product" WHERE quantity <= "minStockLevel") AS "lowStockCount",
        (SELECT COUNT(*) FROM "Invoice" WHERE "paymentStatus" IN ('UNPAID', 'PARTIALLY_PAID')) AS "unpaidInvoices"
    `,
  );
  return {
    pendingOrders: Number(counts.pendingOrders),
    lowStockCount: Number(counts.lowStockCount),
    unpaidInvoicesCount: Number(counts.unpaidInvoices),
  };
}

export async function getDashboardStats() {
  const [
    totalProducts,
    totalCustomers,
    pendingOrders,
    activeOrders,
    lowStockRows,
    outstanding,
    owingSummary,
    inventoryPurchaseValueRows,
  ] = await withDbRetry(() =>
    Promise.all([
      prisma.product.count({ where: {} }),
      prisma.customer.count({ where: {} }),
      prisma.order.count({ where: { status: "PENDING" } }),
      prisma.order.count({
        where: { status: { in: ["PENDING", "PROCESSING"] } },
      }),
      prisma.$queryRaw<
        { count: bigint }[]
      >`SELECT COUNT(*)::bigint AS count FROM public."Product" WHERE quantity <= "minStockLevel"`,
      getOutstandingInvoicesSummary(),
      getCustomersOwingSummary(),
      prisma.$queryRaw<
        { total: string | null }[]
      >`SELECT SUM(quantity * "purchasePrice")::numeric AS total FROM public."Product"`,
    ]),
  );

  return {
    totalProducts,
    totalCustomers,
    pendingOrders,
    activeOrders,
    lowStockCount: Number(lowStockRows[0]?.count ?? 0),
    unpaidInvoicesCount: outstanding.count,
    totalOwedByCustomers: owingSummary.totalOwed,
    totalInventoryPurchaseValue: Number(
      inventoryPurchaseValueRows[0]?.total ?? 0,
    ),
  };
}
