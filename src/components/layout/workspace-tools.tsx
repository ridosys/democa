"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, ChevronRight, Moon, Search, Sun } from "lucide-react";
import {
  useOrderCounts,
  pendingOrdersUrl,
} from "@/features/store/order-notifications";
import { translator } from "@/features/store/labels";
import { useLocale } from "@/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LocaleSwitcher } from "@/components/shared/locale-switcher";
import { AccountMenu } from "@/components/shared/account-menu";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { getAdminNavGroups } from "./admin-nav-items";

type Props = {
  navigation: Parameters<typeof getAdminNavGroups> extends [
    unknown,
    ...infer Args,
  ]
    ? Args
    : never;
  counts: Record<string, number>;
  name: string;
};

export function WorkspaceTools({ navigation, counts, name }: Props) {
  const { t, locale } = useLocale();
  const { onlineOrders, totalPending } = useOrderCounts();
  const badges: Record<string, number> = {
    ...counts,
    onlineOrders,
    pendingOrders: totalPending ?? counts.pendingOrders,
  };
  const path = usePathname();
  const [panel, setPanel] = useState<"search" | "alerts" | null>(null);
  const [term, setTerm] = useState("");
  const groups = getAdminNavGroups(t, ...navigation);
  const pages = groups.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.label })),
  );
  const current = pages
    .filter(
      (item) =>
        path === item.href ||
        (item.href !== "/dashboard" && path.startsWith(item.href + "/")),
    )
    .sort((a, b) => b.href.length - a.href.length)[0];
  const alerts = pages.filter(
    (item) => item.badgeKey && badges[item.badgeKey] > 0,
  );
  const results =
    panel === "alerts"
      ? alerts
      : pages.filter((item) =>
          [item.label, item.group, item.href]
            .join(" ")
            .toLowerCase()
            .includes(term.trim().toLowerCase()),
        );

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector('[role="dialog"],[role="alertdialog"]')) {
          setTerm("");
          setPanel("search");
        }
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <>
      <div className="hidden min-w-0 items-center gap-2 text-sm md:flex">
        {current?.group && current.group !== current.label && (
          <>
            <span className="hidden truncate text-muted-foreground xl:block">
              {current.group}
            </span>
            <ChevronRight className="hidden size-4 shrink-0 text-muted-foreground xl:block rtl:rotate-180" />
          </>
        )}
        <span className="truncate font-medium">{current?.label}</span>
      </div>
      <div className="ms-auto flex items-center gap-0.5 sm:gap-2">
        <Button
          aria-label={t.common.findPage}
          size="sm"
          variant="ghost"
          className="size-9 px-0 text-muted-foreground lg:w-52 lg:justify-start lg:border lg:bg-background lg:px-3"
          onClick={() => {
            setTerm("");
            setPanel("search");
          }}
        >
          <Search />
          <span className="hidden lg:inline">{t.common.findPage}</span>
          <kbd
            className="ms-auto hidden rounded border bg-card px-1.5 text-xs lg:inline"
            dir="ltr"
          >
            Ctrl K
          </kbd>
        </Button>
        <LocaleSwitcher />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.common.toggleTheme}
          onClick={() => {
            const dark = document.documentElement.classList.toggle("dark");
            document.cookie =
              "workspace_theme=" +
              (dark ? "dark" : "light") +
              "; path=/; max-age=31536000; SameSite=Lax";
          }}
        >
          <Moon className="dark:hidden" />
          <Sun className="hidden dark:block" />
        </Button>
        {pages.some((item) => item.badgeKey) && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative"
            aria-label={
              t.common.alerts +
              " (" +
              alerts.length +
              ")" +
              (onlineOrders
                ? " · " +
                  translator(locale)("pendingOnline") +
                  " " +
                  onlineOrders
                : "")
            }
            onClick={() => setPanel("alerts")}
          >
            <Bell />
            {onlineOrders ? (
              <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-card">
                {onlineOrders.toLocaleString(locale)}
              </span>
            ) : (
              !!alerts.length && (
                <span className="absolute end-2 top-2 size-2 rounded-full bg-destructive ring-2 ring-card" />
              )
            )}
          </Button>
        )}
        <div className="hidden xl:block">
          <AccountMenu adminName={name} canDashboard={false} />
        </div>
      </div>
      <Dialog
        open={!!panel}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogTitle>
            {panel === "alerts" ? t.common.alerts : t.common.findPage}
          </DialogTitle>
          {panel === "search" && (
            <Input
              type="search"
              autoFocus
              aria-label={t.common.findPage}
              placeholder={t.common.findPage}
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === "ArrowDown") {
                  e.preventDefault();
                  const first = e.currentTarget
                    .closest('[role="dialog"]')
                    ?.querySelector("a");
                  if (e.key === "Enter") first?.click();
                  else first?.focus();
                }
              }}
            />
          )}
          <div className="max-h-[55dvh] overflow-y-auto">
            {!results.length && (
              <p className="p-5 text-center text-muted-foreground">
                {t.common.noResults}
              </p>
            )}
            {results.map((item) => (
              <Link
                key={item.href}
                href={
                  panel === "alerts" && item.badgeKey === "onlineOrders"
                    ? pendingOrdersUrl
                    : item.href
                }
                onClick={() => setPanel(null)}
                className="flex items-center gap-3 rounded-lg p-3 hover:bg-muted focus-visible:bg-accent"
              >
                <item.icon className="size-4 shrink-0 text-muted-foreground" />
                {panel === "alerts" && item.badgeKey === "onlineOrders"
                  ? translator(locale)("pendingOnline")
                  : item.label}
                <span className="ms-auto text-xs text-muted-foreground">
                  {panel === "alerts" && item.badgeKey
                    ? badges[item.badgeKey]
                    : item.group}
                </span>
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
