# Cheque management

## Deployment

Use a reconciled PostgreSQL installation. The project's earliest migrations do not fully bootstrap a blank database. Back up the installation and review outstanding migrations before deploying. Generate the client before building. Apply the additive migration before starting the new application, even when cheques are disabled.

```sh
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
npm run build
```

The migration adds the register, bank account aliases, allocations, event history, attachments and alerts. It also adds payment links, enum values, indexes and PostgreSQL checks and triggers. Schema push alone would omit the triggers. Do not reset the database or automatically convert past payments. The old interface displayed CREDIT_CARD as a cheque. Those entries retain their existing confirmed accounting treatment and a legacy caption. New cards use BANK_CARD. Only a managed settlement posts CHEQUE.

The migration and seed initialize missing defaults without resetting saved values. When upgrading from environment-based configuration, enter any custom deadlines, holidays, reminders and OCR preferences in **Settings → Cheques**.

## Access and configuration

In **Settings → Business Activity** (`/dashboard/settings/business`), enable Cheque Management in a business preset or set the installation override. Missing defaults resolve to off. The existing BUSINESS_SETTINGS_MANAGEMENT_ENABLED switch controls access to this admin surface.

| Operation | Required permissions |
| --- | --- |
| Read register, alerts, documents and party information | CHEQUES_VIEW |
| Register, edit, deposit, clear, reject, cancel and upload | CHEQUES_VIEW and CHEQUES_MANAGE |
| Reverse a clearance | Both cheque permissions and SETTINGS_MANAGE |
| Download financial exports or use report print controls | CHEQUES_VIEW and REPORTS_VIEW |
| Add a cheque during invoice or cashier checkout | Both cheque permissions and the original invoice or cashier permissions |

Full access roles retain their bypass. Give cheque permissions only to staff allowed to see the underlying customers, suppliers and document amounts. Disable after resolving outstanding presentations and reservations. Disabling hides the module and stops its jobs. Existing payments, audit history and reservations survive. Re-enable to release a hold.

## Dates and reminders

This module assumes MAD and payment in Morocco. The [Ministry of Justice Commercial Code](https://adala.justice.gov.ma/api/uploads/2024/03/01/Code%20de%20commerce_compressed-1709282723074.pdf#page=93) covers presentation in article 268 and date counting in [article 302](https://adala.justice.gov.ma/api/uploads/2024/03/01/Code%20de%20commerce_compressed-1709282723074.pdf#page=103). Start with the issue date printed on the cheque, exclude that day, count intermediate holidays and move a nonworking last day to the next working day. No limitation period or automatic invalidation is inferred.

Use **Settings → Cheque settings** at `/dashboard/settings/cheques` with SETTINGS_MANAGE. The versioned policy is separate from business feature activation. Each change records the field, previous and new values, timestamp and administrator. The one-time import is labelled separately.

- Domestic and foreign presentation periods default to 20 and 60 days. Use MA for Morocco and a two-letter code for foreign issuance. Check local legal requirements before changing the periods.
- The holiday list starts empty. Supply all applicable nonworking dates other than Sundays, including movable holidays. Add names and dates in the calendar. New cheques use the saved rules immediately.
- Saving or restoring defaults leaves existing deadlines untouched. With cheque view and management rights as well, use the preview to inspect unpresented cheques. Confirm each batch of up to 100 changes, then preview again if needed. Changes to the previewed records or settings invalidate the confirmation. Each revised deadline is logged in that cheque’s history.
- Internal reminders default to 7, 3 and 1 day before each target. The long-wait threshold defaults to 30 days. Updated reminders apply to all eligible cheques on the next job run. Set a random server-only CHEQUE_CRON_SECRET and schedule an HTTPS POST to `/api/cheques/alerts` with `Authorization: Bearer <CHEQUE_CRON_SECRET>` hourly. Monitor non-2xx responses. The job evaluates the Casablanca calendar and deduplicates reminders in PostgreSQL. Rejection and clearance alerts are committed with the event. Authorized dashboard sessions refresh on opening the bell and every two minutes. Deposit and presentation reminders use current cheque dates, including overdue items until processing or local dismissal. The scheduled job still records reminders and generates long-wait alerts. Long-wait and status events appear for 24 hours.
- Keep the existing DATABASE_URL, AUTH_SECRET and Cloudinary configuration. Front, back, deposit and rejection uploads accept JPEG, PNG or WebP. Limit the whole request to 4.5 MB. Authenticated Cloudinary images are retrieved through the access-checked application route. Enter only the last four account digits and use an internal alias for the settlement account.
- OCR is off by default. Enable scanning in Cheque settings and configure DEEPSEEK_API_KEY on the server only after approving third-party processing of cheque images. Explicitly requesting a scan sends the selected image to DeepSeek. Review the suggested fields and confirm before saving.

## Settlement

Register from the dashboard, invoice, purchase or cashier. A pending allocation reduces available funds on the document. It leaves confirmed paid amounts and physical cash unchanged. The invoice and POS forms support a confirmed tender alongside a pending cheque. For additional cheques use the invoice payment action. Choose an existing cheque or create a new one. Only received purchase orders are eligible.

Check the bank record before manually confirming clearance. The allocated portion posts to Payment or SupplierPayment and updates each document. The excess goes to the existing balance. Spend it through the existing balance method. The settlement alias is informational. No external banking connection exists.

Rejection or cancellation releases pending allocations. A cleared cheque can be marked rejected through the privileged reversal action. This appends opposite payments and reverses excess credit, potentially making a previously spent balance negative. Redeposit retains all prior events. Reassign funds before clearing again. An unallocated cheque cleared without assignments credits its entire value.

Financial identity fields are fixed after registration. Correct an erroneous pending instrument through cancellation and replacement. Edit the schedule, account alias, notes and allocations on the detail page. Payment rows created through this workflow cannot be individually changed or deleted. Filter reports by issue date, party, status, type, bank or deadline. Report totals show face values by direction. Monthly collections use the clearance month of currently cleared receipts. Use the browser print dialog for PDF.
