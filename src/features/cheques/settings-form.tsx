"use client";
import { useConfirmation } from "@/components/shared/confirmation";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  CalendarDays,
  Landmark,
  ScanLine,
  Pencil,
  Trash2,
  RotateCcw,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useLocale } from "@/i18n/locale-provider";
import {
  defaults,
  holiday,
  policySchema,
  type Policy,
} from "./settings-schema";
import { savePolicy, recalculate } from "./settings-actions";

type Preview = Extract<
  Awaited<ReturnType<typeof recalculate>>,
  { batch: unknown }
>;
const blank = { date: "", name: "" };
function draft(value: Policy) {
  return {
    ...value,
    domestic: String(value.domestic),
    abroad: String(value.abroad),
    stale: String(value.stale),
    thresholds: value.thresholds.join(", "),
  };
}
export function SettingsForm({
  initial,
  canRecalculate,
}: {
  initial: { policy: Policy; version: number };
  canRecalculate: boolean;
}) {
  const t = useLocale().t.chequeSettings;
  const router = useRouter();
  const ask = useConfirmation();
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(() => draft(initial.policy));
  const [entry, setEntry] = useState(blank);
  const [editing, setEditing] = useState("");
  const [preview, setPreview] = useState<Preview>();
  const [busy, start] = useTransition();
  const unfinished = !!(entry.date || entry.name || editing);
  const dirty =
    unfinished || JSON.stringify(form) !== JSON.stringify(draft(saved.policy));
  function clear() {
    setEditing("");
    setEntry(blank);
  }
  function add() {
    const parsed = holiday.safeParse(entry);
    if (
      !parsed.success ||
      form.holidays.some((h) => h.date === entry.date && h.date !== editing)
    ) {
      toast.error(t.duplicate);
      return;
    }
    setForm({
      ...form,
      holidays: [
        ...form.holidays.filter((h) => h.date !== editing),
        parsed.data,
      ].sort((a, b) => a.date.localeCompare(b.date)),
    });
    clear();
  }
  async function save(reset = false) {
    if (reset && !(await ask({ title: t.reset, description: t.resetPrompt }))) return;
    const parsed = policySchema.safeParse(
      reset
        ? defaults
        : {
            ...form,
            domestic: Number(form.domestic),
            abroad: Number(form.abroad),
            stale: Number(form.stale),
            thresholds: form.thresholds
              .replace(/[٠-٩]/g, (n) => String(n.charCodeAt(0) - 1632))
              .split(/[,،]/)
              .map((v) => (/^\d+$/.test(v.trim()) ? Number(v) : NaN)),
          },
    );
    if (!parsed.success || (!reset && unfinished)) {
      toast.error(t.invalid);
      return;
    }
    start(async () => {
      try {
        const result = await savePolicy(saved.version, parsed.data);
        if (result.error) {
          toast.error(t[result.error]);
          return;
        }
        setSaved(result);
        setForm(draft(result.policy));
        setPreview(undefined);
        clear();
        toast.success(t.saved);
        router.refresh();
      } catch {
        toast.error(t.conflict);
      }
    });
  }
  async function review(token?: string) {
    if (dirty || (token && !(await ask({ title: t.confirm, description: t.prompt })))) return;
    start(async () => {
      try {
        const result = await recalculate(saved.version, token);
        if ("error" in result) {
          setPreview(undefined);
          toast.error(t[result.error]);
          return;
        }
        if ("batch" in result) {
          setPreview(result);
          return;
        }
        setPreview(undefined);
        toast.success(t.applied + " · " + result.applied);
        router.refresh();
      } catch {
        toast.error(t.conflict);
      }
    });
  }
  function days(key: "domestic" | "abroad" | "stale") {
    return (
      <label className="grid gap-2 text-sm font-medium">
        {t[key]}
        <Input
          type="number"
          min={1}
          max={3650}
          step={1}
          required
          value={form[key]}
          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        />
      </label>
    );
  }
  const heading =
    "flex items-center gap-2 text-base font-semibold [&_svg]:size-5 [&_svg]:text-primary";
  const hint = "text-sm leading-relaxed text-muted-foreground";
  return (
    <fieldset
      disabled={busy}
      className="min-w-0 space-y-5"
      onChange={() => setPreview(undefined)}
    >
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <div className="grid gap-5">
          <Card className="gap-4 p-5">
            <h2 className={heading}>
              <Landmark />
              {t.legal}
            </h2>
            <p className={hint}>{t.law}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {days("domestic")}
              {days("abroad")}
            </div>
          </Card>
          <Card className="gap-4 p-5">
            <h2 className={heading}>
              <BellRing />
              {t.internal}
            </h2>
            <label className="grid gap-2 text-sm font-medium">
              {t.thresholds}
              <Input
                dir="ltr"
                value={form.thresholds}
                onChange={(e) =>
                  setForm({ ...form, thresholds: e.target.value })
                }
              />
            </label>
            <p className={hint}>{t.reminder}</p>
            {days("stale")}
            <p className={hint}>{t.waiting}</p>
          </Card>
        </div>
        <div className="grid min-w-0 gap-5">
          <Card className="gap-4 p-5">
            <h2 className={heading}>
              <CalendarDays />
              {t.holidays}
              <span className="ms-auto rounded-full bg-muted px-3 py-1 text-xs">
                {form.holidays.length}
              </span>
            </h2>
            <p className={hint}>{t.calendar}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-2 text-sm">
                {t.name}
                <Input
                  value={entry.name}
                  maxLength={100}
                  onChange={(e) => setEntry({ ...entry, name: e.target.value })}
                />
              </label>
              <label className="grid min-w-0 gap-2 text-sm">
                {t.date}
                <Input
                  type="date"
                  value={entry.date}
                  onChange={(e) => setEntry({ ...entry, date: e.target.value })}
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={add}>
                {editing ? t.done : t.add}
              </Button>
              {unfinished && (
                <Button variant="ghost" onClick={clear}>
                  {t.cancel}
                </Button>
              )}
            </div>
            <ul className="max-h-72 divide-y overflow-auto">
              {!form.holidays.length && (
                <li className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
                  {t.none}
                </li>
              )}
              {form.holidays.map((h) => (
                <li
                  key={h.date}
                  className="flex items-center gap-1 py-2 text-sm"
                >
                  <div className="min-w-0 flex-1 break-words">
                    {h.name}
                    <time
                      dir="ltr"
                      className="block text-start text-xs tabular-nums text-muted-foreground"
                    >
                      {h.date}
                    </time>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t.edit + " " + h.name}
                    onClick={() => {
                      setEntry(h);
                      setEditing(h.date);
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t.remove + " " + h.name}
                    onClick={() => {
                      if (editing === h.date) clear();
                      setForm({
                        ...form,
                        holidays: form.holidays.filter(
                          (x) => x.date !== h.date,
                        ),
                      });
                    }}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="gap-3 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className={heading}>
                <ScanLine />
                {t.ocr}
              </h2>
              <Switch
                aria-label={t.ocr}
                checked={form.ocr}
                onCheckedChange={(ocr) => setForm({ ...form, ocr })}
              />
            </div>
            <p className={hint}>{t.privacy}</p>
          </Card>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={() => save(true)}>
          <RotateCcw />
          {t.reset}
        </Button>
        <Button disabled={!dirty} onClick={() => save()}>
          <Save />
          {t.save}
        </Button>
      </div>
      {canRecalculate && (
        <Card className="gap-4 p-5">
          <h2 className={heading}>{t.recalculate}</h2>
          <p className={hint}>{t.previewHint}</p>
          <Button
            className="w-fit"
            variant="outline"
            disabled={dirty}
            onClick={() => review()}
          >
            {t.preview}
          </Button>
          {!dirty && preview && (
            <div className="space-y-4" aria-live="polite">
              <p>
                {t.affected} · {preview.count}
              </p>
              {preview.batch.length > 0 && (
                <>
                  <div className="max-h-80 overflow-auto">
                    <table className="w-full whitespace-nowrap text-sm [&_td]:p-2 [&_th]:p-2 [&_th]:text-start">
                      <thead className="bg-muted">
                        <tr>
                          <th>{t.cheque}</th>
                          <th>{t.before}</th>
                          <th>{t.after}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.batch.map((c) => (
                          <tr key={c.id} className="border-b">
                            <td>
                              <a
                                className="underline"
                                href={"/dashboard/cheques/" + c.id}
                              >
                                {c.bank} · {c.number}
                              </a>
                            </td>
                            <td>{c.before}</td>
                            <td>{c.after}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <Button onClick={() => review(preview.token)}>
                    {t.confirm} · {preview.batch.length}
                  </Button>
                </>
              )}
            </div>
          )}
        </Card>
      )}
    </fieldset>
  );
}
