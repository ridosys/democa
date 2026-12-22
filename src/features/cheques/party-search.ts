import { normalizeArabicName } from "@/lib/arabic-name";

function normalize(text: string) {
  return normalizeArabicName(text)
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

export function matchesParty(
  person: { name: string; phone: string | null },
  query: string,
) {
  const search = normalize(query);
  const name = normalize(person.name);
  if (name.includes(search)) return true;
  const phone = normalize(person.phone ?? "").replace(/\D/g, "");
  const digits = search.replace(/\D/g, "");
  if (!digits || !phone.includes(digits)) return false;
  // A phone fragment must not accidentally match a different person's name.
  const words = search.replace(/[0-9+().\s-]+/g, " ").trim();
  return !words || name.includes(words);
}
