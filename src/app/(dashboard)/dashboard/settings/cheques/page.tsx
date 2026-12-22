import Link from "next/link";
import { Landmark } from "lucide-react";
import { requirePageAccess } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getLocale, getDictionary } from "@/i18n/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card } from "@/components/ui/card";
import { access } from "@/features/cheques/access";
import { readPolicy } from "@/features/cheques/config";
import { SettingsForm } from "@/features/cheques/settings-form";
import type { Policy } from "@/features/cheques/settings-schema";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePageAccess("SETTINGS_MANAGE");
  const page = Math.min(
    100000,
    Math.max(1, parseInt((await searchParams).page ?? "") || 1),
  );
  const [initial, user, locale, dict, history] = await Promise.all([
    readPolicy(),
    access(),
    getLocale(),
    getDictionary(),
    prisma.chequeSettingsChange.findMany({
      orderBy: [{ version: "desc" }, { field: "asc" }],
      include: { actor: { select: { name: true } } },
      skip: (page - 1) * 20,
      take: 21,
    }),
  ]);
  const t = dict.chequeSettings;
  function display(value: unknown): string {
    if (typeof value === "boolean") return value ? t.on : t.off;
    if (Array.isArray(value)) return value.map(display).join(" · ") || "—";
    if (
      value &&
      typeof value === "object" &&
      "date" in value &&
      "name" in value
    )
      return String(value.date) + " " + String(value.name);
    return String(value);
  }
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHeader icon={Landmark} title={t.title} description={t.intro} />
      <SettingsForm
        key={initial.version}
        initial={initial}
        canRecalculate={!!user?.manage}
      />
      <Card className="gap-3 p-5">
        <h2 className="font-semibold">{t.history}</h2>
        {history.slice(0, 20).map((h) => (
          <details key={h.id} className="border-t pt-3 text-sm">
            <summary className="cursor-pointer">
              {t[h.field as keyof Policy]} · {h.actor?.name ?? t.imported} ·{" "}
              {h.createdAt.toLocaleString(locale, {
                timeZone: "Africa/Casablanca",
              })}
            </summary>
            <p className="mt-2 break-words text-muted-foreground">
              {t.before} · {display(h.previous)}
            </p>
            <p className="break-words">
              {t.after} · {display(h.value)}
            </p>
          </details>
        ))}
        <nav className="flex gap-6 text-sm underline">
          {page > 1 && <Link href={"?page=" + (page - 1)}>{t.previous}</Link>}
          {history.length > 20 && (
            <Link href={"?page=" + (page + 1)}>{t.next}</Link>
          )}
        </nav>
      </Card>
    </div>
  );
}
