"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { useLocale } from "@/i18n/locale-provider";
import { translator } from "./labels";

export function StoreRevenueChart({ data }: { data: { day: string; amount: number }[] }) {
  const { locale } = useLocale();
  const t = translator(locale);
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric", month: "short", timeZone: "UTC",
  });
  const compact = new Intl.NumberFormat(locale, { notation: "compact" });
  return (
    <div dir="ltr">
      <ChartContainer
        className="h-52 w-full"
        config={{ amount: { label: t("revenue"), color: "var(--primary)" } }}
      >
        <BarChart data={data} margin={{ top: 8, right: 16, bottom: 4 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={10}
            minTickGap={24} tickFormatter={(day) => date.format(new Date(day))} />
          <YAxis width={54} axisLine={false} tickLine={false} tickFormatter={compact.format} />
          <ChartTooltip
            cursor={{ fill: "var(--muted)" }}
            content={<ChartTooltipContent
              labelFormatter={(day) => typeof day === "string" ? date.format(new Date(day)) : day}
              formatter={(value) => <bdi className="font-semibold">{Number(value).toFixed(2)} MAD</bdi>}
            />}
          />
          <Bar dataKey="amount" fill="var(--color-amount)" radius={[5, 5, 0, 0]}
            maxBarSize={26} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </div>
  );
}
