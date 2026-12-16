# Online Store

This is a single-store extension to the existing deployment. The public site uses the same origin as the dashboard. No domain registration, DNS, or tenant configuration is involved.

## Rollout

1. Use PostgreSQL 12 or newer. Review migration history first. The additive migration is `prisma/migrations/20261216000000_online_store/migration.sql`. Deploy it before serving the new code, since the generated client expects the new order item column even with the store disabled. Run `npx prisma migrate deploy` only where earlier migrations are already reconciled. Do not reset the database or accept destructive changes from a schema sync. This repository's historical migrations do not constitute a complete bootstrap from an empty database.
2. Set the existing `DATABASE_URL`, stable `AUTH_SECRET` and Cloudinary credentials. Set a random server-only `STORE_CRON_SECRET` in the deployment and in a trusted scheduler. Run `npm ci`, `npx prisma generate` and `npm run build`. Build-time Next fonts require network access. The store loads selected web fonts from Google Fonts on demand.
3. Schedule an HTTPS POST to `/api/ecommerce/expire` every minute with the header `Authorization: Bearer <STORE_CRON_SECRET>`. This runs even when the store is disabled so existing stock holds can be released. One call releases up to 50 overdue orders and cleans up expired rate counters. Monitor failures and increase the frequency for larger queues. Checkout and the online orders page also sweep pending holds. Without a scheduler idle holds can remain beyond their deadlines.
4. Ensure the reverse proxy overwrites incoming IP forwarding headers and forwards the canonical host and protocol. Public throttling uses the real IP header or the final forwarded IP. Keep the app behind HTTPS. Never put secrets in the storefront editor.
5. Enable Online Store in Business Activity through a preset or installation override. The migration starts all types disabled, including new types through the shared catalog. When disabled, the storefront redirects to the dashboard, administrative entries disappear, and checkout is refused. Disabling does not clear publication, listings, orders or drafts. Unpublish first if you want the store to stay private after reactivation.
6. Open `/dashboard/ecommerce`. Choose products and configure store identity, prices, fulfillment and payments. Save drafts before changing tabs. Use the language selector in the editor to enter translated content. Empty translations fall back to French, Arabic or English. Publish only after reviewing a representative product, receipt and delivery quote. Publishing and unpublishing require settings management permission. New stores have no automatic publication or sample products.

## Access

| Area | Required rights in addition to the feature |
| --- | --- |
| Overview | ECOMMERCE_VIEW |
| Editor and drafts | ECOMMERCE_VIEW and ECOMMERCE_MANAGE |
| Publish or unpublish | Editor rights and SETTINGS_MANAGE |
| Listings, discounts and changing the price tier | Editor rights and PRODUCTS_VIEW and PRODUCTS_MANAGE |
| Online order list | ECOMMERCE_VIEW and ORDERS_VIEW |
| Delivery and fulfillment edits | Online order list rights, ECOMMERCE_MANAGE and ORDERS_MANAGE |
| Online invoice creation from the store | Fulfillment rights, INVOICES_VIEW and INVOICES_MANAGE |
| Financial cards | ECOMMERCE_VIEW, ORDERS_VIEW and REPORTS_VIEW |
| Returns | Existing returns workflow and RETURNS_MANAGE |

Full-access roles retain their existing behavior. Public visitors have no admin session requirement. The order confirmation page only uses a private token, never a database ID. Clear site storage after using shared computers. The order icon opens guest tracking. There is no customer password or profile system.

## Editing and operations

- Design, pages, navigation, payment instructions, shipping and checkout fields share a versioned configuration. Saving a draft does not update the live version. Publication writes the live snapshot and revision in one transaction. A stale editor must reload. Select a prior publication to review it and publish again to restore it. The picker displays the last ten revisions.
- Listings and coupons are operational records. Saving them updates eligibility immediately, independently of theme publication. A listing price of zero in the editor clears the custom price. A custom-only store hides listings without a valid custom price. Product visibility windows and scheduled announcements use UTC. The existing product option groups are the selectable options. Option choices share the product stock.
- Use relative links beginning with a single slash or HTTPS destinations. A dropdown child uses its parent's URL in the parent field. Set a footer column on links to group them. Video sections use direct media URLs. Rich text accepts **bold**, *italic* and lines prefixed with a dash. HTML is rendered as text.
- Store images are checked, decoded, resized and re-encoded as WebP on the server before Cloudinary upload. Removing a reference leaves the underlying file available to old revisions. Budget for asset retention. The editor accepts JPEG, PNG and WebP up to 2 MiB.
- Delivery uses the matching city rate, then region, then flat fee. Matching restrictions take precedence. If regional rates exist, region is required. A free shipping threshold of zero disables the threshold. Pickup skips delivery fields and fees. List carrier names separated by commas. Bank transfers, cash on delivery and pickup payments are manual. Verify and record actual money received on the invoice.
- Checkout uses a persisted request UUID and an authoritative quote. Changes to prices or options require review. The server validates the effective feature, publication, payment choice, coupon limits and product quantities. Guest coupon limits use a normalized phone number, not a verified identity. Identical retries resolve to the original token. A coupon row lock serializes redemptions.
- A pending web order reserves stock by decrementing available product quantities with OUT movements. A cancellation or expiration restores them exactly once. Confirmation clears the expiration. Invoicing requires confirmation and reassigns those movements under the order lock, without decrementing again. The unique invoice order key handles concurrent conversions. Invoiced online orders use payments and sales returns instead of destructive invoice edits or deletion. The invoice shows delivery and discount as separate adjustment rows.
- The POS can still sell unrelated products using the existing negative stock policy. Active online listings and unconsumed reservations prevent an overdraw. The store uses the existing STAFF and QR order sources alongside ECOMMERCE. Retail POS remains invoice-based with a sale token.
- Overview revenue is the amount paid on linked invoices before returns. The chart buckets those amounts by invoice creation date. Average order value uses issued invoices. Newsletter subscriptions are stored locally. Sending newsletters, gateway settlement and courier integrations are outside this module.

