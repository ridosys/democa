import type { Extraction } from "./ocr";

const mapping = {
  number: "chequeNumber",
  bank: "bankName",
  branch: "bankBranch",
  holder: "accountHolder",
  accountLast4: "accountLastFour",
  beneficiary: "beneficiary",
  issueDate: "issueDate",
  location: "issuePlace",
  country: "issueCountry",
  amount: "amount",
} as const;

export type ScanResult = Extraction & {
  rejected: (keyof Extraction["confidence"])[];
};
export const scanLabels = {
  ...Object.fromEntries(
    Object.entries(mapping).map(([name, key]) => [key, name]),
  ),
  currency: "currency",
  amountInWords: "amountInWords",
} as Record<
  keyof Extraction["confidence"],
  keyof typeof mapping | "currency" | "amountInWords"
>;

export type Suggestions = Record<string, { value: string; confidence: number }>;

export function suggestions(
  data: Extraction & Partial<Pick<ScanResult, "rejected">>,
  previous: Suggestions = {},
) {
  const next: Suggestions = {};
  for (const [name, key] of Object.entries(mapping)) {
    if (data.rejected?.includes(key)) continue;
    if (
      key === "amount" &&
      (data.rejected?.includes("currency") ||
        (data.currency !== null && data.currency !== "MAD"))
    ) continue;
    const value = data[key];
    if (key === "amount" && value !== null && data.currency !== "MAD") continue;
    if (value !== null) {
      next[name] = {
        value,
        confidence:
          key === "amount"
            ? Math.min(data.confidence.amount, data.confidence.currency)
            : data.confidence[key],
      };
    } else if (previous[name]) {
      // A repeat scan missed a previously read value. Require review again.
      next[name] = { value: previous[name].value, confidence: 0 };
    }
  }
  return next;
}

export function formValue(
  manual: Record<string, string>,
  hints: Suggestions,
  key: string,
) {
  return manual[key] ?? hints[key]?.value ?? "";
}
