import { DocumentLogo } from "@/components/shared/document-logo";
import { INVOICE_PRINT_LABELS } from "@/features/invoices/print-labels";
import { CURRENCY_LABEL } from "@/lib/currency";
import { formatDateTime } from "@/lib/date";
import type { InvoiceBodyProps } from "./invoice-styles";
import "./invoice-sheet.css";

export function InvoiceSheet({
  doc,
  lang,
  logoUrl,
  appName,
  totals,
}: InvoiceBodyProps) {
  const t = INVOICE_PRINT_LABELS[lang];
  const weight = doc.items.reduce(
    (sum, item) => sum + item.quantity * item.weight,
    0,
  );
  return (
    <article className="invoice-sheet" lang={lang}>
      <header className="flex items-start justify-between gap-3">
        <div className="max-w-[45%]">
          <DocumentLogo
            logoUrl={logoUrl}
            name={appName}
            imgClassName="max-h-[4em] max-w-full object-contain"
            nameClassName="text-[1.6em] font-bold"
          />
        </div>
        <div className="text-end">
          <h1 className="text-[1.4em] font-bold">{t.title}</h1>
          <p>
            {t.invoiceNumber}: <bdi dir="ltr">{doc.invoiceNumber}</bdi>
          </p>
          <p>
            {t.date}: <bdi dir="ltr">{formatDateTime(doc.createdAt)}</bdi>
          </p>
        </div>
      </header>
      <section className="my-[1.7em] grid grid-cols-[30%_40%_30%] items-start">
        <div>
          <p>{t.billTo}:</p>
          <p>
            {t.phone}: <bdi dir="ltr">{doc.customerPhone}</bdi>
          </p>
        </div>
        <strong className="text-center text-[1.65em]">
          <bdi>{doc.customer}</bdi>
        </strong>
      </section>
      <table data-slot="invoice-items">
        <colgroup>
          <col style={{ width: "11.5%" }} />
          <col />
          <col style={{ width: "15%" }} />
          <col style={{ width: "19%" }} />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{t.quantity}</th>
            <th scope="col">{t.product}</th>
            <th scope="col">
              {t.unitPrice} ({CURRENCY_LABEL.fr})
            </th>
            <th scope="col">
              {lang === "ar" ? t.invoiceTotal : t.lineTotal} (
              {CURRENCY_LABEL.fr})
            </th>
          </tr>
        </thead>
        <tbody>
          {doc.items.map((item) => (
            <tr key={item.id}>
              <td>{item.quantity}</td>
              <td>
                <bdi>{item.name}</bdi>
              </td>
              <td>
                <bdi dir="ltr">{item.unitPrice.toFixed(2)}</bdi>
              </td>
              <td>
                <bdi dir="ltr">
                  {(item.quantity * item.unitPrice).toFixed(2)}
                </bdi>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <footer>
        <div className="flex flex-wrap justify-between gap-x-2">
          <p>
            {t.itemsCount}: <strong>{doc.items.length}</strong>
          </p>
          <p>
            {t.totalWeight}: <strong dir="ltr">{weight.toFixed(2)} kg</strong>
          </p>
        </div>
        {totals}
        {doc.notes && (
          <p className="mt-[1em] whitespace-pre-line">{doc.notes}</p>
        )}
        <p className="mt-[1em] text-center">{t.thankYou}</p>
      </footer>
    </article>
  );
}