## Validation

Run `npx tsc --noEmit`, `npm run lint`, `npx prisma validate`, `npm run build`, and `node --import tsx --test tests/store.test.mjs`. The first two unit tests need no database. The integration test skips unless supplied an empty, disposable localhost PostgreSQL database with a name beginning with `store_test_` and a baseline SQL file from the schema immediately preceding the store migration.

```sh
npx prisma migrate diff --from-empty --to-schema /tmp/before-store.prisma --script > /tmp/before-store.sql
STORE_TEST_BASE_SQL=/tmp/before-store.sql \
STORE_TEST_DATABASE_URL=postgresql://localhost/store_test_ecommerce \
node --import tsx --test tests/store.test.mjs
```

The integration test creates data in that database. It validates the migration against an existing type, checks projections and draft isolation, races checkouts, exercises the POS sale and invoice actions, expires and cancels holds and checks coupon contention. Tests substitute session permission checks and Next cache invalidation for the action calls. Browser validation should use a separate temporary admin and product on a test deployment.

## Capacity and release checks

The current public catalog and editor load the eligible catalog projection and paginate the visible grid in the browser. Measure response size with a representative catalog before enabling large installations. Related-product choices are drawn from the current admin product page. Local browser storage is device-specific. Test real Cloudinary uploads, printer output, deployment caching, proxy forwarding, scheduled cleanup and the desired role combinations in staging. Keep links to unpublished media private.

## Changing the storefront banner

Open [Homepage](http://localhost:3000/dashboard/ecommerce/homepage) with store management access. Find **Hero** or **Carousel**. In Arabic these are **الواجهة** and **شرائح**. The upload controls appear directly under the section name, once per slide.

1. Upload a desktop banner and, optionally, a separate mobile version. Use JPEG, PNG or WebP up to 2 MB. The existing uploader stores the file in Cloudinary.
2. Expand the section and edit its slide to set the headline, links, layout, fit, position and focal point. Use **Contain** for packaging that must stay fully visible. **Cover** can crop a photograph. A configured Cloudinary video URL takes precedence over the image and uses it as a poster.
3. Check the phone and desktop previews. Save the draft before changing tabs. Publish with settings management access to update the public site.

When both images and the video are empty, the hero can feature a product from the visible catalog. Replacing a banner leaves the product gallery unchanged.

## Storefront appearance

The [appearance editor](http://localhost:3000/dashboard/ecommerce/appearance) uses the same shopping components as the public routes. Marketplace retains the saved identifier `classic` and Luxury retains `premium`. Modern, Minimal and Natural use `modern`, `minimal` and `natural`. Open **Browse templates** to compare designs and check mobile and desktop previews. **Preserve my content** keeps section order, content and visibility, and carries over color, size and style values that differ from the previous preset. Values equal to that preset follow the new template. **Apply complete template design** saves the previous configuration in revision history and loads a new draft with the template defaults. Review the draft before publishing.

For a database-free check of the templates, old configuration defaults, translated rendering and product states, run `node --import tsx --test --test-isolation=none tests/storefront.test.mjs` separately from the database suite.

## Coupon usage and order details

In [Discounts](/dashboard/ecommerce/discounts), select **Usage history** beside a coupon to see orders placed with that exact code. This link requires order viewing permission. The count includes pending reservations. A cancelled or expired reservation stays in history with its release date and no longer counts against usage limits. A checkout quote alone does not create an entry.

In [Orders](/dashboard/ecommerce/orders), search by order number, name, phone or coupon. Search and pagination retain the selected coupon until you choose **All**. The unit price includes selected options. Order amounts reflect the purchase, even if the merchant edits the coupon later. New free-shipping coupon orders also record the pre-coupon shipping fee. Older orders show only the shipping charged. Invoice amounts require invoice viewing permission. Order times use Casablanca time.

## Editing an online order

Open **Order Details** and choose **Edit products** while the order is pending, confirmed or in preparation. The order must still have a reservation and no invoice. This requires e-commerce and order management with product viewing permission. Use the pencil beside a product to replace it or change its options. Review the updated amount before saving. The review does not change stock.

The editor retains unit prices for matching products and options. New selections use the live catalog. The server verifies listing availability, options, stock, shipping rules, minimum purchase and the assigned coupon's eligibility again at save time. If the order or quote changed, refresh and review it again.

After confirmation, **Record payment** accepts the amount received and the payment method. This requires invoice viewing and management permissions in addition to order and e-commerce management. The first payment creates an invoice if needed and locks the products. Full and partial payments update the invoice balance. Use payment history to correct entries. Recording an offline payment does not charge a customer or contact a bank.

## Online product prices

Open **Online Store → Products** and choose **Edit**. The selling price initially follows the store’s published price tier, or the draft tier before a store has a live configuration. Editing the description or gallery leaves a linked price linked. A custom-only store requires an explicit online price.

Typing an online price or picking a different inventory price saves a fixed override for this listing. Inventory prices and POS prices stay unchanged. **Use default price** removes that override when you save. The optional previous price is a comparison value, separate from the selling price.
