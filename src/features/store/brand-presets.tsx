import { Check } from "lucide-react";
import type { Locale } from "@/i18n/config";
import { brandPresets, colors as paletteColors, keys, type Config } from "./config";
import { translator } from "./labels";

export function BrandPresets({
  colors,
  locale,
  onSelect,
}: {
  colors: Config["colors"];
  locale: Locale;
  onSelect: (key: keyof typeof brandPresets) => void;
}) {
  const t = translator(locale);
  return (
    <fieldset className="w-full min-w-0 space-y-2">
      <legend className="text-sm font-medium">{t("brandPresets")}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {keys(brandPresets).map((key) => {
          const [primary, accent] = brandPresets[key];
          const preset = paletteColors(brandPresets[key]);
          const selected = keys(preset).every(
            (field) => colors[field].toLowerCase() === preset[field],
          );
          return (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              className="min-w-0 cursor-pointer rounded-lg border p-1 text-xs font-medium transition-colors hover:bg-muted aria-pressed:border-primary aria-pressed:bg-primary/5 aria-pressed:text-primary"
              onClick={() => onSelect(key)}
            >
              <span className="mb-1 flex h-7 overflow-hidden rounded-md" aria-hidden="true">
                <span className="grid flex-1 place-items-center" style={{ background: primary }}>
                  {selected && <Check className="size-4 text-white" strokeWidth={3} />}
                </span>
                <span className="w-1/3" style={{ background: accent }} />
              </span>
              {t(key)}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">{t("brandHint")}</p>
    </fieldset>
  );
}
