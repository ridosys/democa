"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { CircleHelp, FileWarning } from "lucide-react";
import { useT } from "@/i18n/locale-provider";
import {
  AlertDialog, AlertDialogContent, AlertDialogTitle, AlertDialogDescription,
  AlertDialogFooter, AlertDialogCancel, AlertDialogAction,
} from "@/components/ui/alert-dialog";

type Question = {
  title: string;
  description: string;
  discard?: boolean;
};

const Confirmation = createContext<((question: Question) => Promise<boolean>) | null>(null);

export function useConfirmation() {
  const ask = useContext(Confirmation);
  if (!ask) throw Error("Missing ConfirmationProvider");
  return ask;
}

export function ConfirmationProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const [question, setQuestion] = useState<Question | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const ask = useCallback((next: Question) => new Promise<boolean>((resolve) => {
    if (pending.current) return resolve(false);
    pending.current = resolve;
    setQuestion(next);
  }), []);

  function finish(answer: boolean) {
    pending.current?.(answer);
    pending.current = null;
    setQuestion(null);
  }

  const Icon = question?.discard ? FileWarning : CircleHelp;
  return (
    <Confirmation.Provider value={ask}>
      {children}
      <AlertDialog open={!!question} onOpenChange={(open) => { if (!open) finish(false); }}>
        <AlertDialogContent className="w-[calc(100%-2rem)] gap-5 rounded-2xl shadow-2xl">
          <div className="flex items-start gap-3 p-1">
            <span className={question?.discard
              ? "rounded-xl bg-amber-500/15 p-3 text-amber-700 dark:text-amber-400"
              : "rounded-xl bg-primary/10 p-3 text-primary"}>
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="space-y-1.5">
              <AlertDialogTitle className="text-base font-bold">{question?.title}</AlertDialogTitle>
              <AlertDialogDescription className="leading-6">{question?.description}</AlertDialogDescription>
            </div>
          </div>
          <AlertDialogFooter className="grid grid-cols-2 rounded-b-2xl">
            <AlertDialogCancel className="h-10">{t.common.cancel}</AlertDialogCancel>
            <AlertDialogAction className="h-10" variant={question?.discard ? "destructive" : "default"}
              onClick={() => finish(true)}>
              {question?.discard ? t.common.discardChanges : t.common.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Confirmation.Provider>
  );
}
