"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import { TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { TrendPoint } from "@/features/dashboard/analytics-queries";
import { formatCurrency } from "@/lib/currency";
import { useLocale } from "@/i18n/locale-provider";

export function RevenueTrendChart({ data }: { data: TrendPoint[] }) {
  const { locale, t } = useLocale();
  const [hidden, setHidden] = useState({ sales: false, purchases: false });
  const hasData = data.some((d) => d.sales > 0 || d.purchases > 0);

  const chartConfig = {
    sales: { label: t.dashboard.sales, color: "var(--chart-1)" },
    purchases: { label: t.dashboard.purchases, color: "var(--chart-4)" },
  } satisfies ChartConfig;

  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="size-4 text-muted-foreground" />
          {t.dashboard.revenueVsPurchases}
        </CardTitle>
        {hasData && <div className="flex flex-wrap gap-2">
          {(["sales","purchases"] as const).map(key => (
            <button type="button" key={key} aria-pressed={!hidden[key]}
              disabled={!hidden[key] && hidden[key === "sales" ? "purchases" : "sales"]}
              className="flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs aria-pressed:bg-muted aria-[pressed=false]:line-through"
              onClick={() => setHidden({...hidden,[key]:!hidden[key]})}>
              <span className="size-2.5 rounded-full" style={{background:chartConfig[key].color}} />
              {chartConfig[key].label}
            </button>
          ))}
        </div>}
      </CardHeader>
      <CardContent>
        {hasData ? (
          <ChartContainer config={chartConfig} className="h-72 w-full">
            <AreaChart data={data} margin={{ top: 5, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="fillSales" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-sales)" stopOpacity={0.16} />
                  <stop offset="95%" stopColor="var(--color-sales)" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="fillPurchases" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-purchases)" stopOpacity={0.16} />
                  <stop offset="95%" stopColor="var(--color-purchases)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                width={62}
                tickFormatter={(value: number) => value.toLocaleString(locale, { notation: "compact" })}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {name === "sales" ? t.dashboard.sales : t.dashboard.purchases}
                        </span>
                        <span className="font-mono font-medium tabular-nums">
                          {formatCurrency(Number(value), locale)}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Area
                dataKey="sales" hide={hidden.sales} isAnimationActive={false}
                type="monotone"
                fill="url(#fillSales)"
                stroke="var(--color-sales)"
                strokeWidth={2}
              />
              <Area
                dataKey="purchases" hide={hidden.purchases} isAnimationActive={false}
                type="monotone"
                fill="url(#fillPurchases)"
                stroke="var(--color-purchases)"
                strokeWidth={2}
              />

            </AreaChart>
          </ChartContainer>
        ) : (
          <div className="flex h-32 items-center justify-center text-sm text-muted-foreground">
            {t.dashboard.noDataInPeriod}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
