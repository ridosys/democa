"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/i18n/locale-provider";
import { eligible } from "./actions";
import { labels } from "./labels";
export type Tender = {
  customerId: string;
  id: string;
  amount: string;
  reference: string;
  version?: number;
  branch: string;
  accountLast4: string;
  received: string;
  country: string;
};
export function TenderFields({
  customerId,
  value,
  change,
}: {
  customerId: string;
  value?: Tender;
  change: (v?: Tender) => void;
}) {
  const { locale, t } = useLocale(),
    l = labels(locale);
  const [options, setOptions] = useState<Awaited<ReturnType<typeof eligible>>>(
    [],
  );
  const current = value?.customerId === customerId ? value : undefined;
  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm">
      <label>
        <input
          type="checkbox"
          checked={!!current}
          onChange={(e) => {
            if (!e.target.checked) return change();
            change({
              id: "",
              amount: "",
              customerId,
              reference: crypto.randomUUID(),
              country: "MA",
              received: "",
              accountLast4: "",
              branch: "",
            });
            eligible(customerId)
              .then(setOptions)
              .catch(() => setOptions([]));
          }}
        />{" "}
        + {t.statusLabels.paymentMethod.CHEQUE} · {l.PENDING}
      </label>
      {current && (
        <>
          <select
            aria-label={l.title}
            value={current.id}
            className="block w-full rounded-md border bg-background p-2"
            onChange={(e) =>
              change({
                ...current,
                id: e.target.value,
                version: options.find((o) => o.id === e.target.value)?.version,
              })
            }
          >
            <option value="">{l.CREATE}</option>
            {options.map((o) => (
              <option value={o.id} key={o.id}>
                {o.label}
              </option>
            ))}
          </select>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                "amount",
                "number",
                "bank",
                "holder",
                "beneficiary",
                "location",
                "country",
                "issueDate",
              ] as const
            ).map(
              (k) =>
                (!current.id || k === "amount") && (
                  <label key={k}>
                    {l[k]}
                    <Input
                      type={
                        k === "amount"
                          ? "number"
                          : k === "issueDate"
                            ? "date"
                            : "text"
                      }
                      min={k === "amount" ? ".01" : undefined}
                      step={k === "amount" ? ".01" : undefined}
                      required
                      maxLength={160}
                      value={String(current[k as keyof Tender] ?? "")}
                      onChange={(e) =>
                        change({ ...current, [k]: e.target.value })
                      }
                    />
                  </label>
                ),
            )}
          </div>
        </>
      )}
    </div>
  );
}
