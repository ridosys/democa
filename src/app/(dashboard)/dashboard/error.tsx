"use client";
import { RefreshCw } from "lucide-react";
import { useLocale } from "@/i18n/locale-provider";
import { errorCopy } from "@/i18n/error-copy";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";

export default function DashboardError({ unstable_retry }: { unstable_retry: () => void }) {
  const { locale } = useLocale();
  const [title, message, retry] = errorCopy[locale];
  return <div role="alert"><EmptyState title={title} description={message}
    action={<Button onClick={unstable_retry}><RefreshCw />{retry}</Button>} /></div>;
}
