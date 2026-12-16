"use client";
import { useSyncExternalStore } from "react";
import { defaultLocale, isLocale, localeDirection } from "@/i18n/config";
import { errorCopy } from "@/i18n/error-copy";
import "./globals.css";

const subscribe = () => () => {};
function readLocale() {
  const value = document.cookie.match(/(?:^|; )locale=([^;]+)/)?.[1] ?? navigator.language.split("-")[0];
  return isLocale(value) ? value : defaultLocale;
}

export default function GlobalError({ unstable_retry }: { unstable_retry: () => void }) {
  const locale = useSyncExternalStore(subscribe, readLocale, () => defaultLocale);
  const [title, message, retry] = errorCopy[locale];
  return (
    <html lang={locale} dir={localeDirection[locale]}>
      <body className="grid min-h-dvh place-items-center bg-background p-4 font-sans">
        <main role="alert" className="space-y-4 rounded-2xl border bg-card p-8 text-center shadow-panel">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-muted-foreground">{message}</p>
          <button onClick={unstable_retry} className="rounded-lg bg-button px-4 py-2 text-primary-foreground">{retry}</button>
        </main>
      </body>
    </html>
  );
}
