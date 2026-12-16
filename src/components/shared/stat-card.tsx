import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatCard({
  title,
  value,
  icon: Icon,
  variant = "default",
  formatValue,
  locale = "ar",
  href,
}: {
  title: string;
  value: number;
  icon: LucideIcon;
  variant?: "default" | "warning" | "balance";
  formatValue?: (value: number) => string;
  locale?: string;
  /** When set, the whole card becomes a link to this path. */
  href?: string;
}) {
  const isWarning = variant === "warning" && value > 0;
  const isNegativeBalance = variant === "balance" && value < 0;
  const isPositiveBalance = variant === "balance" && value > 0;

  const card = (
    <Card
      className={cn(
        "metric h-full min-w-0 gap-3 transition-colors",
        href && "hover:bg-primary/5 hover:ring-primary/40",
      )}
    >
      <CardContent className="relative flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-2">
          <p className="pe-8 text-[13px] font-medium text-muted-foreground">{title}</p>
          <p
            className={cn(
              "text-2xl font-semibold tabular-nums ltr:tracking-tight [overflow-wrap:anywhere]",
              (isWarning || isNegativeBalance) && "text-destructive",
              isPositiveBalance && "text-success",
            )}
          >
            {formatValue ? formatValue(value) : value.toLocaleString(locale)}
          </p>
        </div>
        <div
          className={cn(
            "absolute end-4 -top-1 flex size-7 items-center justify-center rounded-lg",
            isWarning || isNegativeBalance
              ? "bg-destructive/10 text-destructive ring-destructive/15"
              : isPositiveBalance
                ? "bg-emerald-500/10 text-emerald-600 ring-emerald-500/15 dark:text-emerald-400"
                : "bg-primary/10 text-primary ring-primary/15",
          )}
        >
          <Icon className="size-4" />
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        {card}
      </Link>
    );
  }

  return card;
}
