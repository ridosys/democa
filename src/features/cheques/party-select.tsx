"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxValue,
  ComboboxTrigger,
  ComboboxContent,
  ComboboxInput,
  ComboboxEmpty,
  ComboboxList,
  ComboboxItem,
} from "@/components/ui/combobox";
import { CustomerFormSheet } from "@/features/customers/components/customer-form-sheet";
import { SupplierFormSheet } from "@/features/suppliers/components/supplier-form-sheet";
import type { ChequeType } from "@/generated/prisma/enums";
import { useTransition } from "@/hooks/use-activity";
import { useLocale } from "@/i18n/locale-provider";
import { matchesParty } from "./party-search";

type Party = { id: string; name: string; phone: string | null };

function label(person: Party) {
  return person.phone ? person.name + " — " + person.phone : person.name;
}

export function PartySelect({
  people,
  party,
  type,
  focus,
  canCreate,
}: {
  people: Party[];
  party?: string;
  type: ChequeType;
  focus?: string;
  canCreate: boolean;
}) {
  const { t } = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const incoming = type === "RECEIVED";
  const Sheet = incoming ? CustomerFormSheet : SupplierFormSheet;
  const title = incoming ? t.returns.customer : t.returns.supplier;
  const placeholder = incoming
    ? t.customers.selectCustomerPlaceholder
    : t.purchases.selectSupplierPlaceholder;
  function select(id: string) {
    if (id === party) return;
    const params = new URLSearchParams({ new: type, party: id });
    if (focus) params.set("focus", focus);
    start(() =>
      router.replace("/dashboard/cheques?" + params.toString(), {
        scroll: false,
      }),
    );
  }
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="grid w-full min-w-0 gap-1.5 sm:w-96">
        <span className="text-sm font-medium">{title}</span>
        <Combobox
          items={people}
          value={people.find((p) => p.id === party) ?? null}
          onValueChange={(person: Party | null) => {
            if (person) select(person.id);
          }}
          isItemEqualToValue={(a: Party, b: Party) => a.id === b.id}
          itemToStringLabel={label}
          itemToStringValue={(p: Party) => p.id}
          filter={matchesParty}
          disabled={pending}
        >
          <ComboboxTrigger aria-label={title} className="w-full min-w-0">
            <ComboboxValue
              className="min-w-0 truncate"
              placeholder={placeholder}
            />
          </ComboboxTrigger>
          <ComboboxContent>
            <ComboboxInput
              aria-label={t.customers.searchCustomerPlaceholder}
              placeholder={t.customers.searchCustomerPlaceholder}
            />
            <ComboboxEmpty>{t.common.noResults}</ComboboxEmpty>
            <ComboboxList>
              {(person: Party) => (
                <ComboboxItem key={person.id} value={person}>
                  {label(person)}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </div>
      {canCreate && (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => setOpen(true)}
        >
          <UserPlus />
          {incoming ? t.customers.addButton : t.suppliers.addButton}
        </Button>
      )}
      {canCreate && open && (
        <Sheet open onOpenChange={setOpen} onCreated={select} />
      )}
    </div>
  );
}
