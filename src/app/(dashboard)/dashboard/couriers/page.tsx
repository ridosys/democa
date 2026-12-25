import { CourierList } from "@/features/store/couriers";
import { requirePageAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

export default async function CouriersPage() {
  await requirePageAccess("ORDERS_MANAGE");
  const couriers = await prisma.courier.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      phone: true,
      email: true,
      address: true,
      notes: true,
      accessKey: true,
    },
  });
  return <CourierList couriers={couriers} showHeader />;
}
