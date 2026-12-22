import {
  ShoppingBasket,
  BriefcaseBusiness,
  Coffee,
  PanelsTopLeft,
  QrCode,
  ReceiptText,
  SlidersHorizontal,
  Store,
  Users,
  ConciergeBell,
} from "lucide-react";
import type { BusinessTypeRow } from "../queries";
import type { FeatureKey } from "@/lib/feature-catalog";
import type { Dictionary } from "@/i18n/dictionaries";

export const featureIcons = {
  OPEN_ORDERS: ShoppingBasket,
  TABLES: PanelsTopLeft,
  PRODUCT_OPTIONS: SlidersHorizontal,
  QR_ORDERING: QrCode,
  RETAIL_CAISSE: ReceiptText,
  CAFE_CAISSE: ReceiptText,
  CUSTOMERS: Users,
  CHEQUES: ReceiptText,
  ECOMMERCE: Store,
  WAITERS: ConciergeBell,
} satisfies Record<FeatureKey, typeof Store>;

export function typePresentation(
  type: BusinessTypeRow,
  preset: Record<FeatureKey, boolean>,
  labels: Dictionary["settings"]["business"],
) {
  const cafe = preset?.CAFE_CAISSE && !preset?.RETAIL_CAISSE;
  const retail = preset?.RETAIL_CAISSE && !preset?.CAFE_CAISSE;
  // Localize only unchanged built-in names. Custom names always come from the database.
  const defaultName = type.isSystem && type.name.toUpperCase() === type.key;
  const translations: Record<string, string> = labels.builtInNames;
  const title =
    defaultName && Object.hasOwn(translations, type.key)
      ? translations[type.key]
      : type.name;
  return {
    title,
    Icon: cafe ? Coffee : retail ? Store : BriefcaseBusiness,
    tone: cafe
      ? "bg-orange-100 text-amber-900 dark:bg-orange-950 dark:text-orange-200"
      : "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-200",
  };
}
