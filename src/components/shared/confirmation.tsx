"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CircleHelp, FileWarning, RefreshCw } from "lucide-react";
import { useT } from "@/i18n/locale-provider";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";

type Question = {
  title: string;
  description: string;
  discard?: boolean;
  confirmLabel?: string;
  icon?: "refresh";
};

const Confirmation = createContext<
  ((question: Question) => Promise<boolean>) | null
>(null);

export function useConfirmation() {
  const ask = useContext(Confirmation);
  if (!ask) throw Error("Missing ConfirmationProvider");
  return ask;
}

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [question, setQuestion] = useState<Question | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const ask = useCallback(
    (next: Question) =>
      new Promise<boolean>((resolve) => {
        if (pending.current) return resolve(false);
        pending.current = resolve;
        setQuestion(next);
      }),
    [],
  );

  function finish(answer: boolean) {
    pending.current?.(answer);
    pending.current = null;
    setQuestion(null);
  }

  const Icon = question?.discard
    ? FileWarning
    : question?.icon === "refresh"
      ? RefreshCw
      : CircleHelp;
  return (
    <Confirmation.Provider value={ask}>
      {children}
      <AlertDialog
        open={!!question}
        onOpenChange={(open) => {
          if (!open) finish(false);
        }}
      >
        <AlertDialogContent className="w-[calc(100%-2rem)] gap-5 rounded-2xl shadow-2xl">
          <div className="flex flex-col items-center gap-3 p-1 text-center">
            <span
              className={
                question?.discard
                  ? "rounded-xl bg-amber-500/15 p-3 text-amber-700 dark:text-amber-400"
                  : "rounded-xl bg-primary/10 p-3 text-primary"
              }
            >
              <Icon className="size-6" aria-hidden />
            </span>
            <div className="min-w-0 max-w-full space-y-2 break-words">
              <AlertDialogTitle className="text-lg font-bold">
                {question?.title}
              </AlertDialogTitle>
              <AlertDialogDescription className="leading-6">
                {question?.description}
              </AlertDialogDescription>
            </div>
          </div>
          <AlertDialogFooter className="grid grid-cols-[1fr_1.4fr] rounded-b-2xl">
            <AlertDialogCancel className="h-auto min-h-10 whitespace-normal rounded-xl">
              {t.common.cancel}
            </AlertDialogCancel>
            <AlertDialogAction
              className="h-auto min-h-10 whitespace-normal rounded-xl"
              variant={question?.discard ? "destructive" : "default"}
              onClick={() => finish(true)}
            >
              {question?.discard
                ? t.common.discardChanges
                : (question?.confirmLabel ?? t.common.confirm)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Confirmation.Provider>
  );
}
