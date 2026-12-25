"use client";
import { useState } from "react";
import { useTransition } from "@/hooks/use-activity";
import { translator } from "./labels";
import type { Locale } from "@/i18n/config";
import type { Shopper } from "./shopper";
import { manageShopper } from "./public-actions";
import { useStoreBasket, useStoreRefresh } from "./store-navigation";
import { Tracking } from "./checkout";

export function Account({
  customer,
  l,
  preview,
  contact,
  wishlist,
}: {
  customer: Shopper;
  l: Locale;
  preview: boolean;
  contact: boolean;
  wishlist: boolean;
}) {
  const t = translator(l);
  const refresh = useStoreRefresh();
  const {update, favorite} = useStoreBasket();
  const [busy, start] = useTransition();
  const [error, fail] = useState(false);
  const [code, select] = useState("");
  const [rows, edit] = useState(customer?.addresses || []);
  const mode = customer ? "save" : "login";
  return (
    <section className="pair shopper">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (preview || busy) return;
          const data = new FormData(
            e.currentTarget,
            (e.nativeEvent as SubmitEvent).submitter,
          );
          start(async () => {
            if (!(await manageShopper(data).catch(() => false)))
              return fail(true);
            if (data.get("action") === "logout") {
              update([]);
              favorite([]);
              localStorage.removeItem("web-receipt");
              localStorage.removeItem("shop:v1");
              localStorage.removeItem("store-viewed");
              sessionStorage.removeItem("web-attempt");
            }
            fail(false);
            refresh?.();
          });
        }}
      >
        <h1>{t(customer ? "profile" : mode)}</h1>
        {customer && (
          <label>
            {t("name")}
            <input
              name="name"
              autoComplete="name"
              defaultValue={customer?.name}
              minLength={2}
              maxLength={180}
              required
            />
          </label>
        )}
        <label>
          {t("email")}
          <input
            name="email"
            type="email"
            dir="ltr"
            autoComplete="email"
            readOnly={!!customer}
            defaultValue={customer?.email}
            required
          />
        </label>
        {!customer ? (
          <label>
            {t("shopPassword")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              minLength={12}
              maxLength={72}
              required
            />
          </label>
        ) : (
          <>
            <label>
              {t("phone")}
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                defaultValue={customer.phone}
                maxLength={25}
              />
            </label>
            {rows.map((row, i) => (
              <fieldset key={i} className="stack">
                {(["city", "address"] as const).map((field) => (
                  <label key={field}>
                    {t(field)}
                    <input
                      name={field}
                      value={row[field]}
                      maxLength={180}
                      required
                      onChange={(e) =>
                        edit(
                          rows.map((r, j) =>
                            i === j ? { ...r, [field]: e.target.value } : r,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() => edit(rows.filter((_, j) => i !== j))}
                >
                  {t("remove")}
                </button>
              </fieldset>
            ))}
            {rows.length < 6 && (
              <button
                type="button"
                onClick={() => edit([...rows, { city: "", address: "" }])}
              >
                + {t("address")}
              </button>
            )}
          </>
        )}
        {error && <p role="alert">{t("accountError")}</p>}
        <button
          className="action"
          disabled={preview || busy}
          name="action"
          value={mode}
        >
          {t(mode)}
        </button>
        {customer && (
          <button
            name="action"
            value="logout"
            disabled={preview || busy}
            formNoValidate
          >
            {t("logout")}
          </button>
        )}
      </form>
      <div className="stack">
        <h2>{t("account")}</h2>
        <div className="row">
          <a href="/track-order">{t("track")}</a>
          {wishlist && <a href="/wishlist">{t("wishlist")}</a>}
        </div>
        {customer && !customer.orders.length && <p>{t("empty")}</p>}
        {customer?.orders.map((order) => (
          <button
            key={order.number}
            type="button"
            className="panel row"
            disabled={!order.code}
            onClick={() => select(order.code || "")}
          >
            <bdi>{order.number}</bdi> · {t(order.stage)} ·{" "}
            <bdi>{order.total} MAD</bdi>
          </button>
        ))}
        {code && (
          <Tracking
            key={code}
            initialCode={code}
            confirmation={false}
            {...{ l, contact, preview }}
          />
        )}
      </div>
    </section>
  );
}
