"use client";

import { useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Store,
  Paintbrush,
  House,
  Package,
  ShoppingCart,
  Inbox,
  Bike,
  Menu,
  Truck,
  Wallet,
  TicketPercent,
  Files,
  Search,
  Settings,
} from "lucide-react";
import { tabs, path, type Tab } from "./config";
import { PendingOnlineBadge } from "./order-notifications";

const icons = [
  Store,
  Paintbrush,
  House,
  Package,
  ShoppingCart,
  Inbox,
  Bike,
  Menu,
  Truck,
  Wallet,
  TicketPercent,
  Files,
  Search,
  Settings,
];

export function StoreTabs({
  labels,
  unread,
}: {
  labels: Partial<Record<Tab, string>>;
  unread: number;
}) {
  const pathname = usePathname();
  const tab = pathname.slice(path.length + 1).split("/")[0] || "overview";
  const bar = useRef<HTMLElement>(null);
  const previous = useRef(tab);

  useLayoutEffect(() => {
    const nav = bar.current;
    if (!nav) return;
    const active = nav.querySelector('[aria-current="page"]');
    if (active) {
      const { left, right } = active.getBoundingClientRect();
      const bounds = nav.getBoundingClientRect();
      nav.scrollBy(
        Math.min(0, left - bounds.left) || Math.max(0, right - bounds.right),
        0,
      );
    }
    // Reveal the new section without moving a pinned tab bar.
    if (previous.current !== tab) {
      const content = nav.nextElementSibling;
      if (content) {
        const gap = parseFloat(getComputedStyle(nav).marginBottom) || 0;
        const delta =
          content.getBoundingClientRect().top -
          nav.getBoundingClientRect().bottom -
          gap;
        if (delta < 0) window.scrollBy(0, delta);
      }
      previous.current = tab;
    }
  }, [tab]);

  return (
    <nav
      ref={bar}
      className="sticky top-[55px] z-[9] flex gap-3 bg-background print:hidden overflow-x-auto border-b [scrollbar-width:none]"
    >
      {tabs.map((x, i) => {
        if (!labels[x]) return null;
        const Icon = icons[i];
        return (
          <Link
            key={x}
            prefetch={false}
            scroll={false}
            aria-current={x === tab ? "page" : undefined}
            className="flex items-center gap-2 whitespace-nowrap border-b-2 border-transparent px-2 py-3 text-sm hover:text-primary aria-[current=page]:border-primary aria-[current=page]:font-bold aria-[current=page]:text-primary"
            href={path + (i ? "/" + x : "")}
          >
            <Icon size={16} />
            {labels[x]}
            {x === "orders" && <PendingOnlineBadge />}
            {x === "inbox" && unread > 0 && (
              <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
                {unread}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
