"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-activity";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, Pencil, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { typePresentation } from "./business-icons";
import { useUnsavedChanges } from "@/components/shared/unsaved-changes";
import type { FeatureKey } from "@/lib/feature-catalog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  setActiveBusinessType,
  createBusinessType,
  renameBusinessType,
  deleteBusinessType,
} from "@/features/business/actions";
import { useLocale } from "@/i18n/locale-provider";
import type { BusinessTypeRow } from "@/features/business/queries";

export function BusinessTypeForm({
  businessTypes,
  activeBusinessTypeId,
  presetsByBusinessType,
}: {
  businessTypes: BusinessTypeRow[];
  presetsByBusinessType: Record<string, Record<FeatureKey, boolean>>;
  activeBusinessTypeId: string | null;
}) {
  const { t } = useLocale();
  const [isPending, startTransition] = useTransition();
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [newName, setNewName] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  const [selection, setSelection] = useState<string | null>(null);
  const labels = t.settings.business;
  const selected =
    businessTypes.find((type) => type.id === selection)?.id ??
    activeBusinessTypeId;
  const dirty = selected !== activeBusinessTypeId;
  useUnsavedChanges(
    dirty ||
      !!newName.trim() ||
      (renamingId !== null &&
        renameValue !==
          businessTypes.find((type) => type.id === renamingId)?.name),
  );

  function handleSetActive(id: string) {
    startTransition(async () => {
      const result = await setActiveBusinessType({ businessTypeId: id });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setSelection(null);
      toast.success(t.settings.business.toastTypeUpdated);
    });
  }

  function handleCreate() {
    if (!newName.trim()) return;
    startTransition(async () => {
      const result = await createBusinessType({ name: newName.trim() });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t.settings.business.toastTypeCreated);
      setNewName("");
      setAddOpen(false);
    });
  }

  function handleRename(id: string) {
    if (!renameValue.trim()) return;
    startTransition(async () => {
      const result = await renameBusinessType(id, { name: renameValue.trim() });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t.settings.business.toastTypeRenamed);
      setRenamingId(null);
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const result = await deleteBusinessType(id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t.settings.business.toastTypeDeleted);
    });
  }

  return (
    <section aria-busy={isPending}>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex-[1_1_18rem] space-y-1">
          <h1 className="text-2xl font-semibold">{t.admin.business}</h1>
          <p className="text-sm text-muted-foreground">{labels.intro}</p>
        </div>
        <Button
          className="h-9 cursor-pointer rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary-hover aria-disabled:cursor-default"
          aria-disabled={!dirty || isPending}
          onClick={() => {
            if (dirty && selected && !isPending) handleSetActive(selected);
          }}
        >
          {isPending ? <Loader2 className="animate-spin" /> : <Check />}
          {labels.saveChanges}
        </Button>
      </header>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">{labels.typeTitle}</h2>
        {!addOpen && (
          <Button
            variant="ghost"
            size="sm"
            className="cursor-pointer px-0 font-semibold text-primary hover:underline"
            disabled={isPending}
            onClick={() => setAddOpen(true)}
          >
            <Plus /> {labels.addTypeButton}
          </Button>
        )}
      </div>
      {addOpen && (
        <form
          className="mb-3 flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            handleCreate();
          }}
        >
          <Input
            autoFocus
            aria-label={labels.addTypeButton}
            value={newName}
            onChange={(event) => setNewName(event.target.value)}
            placeholder={labels.addTypeNamePlaceholder}
            className="min-w-32 flex-1 bg-card"
            disabled={isPending}
          />
          <Button
            type="submit"
            size="sm"
            disabled={isPending || !newName.trim()}
          >
            {t.common.add}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => {
              setAddOpen(false);
              setNewName("");
            }}
          >
            {t.common.cancel}
          </Button>
        </form>
      )}
      <ul className="grid gap-4 @2xl:grid-cols-2">
        {businessTypes.map((businessType) => {
          const { id, name, isSystem } = businessType;
          const isActive = id === activeBusinessTypeId;
          const { title, Icon, tone } = typePresentation(
            businessType,
            presetsByBusinessType[id],
            labels,
          );
          return (
            <li
              key={id}
              className={`flex min-h-21 min-w-0 flex-wrap items-center gap-1 rounded-xl border bg-card p-2 shadow-panel transition-colors hover:border-primary/60 @sm:gap-2 @sm:p-3 ${selected === id ? "border-primary ring-1 ring-primary" : "border-border"}`}
            >
              {renamingId === id ? (
                <form
                  className="flex w-full items-center gap-1"
                  onSubmit={(event) => {
                    event.preventDefault();
                    handleRename(id);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setRenamingId(null);
                  }}
                >
                  <Input
                    autoFocus
                    aria-label={t.common.edit}
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    disabled={isPending}
                    className="min-w-0 flex-1"
                  />
                  <Button
                    type="submit"
                    size="icon-sm"
                    aria-label={t.common.save}
                    disabled={isPending || !renameValue.trim()}
                  >
                    <Check />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={t.common.cancel}
                    disabled={isPending}
                    onClick={() => setRenamingId(null)}
                  >
                    <X />
                  </Button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className="flex min-w-0 flex-[1_1_9rem] cursor-pointer items-center gap-2 rounded-lg text-start outline-none focus-visible:ring-2 focus-visible:ring-ring @sm:gap-4"
                    aria-pressed={selected === id}
                    disabled={isPending}
                    onClick={() => setSelection(id)}
                  >
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-lg @sm:size-14 ${tone}`}
                    >
                      <Icon className="size-6 @sm:size-7" strokeWidth={1.6} />
                    </span>
                    <span className="min-w-0 [overflow-wrap:anywhere]">
                      <bdi className="block font-bold @sm:text-lg">{title}</bdi>
                      <span className="block text-xs text-muted-foreground">
                        {title !== name
                          ? name
                          : isSystem
                            ? labels.systemTypeBadge
                            : null}
                      </span>
                    </span>
                  </button>
                  <div className="ms-auto flex items-center gap-1">
                    {isActive ? (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                        {labels.activeTypeBadge}
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 cursor-pointer rounded-md px-2 text-xs"
                        disabled={isPending}
                        aria-label={labels.setActiveButton + " " + title}
                        onClick={() => handleSetActive(id)}
                      >
                        {labels.setActiveButton}
                      </Button>
                    )}
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t.common.edit + " " + title}
                      disabled={isPending}
                      onClick={() => {
                        setRenamingId(id);
                        setRenameValue(name);
                      }}
                    >
                      <Pencil />
                    </Button>
                    {!businessType.isSystem && !isActive && (
                      <AlertDialog>
                        <AlertDialogTrigger
                          render={
                            <Button
                              type="button"
                              size="icon-sm"
                              aria-label={t.common.delete + " " + title}
                              variant="ghost"
                              disabled={isPending}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          }
                        />
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              {t.common.confirmDeleteTitle}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              {t.settings.business.deleteTypeConfirmDescription}
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>
                              {t.common.cancel}
                            </AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(businessType.id)}
                            >
                              {t.common.delete}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
