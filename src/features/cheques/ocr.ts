import { z } from "zod";
import { field, money } from "./schema";

const countries = new Set(
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " ",
  ),
);
const currencies = new Set<string>(Intl.supportedValuesOf("currency"));
const safeText = (s: string) => !/(?:\p{Nd}[\s.-]*){16}/u.test(s);
const text = field.refine(safeText);
const address =
  /\b(?:rue|avenue|av|boulevard|bd|quartier|lotissement|route|résidence|adresse|t[ée]l|phone|fax|agence|cni|cin)\b|شارع|زنقة|الهاتف|العنوان|الوكالة/iu;
const values = z.strictObject({
  chequeNumber: text
    .regex(/^(?=.*\d)[a-z\d/-]+$/i)
    .refine(
      (s) => !/(?:mad|dhs?|eur|usd|dirhams?|cni|cin)|^0[567]\d{8}$/i.test(s),
    )
    .nullable(),
  bankName: text.nullable(),
  bankBranch: text.nullable(),
  accountHolder: text
    .regex(/\p{L}/u)
    .refine(
      (s) =>
        !address.test(s) &&
        !/(?:\p{Nd}[\s()./-]*){7}|^[a-z]{1,2}\d{4,}$/iu.test(s),
    )
    .nullable(),
  accountLastFour: z
    .string()
    .regex(/^\d{4}$/)
    .nullable(),
  beneficiary: text.nullable(),
  amount: money
    .regex(/^(?:0|[1-9]\d{0,7})\.\d{2}$/)
    .refine((s) => s !== "0.00")
    .nullable(),
  amountInWords: z
    .string()
    .min(1)
    .max(500)
    .regex(/\p{L}/u)
    .refine(safeText)
    .nullable(),
  issueDate: z.iso
    .date()
    .refine((s) => !s.startsWith("0000"))
    .nullable(),
  issuePlace: text.nullable(),
  issueCountry: z
    .string()
    .refine((s) => countries.has(s))
    .nullable(),
  currency: z
    .string()
    .refine((s) => currencies.has(s))
    .nullable(),
});

export const chequeExtraction = values
  .extend({
    confidence: z.record(values.keyof(), z.number().min(0).max(1)),
    warnings: z
      .array(z.string().trim().min(1).max(500).refine(safeText))
      .max(30),
  })
  .superRefine((data, ctx) => {
    for (const key of values.keyof().options) {
      if (data[key] === null && data.confidence[key] !== 0)
        ctx.addIssue({
          code: "custom",
          path: ["confidence", key],
          message: "Expected zero",
        });
    }
    if (
      data.accountHolder &&
      [data.bankName, data.bankBranch].some(
        (value) => value?.toLowerCase() === data.accountHolder?.toLowerCase(),
      )
    )
      ctx.addIssue({
        code: "custom",
        path: ["accountHolder"],
        message: "Bank or branch",
      });
    if (
      data.chequeNumber &&
      data.amount &&
      Number(data.chequeNumber) === Number(data.amount)
    )
      ctx.addIssue({
        code: "custom",
        path: ["chequeNumber"],
        message: "Matches amount",
      });
  });
export type Extraction = z.infer<typeof chequeExtraction>;

const keys = values.keyof().options;
type Field = (typeof keys)[number];

// Keep the response shape strict. Quarantine individual invalid readings and
// validate again, including cross-field checks skipped after a type error.
export function parseScan(content: unknown) {
  if (typeof content !== "string" || !content.trim())
    return { error: "empty" } as const;
  let raw;
  try {
    const fenced = content.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    raw = JSON.parse(fenced?.[1] ?? content);
  } catch {
    return { error: "json" } as const;
  }
  const rejected = new Set<Field>();
  for (;;) {
    const parsed = chequeExtraction.safeParse(raw);
    if (parsed.success) {
      return { data: parsed.data, rejected: [...rejected] } as const;
    }
    const before = rejected.size;
    for (const issue of parsed.error.issues) {
      const [root, sub] = issue.path;
      const key = keys.find((k) => k === (root === "confidence" ? sub : root));
      if (
        !key ||
        !Object.hasOwn(raw, key) ||
        !Object.hasOwn(raw.confidence ?? {}, key)
      )
        return { error: "schema" } as const;
      rejected.add(key);
    }
    if (before === rejected.size) return { error: "schema" } as const;
    for (const key of rejected) {
      raw[key] = null;
      raw.confidence[key] = 0;
    }
  }
}
