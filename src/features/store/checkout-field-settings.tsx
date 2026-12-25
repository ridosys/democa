import { LockKeyhole } from "lucide-react";
import { useLocale } from "@/i18n/locale-provider";
import { translator } from "./labels";
import {
  checkoutFieldState,
  optionalCheckoutFields,
  type Config,
} from "./config";

export function CheckoutFieldSettings({
  config,
  query,
  change,
}: {
  config: Config;
  query: string;
  change: (patch: Partial<Config>) => void;
}) {
  const { locale } = useLocale();
  const t = translator(locale);
  const fields = optionalCheckoutFields.filter((field) =>
    [
      field,
      t(field),
      t("checkoutFields"),
      t("visible"),
      t("fieldRequired"),
    ].some((label) => label.toLowerCase().includes(query.trim().toLowerCase())),
  );
  if (!fields.length) return null;
  return (
    <details open className="border-t pt-3">
      <summary className="cursor-pointer text-sm font-bold">
        {t("checkoutFields")}
      </summary>
      <p className="my-2 text-xs text-muted-foreground">{t("fieldHint")}</p>
      <div className="divide-y rounded-xl border text-sm">
        <div className="grid grid-cols-[1fr_26%_26%] items-center bg-muted/50 px-2 py-2 text-center text-xs font-semibold">
          <span />
          <span>{t("visible")}</span>
          <span>{t("fieldRequired")}</span>
        </div>
        {fields.map((field) => {
          const { visible, required, locked } = checkoutFieldState(
            config,
            field,
          );
          return (
            <div
              key={field}
              className="grid min-h-10 grid-cols-[1fr_26%_26%] items-center px-2"
            >
              <span className="flex items-center gap-1">
                {t(field)}
                {locked && (
                  <LockKeyhole size={13} aria-label={t("zoneFieldHint")} />
                )}
              </span>
              <input
                className="size-4 cursor-pointer justify-self-center accent-primary disabled:cursor-not-allowed"
                type="checkbox"
                aria-label={t(field) + " · " + t("visible")}
                checked={visible}
                disabled={locked}
                onChange={(e) =>
                  change(
                    e.target.checked
                      ? {
                          hiddenFields: config.hiddenFields.filter(
                            (k) => k !== field,
                          ),
                        }
                      : {
                          hiddenFields: [...config.hiddenFields, field],
                          required: config.required.filter((k) => k !== field),
                        },
                  )
                }
              />
              <input
                className="size-4 cursor-pointer justify-self-center accent-primary disabled:cursor-not-allowed"
                type="checkbox"
                aria-label={t(field) + " · " + t("fieldRequired")}
                checked={required}
                disabled={!visible || locked || field === "coupon"}
                onChange={(e) => {
                  if (field === "coupon") return;
                  change({
                    required: e.target.checked
                      ? [...config.required, field]
                      : config.required.filter((k) => k !== field),
                  });
                }}
              />
            </div>
          );
        })}
      </div>
      {config.zones.length > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {t("zoneFieldHint")}
        </p>
      )}
    </details>
  );
}
