import {
  ChevronUp,
  ChevronDown,
  Plus,
  Trash2,
  GripVertical,
} from "lucide-react";
import { useLocale } from "@/i18n/locale-provider";
import type { Locale } from "@/i18n/config";
import { blank, local, type Config } from "./config";
import { headerKeys, headerHref } from "./page-settings";
import { translator } from "./labels";

type Links = Config["navigation"];

function defaults(c: Config): Links {
  return headerKeys(c).map((key) => {
    const title = c.pages.find((p) => p.slug === key)?.title;
    const label = (l: Locale) =>
      local(title, l) || translator(l)(key || "homepage");
    return {
      label: { ar: label("ar"), fr: label("fr"), en: label("en") },
      href: headerHref(key),
      parent: "",
      column: "",
    };
  });
}

export function HeaderLinks({
  c,
  lang,
  update,
}: {
  c: Config;
  lang: Locale;
  update: (patch: Partial<Config>) => void;
}) {
  const { locale } = useLocale();
  const t = translator(locale);
  const custom = c.customNavigation || c.navigation.length > 0;
  const rows = custom ? c.navigation : defaults(c);
  const save = (navigation: Links) =>
    update({ navigation, customNavigation: true });
  function edit(i: number, patch: Partial<Links[number]>) {
    const old = rows[i].href;
    save(
      rows.map((row, j) => {
        if (i === j) return { ...row, ...patch };
        if (old && row.parent === old && patch.href !== undefined)
          return { ...row, parent: patch.href };
        return row;
      }),
    );
  }
  function move(i: number, j: number) {
    if (i === j || !rows[i] || !rows[j]) return;
    const next = [...rows];
    next.splice(j, 0, ...next.splice(i, 1));
    save(next);
  }
  const field =
    "min-w-0 w-full rounded-lg border bg-background px-2 py-2 text-sm";
  return (
    <details open className="border-t pt-3 text-sm">
      <summary className="cursor-pointer font-bold">{t("headerLinks")}</summary>
      <div className="mt-3 space-y-2">
        {rows.map((row, i) => {
          const children =
            !!row.href && rows.some((x) => x.parent === row.href);
          return (
            <div
              key={i}
              className="rounded-xl border p-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const from = e.dataTransfer.getData(
                  "application/x-header-link",
                );
                if (from) move(Number(from), i);
              }}
            >
              <div className="flex items-center gap-1">
                <span
                  draggable
                  onDragStart={(e) =>
                    e.dataTransfer.setData(
                      "application/x-header-link",
                      String(i),
                    )
                  }
                  className="cursor-grab text-muted-foreground"
                >
                  <GripVertical size={16} />
                </span>
                <strong className="min-w-0 flex-1 truncate">
                  {local(row.label, lang) || row.href || t("addLink")}
                </strong>
                <button
                  type="button"
                  className="p-2 disabled:opacity-30"
                  disabled={!i}
                  title={t("previous")}
                  onClick={() => move(i, i - 1)}
                >
                  <ChevronUp size={15} />
                </button>
                <button
                  type="button"
                  className="p-2 disabled:opacity-30"
                  disabled={i === rows.length - 1}
                  title={t("next")}
                  onClick={() => move(i, i + 1)}
                >
                  <ChevronDown size={15} />
                </button>
                <button
                  type="button"
                  className="p-2 text-destructive"
                  title={t("remove")}
                  onClick={() =>
                    save(
                      rows
                        .filter((_, j) => j !== i)
                        .map((x) =>
                          row.href && x.parent === row.href
                            ? { ...x, parent: "" }
                            : x,
                        ),
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mt-1 grid gap-2">
                <input
                  className={field}
                  dir="auto"
                  aria-label={t("linkName") + " " + lang}
                  placeholder={t("linkName") + " · " + lang.toUpperCase()}
                  value={row.label[lang]}
                  onChange={(e) =>
                    edit(i, { label: { ...row.label, [lang]: e.target.value } })
                  }
                />
                <input
                  className={field}
                  dir="ltr"
                  list="store-links"
                  aria-label={t("href")}
                  placeholder={t("href")}
                  value={row.href}
                  onChange={(e) => edit(i, { href: e.target.value })}
                />
                {!children && rows.length > 1 && (
                  <select
                    className={field}
                    aria-label={t("parent")}
                    value={row.parent}
                    onChange={(e) => edit(i, { parent: e.target.value })}
                  >
                    <option value="">{t("mainLink")}</option>
                    {rows.map(
                      (x, j) =>
                        !x.parent &&
                        x.href &&
                        x.href !== row.href && (
                          <option key={j} value={x.href}>
                            {t("parent")} · {local(x.label, lang) || x.href}
                          </option>
                        ),
                    )}
                  </select>
                )}
              </div>
            </div>
          );
        })}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className="flex items-center gap-1 rounded-lg border px-3 py-2 text-primary"
            disabled={rows.length >= 60}
            onClick={() =>
              save([
                ...rows,
                { label: blank(), href: "", parent: "", column: "" },
              ])
            }
          >
            <Plus size={15} />
            {t("addLink")}
          </button>
          {custom && (
            <button
              type="button"
              className="text-xs text-muted-foreground underline"
              onClick={() =>
                update({ navigation: [], customNavigation: false })
              }
            >
              {t("resetLinks")}
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 py-2">
          <input
            type="checkbox"
            checked={c.flags.categories}
            onChange={(e) =>
              update({ flags: { ...c.flags, categories: e.target.checked } })
            }
          />
          {t("categoryMenu")}
        </label>
      </div>
    </details>
  );
}
