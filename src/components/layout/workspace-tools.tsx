"use client";

import { useChequeAlerts } from "@/features/cheques/notifications";
import { labels } from "@/features/cheques/labels";
import { AlertList } from "./alert-list";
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
  adminId: string;
  canViewCheques: boolean;
};

export function WorkspaceTools({
  navigation,
  counts,
  name,
  adminId,
  canViewCheques,
}: Props) {
  const { t, locale } = useLocale();
  const { onlineOrders, totalPending } = useOrderCounts();
  const badges: Record<string, number> = {
    ...counts,
    onlineOrders,
    pendingOrders: totalPending ?? counts.pendingOrders,
  };
  const path = usePathname();
  const [panel, setPanel] = useState<"search" | "alerts">("search");
  const [isOpen, setOpen] = useState(false);
  function openPanel(next: "search" | "alerts") {
    setPanel(next);
    setOpen(true);
  }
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
  const chequeLabels = labels(locale);
  const feed = useChequeAlerts(
    adminId,
    canViewCheques,
    isOpen && panel === "alerts",
  );
  const storageKey = "alerts:dismissed:" + adminId;
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    function restore() {
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
        setDismissed(Array.isArray(saved) ? saved : []);
      } catch {
        // Storage can be unavailable in private browsing.
      }
    }
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey) restore();
    }
    restore();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageKey]);
  const [lastHidden, setLastHidden] = useState<string | null>(null);
  function saveDismissals(next: string[]) {
    setDismissed(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Keep dismissals in memory when storage is disabled.
    }
  }
  const chequeAlerts = feed.filter((a) => !dismissed.includes(a.id));
  const alerts = pages.filter(
    (item) =>
      item.badgeKey &&
      badges[item.badgeKey] > 0 &&
      !dismissed.includes(item.href + ":" + badges[item.badgeKey]),
  );
  const alertCount = alerts.length + chequeAlerts.length;
  const visibleOrders = alerts.some((item) => item.badgeKey === "onlineOrders")
    ? onlineOrders
    : 0;
  const results = pages.filter((item) =>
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
          openPanel("search");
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
            openPanel("search");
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
        {(canViewCheques || pages.some((item) => item.badgeKey)) && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative"
            aria-label={
              t.common.alerts +
              " (" +
              alertCount +
              ")" +
              (visibleOrders
                ? " · " +
                  translator(locale)("pendingOnline") +
                  " " +
                  visibleOrders
                : "")
            }
            onClick={() => openPanel("alerts")}
          >
            <Bell />
            {visibleOrders ? (
              <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-card">
                {visibleOrders.toLocaleString(locale)}
              </span>
            ) : (
              !!alertCount && (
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
        open={isOpen}
        onOpenChange={(open) => {
          if (!open) {
            setOpen(false);
            setLastHidden(null);
          }
        }}
      >
        {panel === "alerts" ? (
          <DialogContent className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-3xl p-0 shadow-2xl sm:max-w-md [&_[data-slot=dialog-close]]:top-4 [&_[data-slot=dialog-close]]:end-4">
            <DialogTitle className="flex items-center gap-2.5 border-b px-5 py-5 pe-14 text-lg font-semibold">
              <Bell className="size-5" />
              {t.common.alerts}
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold tabular-nums text-primary-foreground">
                {alertCount.toLocaleString(locale)}
              </span>
            </DialogTitle>
            <AlertList
              locale={locale}
              dismissLabel={chequeLabels.dismissAlert}
              summary={alerts.flatMap((item) =>
                item.badgeKey
                  ? [
                      {
                        id: item.href + ":" + badges[item.badgeKey],
                        category: item.badgeKey,
                        href:
                          item.badgeKey === "onlineOrders"
                            ? pendingOrdersUrl
                            : item.href,
                        icon: item.icon,
                        count: badges[item.badgeKey],
                      },
                    ]
                  : [],
              )}
              cheques={chequeAlerts.map((a) => ({
                category: "cheque",
                href: "/dashboard/cheques/" + a.chequeId,
                ...a,
                title: chequeLabels[a.kind],
              }))}
              onDismiss={(id) => {
                saveDismissals([...dismissed, id]);
                setLastHidden(id);
              }}
              onUndo={
                lastHidden && dismissed.includes(lastHidden)
                  ? () => {
                      saveDismissals(
                        dismissed.filter((id) => id !== lastHidden),
                      );
                      setLastHidden(null);
                    }
                  : undefined
              }
              onOpen={() => {
                setOpen(false);
                setLastHidden(null);
              }}
            />
          </DialogContent>
        ) : (
          <DialogContent className="sm:max-w-lg">
            <DialogTitle>{t.common.findPage}</DialogTitle>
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

            <div className="max-h-[55dvh] overflow-y-auto">
              {!results.length && (
                <p className="p-5 text-center text-muted-foreground">
                  {t.common.noResults}
                </p>
              )}
              {results.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-lg p-3 hover:bg-muted focus-visible:bg-accent"
                >
                  <item.icon className="size-4 shrink-0 text-muted-foreground" />
                  {item.label}
                  <span className="ms-auto text-xs text-muted-foreground">
                    {item.group}
                  </span>
                </Link>
              ))}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
