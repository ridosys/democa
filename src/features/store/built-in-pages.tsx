"use client";
import { useState } from "react";
import { Eye, Pencil, Trash2, RotateCcw } from "lucide-react";
import { useConfirmation } from "@/components/shared/confirmation";
import { useLocale } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/config";
import { blank, builtInPages, local, type BuiltInPage, type Config } from "./config";
import { Fields } from "./fields";
import { translator } from "./labels";

export function BuiltInPages({
  c, language, query, update, preview,
}: {
  c: Config;
  language: Locale;
  query: string;
  update: (change: Partial<Config>) => void;
  preview: (path: string) => void;
}) {
  const { locale } = useLocale();
  const t = translator(locale);
  const ask = useConfirmation();
  const [editing, edit] = useState<BuiltInPage | null>(null);
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-bold">{t("storePages")}</h3>
      <p className="text-xs text-muted-foreground">{t("pagePublishHint")}</p>
      {builtInPages.map(key => {
        const path = "/" + key;
        const deleted = c.deletedPages.includes(key);
        const current = c.pages.find(p => !p.custom && p.slug === key);
        const { title, body, seo } = current ?? {
          title: blank(),
          body: key === "about" ? (local(c.description, language) ? c.description : c.slogan) : blank(),
          seo: blank(),
        };
        const name = local(title, language) || t(key);
        if (query && ![name, path, t(key), t("title"), t("body"), t("seo")]
          .some(label => label.toLowerCase().includes(query))) return null;
        return (
          <div key={key} className="space-y-2 rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <strong className={deleted ? "line-through" : "break-words"}>{name}</strong>
                <div className="text-xs text-muted-foreground"><bdi>{path}</bdi></div>
              </div>
              {deleted ? (
                <button type="button" className="flex items-center gap-1 text-primary"
                  onClick={() => {
                    update({ deletedPages: c.deletedPages.filter(x => x !== key) });
                    preview(path);
                  }}>
                  <RotateCcw size={14} /> {t("restorePage")}
                </button>
              ) : (
                <>
                  <button type="button" aria-label={t("preview") + " " + name}
                    className="p-1" onClick={() => preview(path)}>
                    <Eye size={16} />
                  </button>
                  <button type="button" aria-expanded={editing === key}
                    className="flex items-center gap-1 text-primary"
                    onClick={() => {
                      edit(editing === key ? null : key);
                      preview(path);
                    }}>
                    <Pencil size={14} /> {t("edit")}
                  </button>
                  <button type="button" className="flex items-center gap-1 text-destructive"
                    onClick={async () => {
                      if (!await ask({
                        title: t("remove") + " · " + name,
                        description: t("deletePageHint"),
                        confirmLabel: t("remove"),
                      })) return;
                      update({ deletedPages: [...c.deletedPages, key] });
                      edit(null);
                    }}>
                    <Trash2 size={14} /> {t("remove")}
                  </button>
                </>
              )}
            </div>
            {!deleted && editing === key && (
              <Fields
                language={language}
                data={{ title, body, seo }}
                change={values => {
                  const next = { slug: key, title, body, seo, ...values };
                  update({ pages: current
                    ? c.pages.map(p => p === current ? next : p)
                    : [...c.pages, next] });
                }}
              />
            )}
          </div>
        );
      })}
    </section>
  );
}
