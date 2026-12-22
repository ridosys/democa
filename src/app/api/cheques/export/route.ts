import { access } from "@/features/cheques/access";
import { report, columns } from "@/features/cheques/reports";
import { labels } from "@/features/cheques/labels";
import { getLocale } from "@/i18n/server";
import { buildCsv, buildXlsx } from "@/lib/report-export";
export async function GET(request: Request) {
  if (!(await access())?.export) return new Response(null, { status: 403 });
  const q = Object.fromEntries(new URL(request.url).searchParams);
  const t = labels(await getLocale()),
    head = columns.map((k) => t[k]),
    rows: string[][] = [];
  for (let page = 1; ; page++) {
    const batch = await report(q, t, page, 500);
    rows.push(
      ...batch.map((r) =>
        r.values.map((v) => (/^\s*[=+@-]/.test(v) ? "'" + v : v)),
      ),
    );
    if (batch.length < 500) break;
  }
  const csv = q.format === "csv";
  return new Response(
    csv
      ? buildCsv(head, rows)
      : new Uint8Array(await buildXlsx(t.title, head, rows)),
    {
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition":
          'attachment; filename="cheques.' + (csv ? "csv" : "xlsx") + '"',
        "Content-Type": csv
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    },
  );
}
