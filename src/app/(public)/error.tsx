"use client";
import { useLocale } from "@/i18n/locale-provider";
import { translator } from "@/features/store/labels";
export default function StoreError({
  unstable_retry,
}: {
  unstable_retry: () => void;
}) {
  const { locale } = useLocale(),
    t = translator(locale);
  return (
    <main role="alert" className="shop-failure">
      <h1 className="text-xl font-bold">{t("inactive")}</h1>
      <button onClick={unstable_retry}>{t("retry")}</button>
    </main>
  );
}
