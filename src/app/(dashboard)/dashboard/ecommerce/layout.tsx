import { prisma } from "@/lib/prisma";
import { getDictionary, getLocale } from "@/i18n/server";
import { tabs, type Tab } from "@/features/store/config";
import { translator } from "@/features/store/labels";
import { allowed, storeAccess } from "@/features/store/store-access";
import { StoreTabs } from "@/features/store/store-tabs";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const can = await storeAccess();
  const [dictionary, locale] = await Promise.all([
    getDictionary(),
    getLocale(),
  ]);
  const t = translator(locale);
  const labels: Partial<Record<Tab, string>> = {};
  for (const tab of tabs) {
    if (allowed(tab, can)) labels[tab] = t(tab);
  }

  let unread = 0;
  if (labels.inbox) {
    try {
      unread = await prisma.storeMessage.count({ where: { status: "UNREAD" } });
    } catch (error) {
      // Keep existing tabs usable while the inbox migration is pending.
      if (!(error instanceof Error && "code" in error && error.code === "P2021"))
        throw error;
      delete labels.inbox;
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">
        {dictionary.settings.business.features.ECOMMERCE.label}
      </h1>
      <StoreTabs labels={labels} unread={unread} />
      <div>{children}</div>
    </div>
  );
}
