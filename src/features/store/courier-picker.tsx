"use client";

import { Bike, UserRoundMinus } from "lucide-react";
import {
  Combobox,
  ComboboxTrigger,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxEmpty,
} from "@/components/ui/combobox";
import type { Locale } from "@/i18n/config";
import { translator } from "./labels";

type Contact = { id: string; name: string; phone: string };

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}|[\s()+-]/gu, "")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 1632));
}

export function CourierPicker({
  id,
  couriers,
  value,
  onChange,
  disabled,
  locale,
}: {
  id?: string;
  couriers: Contact[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  locale: Locale;
}) {
  const t = translator(locale);
  const none = { id: "", name: t("unassigned"), phone: "" };
  const selected = couriers.find((c) => c.id === value) ?? none;
  return (
    <Combobox
      items={[none, ...couriers]}
      value={selected}
      disabled={disabled}
      isItemEqualToValue={(a: Contact, b: Contact) => a.id === b.id}
      onValueChange={(item: Contact | null) => onChange(item?.id ?? "")}
      itemToStringValue={(c: Contact) => c.id}
      itemToStringLabel={(c: Contact) => c.name}
      filter={(c: Contact, query: string) => {
        const search = normalize(query);
        return (
          normalize(c.name).includes(search) ||
          normalize(c.phone).includes(search)
        );
      }}
    >
      <ComboboxTrigger
        id={id}
        aria-label={t("courier")}
        className="w-full min-w-0 rounded-xl bg-card data-popup-open:border-primary"
        icon={Bike}
      >
        <span className="flex-1 truncate text-start">{selected.name}</span>
      </ComboboxTrigger>
      <ComboboxContent className="min-w-[min(18rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] rounded-2xl shadow-xl">
        <ComboboxInput
          className="rounded-xl bg-muted/60"
          aria-label={t("courierSearch")}
          placeholder={t("courierSearch")}
        />
        <ComboboxEmpty className="empty:hidden">{t("noCourierMatch")}</ComboboxEmpty>
        <ComboboxList className="max-h-[min(17rem,45dvh)] p-1.5">
          {(c: Contact) => (
            <ComboboxItem
              key={c.id}
              value={c}
              className="rounded-xl py-2 data-selected:bg-primary/10 data-selected:text-primary [&>span:first-child]:min-w-0 [&>span:first-child]:shrink"
            >
              <span className="grid size-9 shrink-0 place-items-center self-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                {c.id ? (
                  c.name.slice(0, 1).toUpperCase()
                ) : (
                  <UserRoundMinus size={16} />
                )}
              </span>
              <span className="flex min-w-0 flex-col justify-center">
                <span className="truncate font-medium">{c.name}</span>
                {c.phone && (
                  <bdi
                    dir="ltr"
                    className="self-start text-xs tabular-nums text-muted-foreground"
                  >
                    {c.phone}
                  </bdi>
                )}
              </span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
