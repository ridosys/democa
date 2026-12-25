import { getDictionary, getLocale } from "@/i18n/server";
import { tabs, type Tab } from "@/features/store/config";
import { translator } from "@/features/store/labels";
import { allowed, storeAccess } from "@/features/store/store-access";
import { StoreTabs } from "@/features/store/store-tabs";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const can = await storeAccess();
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const t = translator(locale);
  const labels: Partial<Record<Tab, string>> = {};
  for (const tab of tabs) {
    if (allowed(tab, can)) labels[tab] = t(tab);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">
        {dictionary.settings.business.features.ECOMMERCE.label}
      </h1>
      <StoreTabs labels={labels} />
      <div>{children}</div>
    </div>
  );
}
