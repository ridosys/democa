"use client";

import { useT } from "@/i18n/locale-provider";
import { Button } from "@/components/ui/button";
import type { ReactNode } from "react";

export function MobileCounter({
  panels,
  active,
  select,
  count,
}: {
  panels: [ReactNode, ReactNode, ReactNode];
  active: number;
  select: (index: number) => void;
  count: number;
}) {
  const t = useT();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-2">
      {panels.map((panel, index) => (
        <div
          key={index}
          hidden={index !== active}
          className="min-h-0 flex-1 overflow-y-auto"
        >
          {panel}
        </div>
      ))}
      <div className="grid grid-cols-3 gap-1 pb-[env(safe-area-inset-bottom)]">
        {[t.publicNav.categories, t.publicNav.products, t.publicNav.cart].map(
          (label, index) => (
            <Button
              key={index}
              aria-pressed={active === index}
              onClick={() => select(index)}
              className="h-auto min-h-12 flex-wrap whitespace-normal px-1 py-1 text-xs"
              variant={active === index ? "default" : "outline"}
            >
              {label}
              {index === 2 && (
                <span
                  aria-live="polite"
                  className="rounded-md bg-current/10 px-1.5 tabular-nums"
                >
                  {count}
                </span>
              )}
            </Button>
          ),
        )}
      </div>
    </div>
  );
}
