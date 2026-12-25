"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActivity } from "@/hooks/use-activity";
import { useT } from "@/i18n/locale-provider";
import { formatMessage } from "@/i18n/format";
import type { CustomerImportResult } from "../import";

const endpoint = "/api/customers/import";

export function ImportCustomersDialog() {
  const t = useT();
  const labels = t.products.import;
  const excel = t.customers.excel;
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<CustomerImportResult | null>(null);
  useActivity(pending);

  function reset() {
    setFile(null);
    setError("");
    setResult(null);
  }

  async function upload() {
    if (!file || pending) return;
    if (!/\.xlsx$/i.test(file.name) || file.size > 5 * 1024 * 1024) {
      setError(excel.invalid);
      return;
    }
    setPending(true);
    setError("");
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch(endpoint, { method: "POST", body });
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error();
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || labels.genericError);
        return;
      }
      setResult(data);
      if (data.imported) router.refresh();
    } catch {
      setError(labels.genericError);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        if (next) reset();
        setOpen(next);
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline">
            <Upload />
            {labels.button}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{excel.title}</DialogTitle>
          <DialogDescription>{excel.hint}</DialogDescription>
        </DialogHeader>
        {result ? (
          <>
            <p role="status" className="rounded-lg bg-muted p-3">
              {labels.statImported} {result.imported} /{" "}
              {result.imported + result.issues.length}
            </p>
            {result.issues.length > 0 && (
              <ul className="max-h-52 space-y-2 overflow-y-auto text-sm">
                {result.issues.map(({ row, reason }) => (
                  <li key={row}>
                    <strong>{formatMessage(labels.rowLabel, { row })}</strong>
                    {" — "}
                    {reason === "name" ||
                    reason === "phone" ||
                    reason === "email"
                      ? excel[reason]
                      : t.customers[reason]}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={reset}>
                {labels.importAnotherFile}
              </Button>
              <Button onClick={() => setOpen(false)}>{labels.close}</Button>
            </div>
          </>
        ) : (
          <>
            <Label htmlFor={id}>{labels.fileLabel} (.xlsx)</Label>
            <Input
              type="file"
              id={id}
              accept=".xlsx"
              disabled={pending}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError("");
              }}
            />
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button disabled={!file || pending} onClick={upload}>
              {pending ? <Loader2 className="animate-spin" /> : <Upload />}
              {pending ? labels.importing : labels.startImport}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
