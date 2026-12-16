"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "@/hooks/use-activity";
import { Button } from "@/components/ui/button";
import { Loader2, X } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/i18n/locale-provider";

type Option = { id: string; name: string };
export function ProductsFilterBar({ categories, brands }: { categories: Option[]; brands: Option[] }) {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  function updateParam(key: string, value: string, defaultValue: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === defaultValue) params.delete(key);
    else params.set(key, value);
    params.delete("page");
    startTransition(() => {
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  const chips = [
    ["category", categories.find(item => item.id === searchParams.get("category"))?.name],
    ["brand", brands.find(item => item.id === searchParams.get("brand"))?.name],
    ["q", searchParams.get("q")],
  ] as const;

  return (
    <>
    <div className="flex min-w-0 flex-[1_1_34rem] flex-wrap items-end gap-3">
      {(["category", "brand"] as const).map(key => (
        <FilterSelect key={key}
          label={key === "category" ? t.products.categoryLabel : t.products.brandLabel}
          value={searchParams.get(key) ?? "all"}
          disabled={isPending}
          onChange={value => updateParam(key, value, "all")}
          options={[["all", t.common.allItems], ...(key === "category" ? categories : brands).map(({id,name}): [string,string] => [id,name])]}
        />
      ))}
      <FilterSelect
        label={t.products.stockFilterLabel}
        value={searchParams.get("stock") ?? "all"}
        disabled={isPending}
        onChange={(value) => updateParam("stock", value, "all")}
        options={[
          ["all", t.products.allStockOption],
          ["low", t.products.lowStockOnlyOption],
          ["out", t.products.outOfStockOnlyOption],
          ["available", t.products.availableStockOnlyOption],
        ]}
      />
      <FilterSelect
        label={t.products.quantitySortLabel}
        value={searchParams.get("sort") ?? "newest"}
        disabled={isPending}
        onChange={(value) => updateParam("sort", value, "newest")}
        options={[
          ["newest", t.products.newestSortOption],
          ["quantityAsc", t.products.quantityLowToHighOption],
          ["quantityDesc", t.products.quantityHighToLowOption],
        ]}
      />
      {isPending && <Loader2 className="size-4 animate-spin self-center text-muted-foreground" />}
    </div>
    {["q","stock","sort","category","brand"].some(key => searchParams.has(key)) && (
      <div className="flex w-full flex-wrap items-center gap-2 border-t pt-2">
        {chips.map(([key,value]) => value && (
          <Button key={key} size="xs" variant="secondary" className="max-w-full"
            onClick={() => updateParam(key,"","")}>
            <bdi className="truncate">{value}</bdi><X />
          </Button>
        ))}
        <Button variant="ghost" onClick={() => startTransition(() => router.replace(pathname, {scroll:false}))}>
          <X />{t.common.resetFilters}
        </Button>
      </div>
    )}
    </>
  );
}

function FilterSelect({
  label,
  value,
  disabled,
  onChange,
  options,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  options: [string, string][];
}) {
  const currentLabel = options.find(([option]) => option === value)?.[1];
  return (
    <div className="min-w-0 flex-[1_1_9rem] space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} disabled={disabled} onValueChange={(next) => next && onChange(next)}>
        <SelectTrigger aria-label={label} className="w-full">
          <SelectValue>{currentLabel}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map(([option, optionLabel]) => (
            <SelectItem key={option} value={option}>{optionLabel}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
