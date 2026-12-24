"use client";
import { useConfirmation } from "@/components/shared/confirmation";
import {
  formValue,
  suggestions,
  type Suggestions,
  scanLabels,
  type ScanResult,
} from "./ocr-form";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Decimal } from "@prisma/client-runtime-utils";
import { toast } from "sonner";
import type { ChequeStatus, ChequeType } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/i18n/locale-provider";
import { labels, type Key } from "./labels";
import { fifo, moves, sum } from "./rules";
import { save } from "./actions";
import type { documents } from "./ledger";

type Rows = Awaited<ReturnType<typeof documents>>;
export type Existing = {
  bankAccount: string;
  id: string;
  version: number;
  amount: string;
  planned: string;
  notes: string;
  amounts: Record<string, string>;
};
export function Print() {
  const { locale } = useLocale();
  return (
    <Button
      className="print:hidden"
      variant="outline"
      onClick={() => window.print()}
    >
      {labels(locale).print}
    </Button>
  );
}
function useSave() {
  const ask = useConfirmation();
  const submitting = useRef(false);
  const router = useRouter(),
    { locale } = useLocale(),
    t = labels(locale);
  const [busy, start] = useTransition();
  return {
    busy,
    t,
    submit: async (form: FormData, action = t.save) => {
      if (busy || submitting.current) return;
      submitting.current = true;
      const confirmed = await ask({
        title: t.title + " · " + action,
        description: t.confirm,
      });
      if (!confirmed) {
        submitting.current = false;
        return;
      }
      start(async () => {
        let result;
        try {
          result = await save(form);
        } catch {
          // An interrupted response can arrive after the transaction committed.
          toast.warning(t.unconfirmed);
          router.refresh();
          return;
        } finally {
          submitting.current = false;
        }
        if (result !== true) {
          toast.error(result === "imageInvalid" || result === "imageFailed" ? t[result] : t.error);
          return;
        }
        // The server action already revalidates the dashboard layout.
        window.dispatchEvent(new Event("cheques:changed"));
        if (form.get("op") === "create")
          router.push("/dashboard/cheques?q=" + encodeURIComponent(String(form.get("reference") ?? "")));
      });
    },
  };
}
export function Actions({
  id,
  version,
  status,
  reverse,
}: {
  id: string;
  version: number;
  status: ChequeStatus;
  reverse: boolean;
}) {
  const { busy, t, submit } = useSave();
  if (!moves[status].length || (status === "CLEARED" && !reverse)) return null;
  return (
    <form
      className="flex flex-wrap gap-3 print:hidden"
      onSubmit={(e) => {
        e.preventDefault();
        const { submitter } = e.nativeEvent as SubmitEvent;
        submit(
          new FormData(e.currentTarget, submitter),
          submitter?.textContent?.trim(),
        );
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <Input
        name="reason"
        maxLength={160}
        placeholder={`${t.reason} (${t.optional})`}
        aria-label={t.reason}
      />
      <Input
        name="notes"
        maxLength={2000}
        placeholder={`${t.notes} (${t.optional})`}
        aria-label={t.notes}
      />
      {moves[status].map((s) => (
        <Button
          disabled={busy}
          type="submit"
          key={s}
          name="op"
          value={s}
          variant={
            s === "BOUNCED" || s === "CANCELLED" ? "destructive" : "default"
          }
        >
          {status === "CLEARED"
            ? t.reverse
            : status === "BOUNCED" && s === "DEPOSITED"
              ? t.again
              : t[s]}
        </Button>
      ))}
    </form>
  );
}
export function ImageForm({
  id,
  scan,
  onFile,
  disabled,
  onScanning,
}: {
  id?: string;
  onFile?: (file?: File) => void;
  disabled?: boolean;
  onScanning?: (value: boolean) => void;
  scan?: (values: ScanResult) => void;
}) {
  const { locale } = useLocale(),
    t = labels(locale);
  const [busy, start] = useTransition();
  const router = useRouter();
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);
  return (
    <form
      className="my-4 flex flex-wrap gap-3 print:hidden"
      onSubmit={(e) => {
        e.preventDefault();
        if (!id && !scan) return;
        const form = e.currentTarget;
        const data = new FormData(form);
        onScanning?.(true);
        start(async () => {
          try {
            const result = await fetch("/api/cheques/files", {
              method: "POST",
              body: data,
            });
            if (!result.ok) {
              const errors: Record<number, string> = {
                400: t.imageInvalid,
                403: t.imageDenied,
                413: t.imageLarge,
                422:
                  result.status === 422 &&
                  (await result.json().catch(() => null))?.error ===
                    "scanInvalid"
                    ? t.scanInvalid
                    : t.scanEmpty,
                429: t.scanLimit,
                504: t.scanTimeout,
              };
              toast.error(
                errors[result.status] ?? (scan ? t.scanFailed : t.imageFailed),
              );
              return;
            }
            if (scan) scan(await result.json());
            else {
              form.reset();
              setPreview("");
              router.refresh();
            }
          } catch {
            toast.error(scan ? t.scanFailed : t.imageFailed);
          } finally {
            onScanning?.(false);
          }
        });
      }}
    >
      <input type="hidden" name="id" value={id ?? ""} />
      {!id ? (
        <>
          <input type="hidden" name="kind" value="scan" />
          <span className="w-full text-sm font-medium">{t.frontHint}</span>
        </>
      ) : (
        <select name="kind" aria-label={t.upload}>
          {(["front", "back", "receipt", "rejection"] as const).map((x) => (
            <option value={x} key={x}>
              {t[x]}
            </option>
          ))}
        </select>
      )}
      <Input
        className="w-auto max-w-full"
        name="file"
        required
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label={id ? t.upload : t.front}
        disabled={busy || disabled}
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected && selected.size > 4500000) {
            toast.error(t.imageLarge);
            e.target.value = "";
          }
          const next = e.target.files?.[0];
          setPreview(next ? URL.createObjectURL(next) : "");
          onFile?.(next);
        }}
      />
      {(scan || id) && (
        <Button
          type="submit"
          disabled={busy || disabled || !preview}
          variant="outline"
        >
          {scan ? t.scan : t.upload}
        </Button>
      )}
      {preview && (
        <div className="w-full">
          <a href={preview} target="_blank" rel="noreferrer">
            <Image
              src={preview}
              alt={id ? t.upload : t.front}
              width={560}
              height={260}
              unoptimized
              className="max-h-64 w-full max-w-xl rounded-lg border object-contain"
            />
          </a>
        </div>
      )}
    </form>
  );
}
export function Editor({
  rows,
  type,
  party,
  existing,
  reference,
  ocr,
  focus,
}: {
  rows: Rows;
  type: ChequeType;
  party: string;
  existing?: Existing;
  reference?: string;
  ocr?: boolean;
  focus?: string;
}) {
  const { t, busy, submit } = useSave();
  const [manual, setManual] = useState<Record<string, string>>(
    (): Record<string, string> => {
      const initial =
        existing?.amount ?? rows.find((x) => x.id === focus)?.available;
      return initial ? { amount: initial } : {};
    },
  );
  const [hints, setHints] = useState<Suggestions>({});
  const amount = formValue(manual, hints, "amount");
  function edit(key: string, value: string) {
    setManual((current) => ({ ...current, [key]: value }));
  }
  function confidence(key: string) {
    const hint = hints[key];
    if (!hint || manual[key] !== undefined) return null;
    return (
      <span
        className={
          hint.confidence < 0.8
            ? "ms-2 rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200"
            : "ms-2 text-xs text-muted-foreground"
        }
      >
        {hint.confidence < 0.8 ? t.checkScan : t.scan} ·{" "}
        {Math.floor(hint.confidence * 100)}%
      </span>
    );
  }
  const [values, setValues] = useState<Record<string, string>>(
    existing?.amounts ?? (focus ? { [focus]: amount } : {}),
  );
  const [front, setFront] = useState<File>();
  const [scanning, setScanning] = useState(false);
  const [scanVersion, setScanVersion] = useState(0);
  const [scan, setScan] = useState<ScanResult>();
  const valid = (x: string) => (/^\d{1,8}(\.\d{0,2})?$/.test(x) ? x : "0");
  const total = new Decimal(valid(amount)),
    allocated = sum(Object.values(values).map(valid)),
    debt = sum(rows.map((r) => r.debt));
  const fields: Key[] = [
    "number",
    "bank",
    "branch",
    "holder",
    "accountLast4",
    "beneficiary",
    "issueDate",
    "location",
    "country",
    ...(type === "RECEIVED" ? ["received" as const] : []),
  ];
  return (
    <section className="space-y-4 rounded-xl border bg-card p-5 shadow-sm print:hidden">
      <h2 className="text-lg font-semibold">
        {existing ? t.EDIT : t.CREATE} · {t[type]}
      </h2>
      {!existing && (
        <ImageForm
          onFile={(file) => {
            setFront(file);
            setScan(undefined);
            setHints({});
          }}
          disabled={busy}
          onScanning={setScanning}
          scan={
            ocr
              ? (s) => {
                  setScanVersion((v) => v + 1);
                  setScan(s);
                  setHints((previous) => suggestions(s, previous));
                }
              : undefined
          }
        />
      )}
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (scanning || busy) return;
          const data = new FormData(e.currentTarget);
          if (front) data.set("front", front);
          submit(data);
        }}
      >
        <input type="hidden" name="op" value={existing ? "edit" : "create"} />
        {existing ? (
          <>
            <input type="hidden" name="id" value={existing.id} />
            <input type="hidden" name="version" value={existing.version} />
          </>
        ) : (
          <>
            <input type="hidden" name="reference" value={reference} />
            <input type="hidden" name="type" value={type} />
            <input type="hidden" name="party" value={party} />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {fields.map((k) => (
                <label key={k}>
                  {t[k]}
                  {confidence(k)}
                  <Input
                    name={k}
                    required={
                      !["accountLast4", "branch", "received"].includes(k)
                    }
                    type={
                      ["issueDate", "received"].includes(k) ? "date" : "text"
                    }
                    maxLength={
                      k === "country" ? 2 : k === "accountLast4" ? 4 : 160
                    }
                    pattern={k === "accountLast4" ? "[0-9]{4}" : undefined}
                    value={
                      k === "country" && !ocr && manual[k] === undefined
                        ? "MA"
                        : formValue(manual, hints, k)
                    }
                    onChange={(e) => edit(k, e.target.value)}
                  />
                </label>
              ))}
              <label>
                {t.amount}
                {confidence("amount")}
                <Input
                  name="amount"
                  type="number"
                  required
                  min=".01"
                  max="99999999.99"
                  step=".01"
                  value={amount}
                  onChange={(e) => edit("amount", e.target.value)}
                />
              </label>
            </div>
            {scan && (
              <aside
                className="space-y-3 rounded-xl border bg-muted/40 p-4 text-sm"
                aria-live="polite"
              >
                {(scan.amountInWords || scan.currency || scan.amount) && (
                  <div className="space-y-1">
                    {scan.amountInWords && (
                      <p
                        dir="auto"
                        className={
                          scan.confidence.amountInWords < 0.8
                            ? "font-semibold text-amber-700 dark:text-amber-300"
                            : ""
                        }
                      >
                        {scan.amountInWords} ·{" "}
                        {Math.floor(scan.confidence.amountInWords * 100)}%
                      </p>
                    )}
                    {(scan.amount || scan.currency) && (
                      <p
                        className={
                          (scan.currency && scan.confidence.currency < 0.8) ||
                          (scan.amount && scan.confidence.amount < 0.8)
                            ? "font-semibold text-amber-700 dark:text-amber-300"
                            : ""
                        }
                      >
                        <bdi>{scan.amount} {scan.currency}</bdi>
                        {scan.currency &&
                          " · " +
                            Math.floor(scan.confidence.currency * 100) +
                            "%"}
                      </p>
                    )}
                  </div>
                )}
                {scan.amount && scan.currency !== "MAD" && (
                  <p className="font-medium text-amber-700 dark:text-amber-300">
                    {t.checkCurrency}
                  </p>
                )}
                {(scan.rejected.length > 0 || scan.warnings.length > 0) && (
                  <p className="text-xs text-muted-foreground">
                    {scan.rejected.length > 0
                      ? [t.scanRejected, ...scan.rejected.map((key) => t[scanLabels[key]])].join(" · ")
                      : t.scanReview}
                  </p>
                )}
                <label className="flex items-center gap-2 font-semibold">
                  <input key={scanVersion} required type="checkbox" />
                  {t.review}
                </label>
              </aside>
            )}
          </>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            {t.bankAccount}
            <Input
              name="bankAccount"
              maxLength={60}
              defaultValue={existing?.bankAccount}
            />
          </label>
          <label>
            {t.planned}
            <Input
              name="planned"
              type="date"
              defaultValue={existing?.planned}
            />
          </label>
          <label>
            {t.notes}
            <Input name="notes" defaultValue={existing?.notes} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setValues(fifo(valid(amount), rows))}
          >
            {t.fifo}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setValues({})}>
            {t.clear}
          </Button>
        </div>
        <div className="overflow-auto">
          <table className="w-full whitespace-nowrap text-start text-sm [&_td]:p-2 [&_th]:p-2 [&_th]:text-start">
            <thead>
              <tr>
                {(
                  [
                    "doc",
                    "status",
                    "total",
                    "paid",
                    "reserved",
                    "debt",
                    "available",
                    "allocated",
                  ] as const
                ).map((k) => (
                  <th key={k}>{t[k]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t">
                  <td>
                    <a
                      className="underline"
                      href={
                        "/dashboard/" +
                        (type === "RECEIVED" ? "invoices" : "purchases") +
                        "/" +
                        r.id
                      }
                    >
                      {r.number}
                    </a>{" "}
                    · {r.date}
                  </td>
                  <td>{t[r.status]}</td>
                  <td>{r.total}</td>
                  <td>{r.paid}</td>
                  <td>{r.reserved}</td>
                  <td>{r.debt}</td>
                  <td>{r.available}</td>
                  <td>
                    <Input
                      aria-label={t.allocated + " " + r.number}
                      type="number"
                      min="0"
                      step=".01"
                      max={r.available}
                      className="w-32"
                      value={values[r.id] ?? ""}
                      name={"alloc." + r.id}
                      onChange={(e) =>
                        setValues({ ...values, [r.id]: e.target.value })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && t.empty}
        </div>
        <div
          aria-live="polite"
          className="grid grid-cols-2 gap-3 rounded-xl bg-muted p-4 tabular-nums md:grid-cols-3"
        >
          {Object.entries({
            debt,
            amount: total,
            allocated,
            remaining: total.minus(allocated),
            reserved: sum(rows.map((r) => r.reserved)).plus(allocated),
            after: debt.minus(allocated),
          }).map(([k, v]) => (
            <div key={k}>
              {t[k as Key]}
              <strong className="block text-lg">{v.toFixed(2)}</strong>
            </div>
          ))}
        </div>
        <Button
          disabled={busy || scanning || allocated.gt(total) || total.lte(0)}
          type="submit"
        >
          {t.save}
        </Button>
      </form>
    </section>
  );
}
