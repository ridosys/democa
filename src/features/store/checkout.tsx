"use client";
import Link from "next/link";
import { useStoreNavigate } from "./store-navigation";
import { CircleCheck } from "lucide-react";
import { useState, useEffect } from "react";
import { useTransition } from "@/hooks/use-activity";
import type { Locale } from "@/i18n/config";
import { translator } from "./labels";
import {
  checkoutFieldState,
  optionalCheckoutFields,
  local,
  paymentKeys,
  type Config,
} from "./config";
import type { Shopper } from "./shopper";
import type { Cart } from "./shop";
import { checkoutOrder, track } from "./public-actions";

export function Checkout({
  customer,
  cart,
  c,
  l,
  preview,
  clear,
  coupon,
}: {
  customer?: Shopper;
  coupon: string;
  cart: Cart;
  c: Config;
  l: Locale;
  preview: boolean;
  clear: () => void;
}) {
  const [fieldErrors, errors] = useState<Record<string, string>>({});
  const [pickup, set] = useState(!c.delivery),
    [pending, start] = useTransition(),
    [error, fail] = useState(false);
  const [result, show] =
    useState<Awaited<ReturnType<typeof checkoutOrder>>>(null);
  const [previous, remember] = useState("");
  const navigate = useStoreNavigate();
  const t = translator(l),
    methods = paymentKeys.filter(
      (k) =>
        c.methods[k].enabled &&
        (k === "bank" || k === (pickup ? "pickup" : "cod")),
    );
  const [chosenMethod, chooseMethod] = useState<(typeof paymentKeys)[number]>();
  const selectedMethod =
    chosenMethod && methods.includes(chosenMethod) ? chosenMethod : methods[0];
  const [addressIndex, pickAddress] = useState(0);
  const address = customer?.addresses[addressIndex];
  const snapshot = JSON.stringify(cart),
    quote = previous === snapshot ? result?.quote : undefined;
  return (
    <form
      className="panel stack"
      onChange={() => show(null)}
      onInvalid={(e) => {
        const el = e.target as HTMLInputElement;
        errors((old) => ({ ...old, [el.name]: el.validationMessage }));
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (preview || pending) return;
        const values = Object.fromEntries(new FormData(e.currentTarget));
        start(async () => {
          fail(false);
          try {
            const requestId =
              sessionStorage.getItem("web-attempt") || crypto.randomUUID();
            sessionStorage.setItem("web-attempt", requestId);
            const response = await checkoutOrder(
              { ...values, items: cart, requestId, locale: l },
              quote,
            );
            if (!response) throw Error();
            if (response.token) {
              localStorage.setItem("web-receipt", response.token);
              sessionStorage.removeItem("web-attempt");
              sessionStorage.removeItem("store-coupon");
              clear();
              navigate?.("/order-confirmation");
              return;
            }
            remember(snapshot);
            show(response);
          } catch {
            show(null);
            fail(true);
          }
        });
      }}
    >
      <h2>{t("checkout")}</h2>
      <fieldset disabled={pending} className="stack">
        <select
          aria-label={t("shipping")}
          name="delivery"
          value={pickup ? "pickup" : "delivery"}
          onChange={(e) => set(e.target.value === "pickup")}
        >
          {c.delivery && <option value="delivery">{t("delivery")}</option>}
          {c.pickup && <option value="pickup">{t("pickup")}</option>}
        </select>
        {!pickup && customer && customer.addresses.length > 0 && (
          <select
            aria-label={t("address")}
            value={addressIndex}
            onChange={(e) => pickAddress(Number(e.target.value))}
          >
            {customer.addresses.map((a, i) => (
              <option key={i} value={i}>
                {a.city} · {a.address}
              </option>
            ))}
            <option value={-1}>+ {t("address")}</option>
          </select>
        )}
        {(["name", "phone", ...optionalCheckoutFields] as const).map((k) => {
          const { visible, required } =
            k === "name" || k === "phone"
              ? { visible: true, required: true }
              : checkoutFieldState(c, k, pickup);
          if (!visible) return null;
          return (
            <label key={k} className="grid gap-1">
              {t(k)}
              {required ? " *" : ""}
              <input
                type={k === "email" ? "email" : k === "phone" ? "tel" : "text"}
                autoComplete={
                  (
                    {
                      name: "name",
                      email: "email",
                      phone: "tel",
                      address: "street-address",
                      city: "address-level2",
                      region: "address-level1",
                      postal: "postal-code",
                    } as Record<string, string>
                  )[k]
                }
                dir={["email", "phone", "postal"].includes(k) ? "ltr" : "auto"}
                key={
                  k === "coupon"
                    ? coupon
                    : k === "city" || k === "address"
                      ? k + addressIndex
                      : k
                }
                defaultValue={
                  k === "coupon"
                    ? coupon
                    : k === "city" || k === "address"
                      ? address?.[k]
                      : k === "name" || k === "email" || k === "phone"
                        ? customer?.[k]
                        : undefined
                }
                maxLength={180}
                minLength={k === "name" ? 2 : undefined}
                pattern={
                  k === "phone"
                    ? String.raw`[+]?[0-9\s\(\)\-]{8,25}`
                    : undefined
                }
                onInput={(e) => {
                  const el = e.currentTarget;
                  if (k === "phone")
                    el.setCustomValidity(
                      /^\+?\d{8,15}$/.test(el.value.replace(/[\s()-]/g, ""))
                        ? ""
                        : t("invalid"),
                    );
                  if (fieldErrors[k])
                    errors((old) => ({ ...old, [k]: el.validationMessage }));
                }}
                aria-invalid={!!fieldErrors[k]}
                required={required}
                name={k}
                list={k === "city" ? "cities" : undefined}
              />
              {fieldErrors[k] && (
                <small role="alert" style={{ color: "var(--error)" }}>
                  {fieldErrors[k]}
                </small>
              )}
            </label>
          );
        })}
        <datalist id="cities">
          {c.zones.map((z, i) => (
            <option key={i}>{z.city}</option>
          ))}
        </datalist>
        <p>{local(c.estimate, l)}</p>
        {methods.map((k) => (
          <label key={k}>
            <input
              type="radio"
              required
              name="method"
              value={k}
              checked={selectedMethod === k}
              onChange={() => chooseMethod(k)}
            />{" "}
            {t(k)} <small>{local(c.methods[k].instructions, l)}</small>
          </label>
        ))}
      </fieldset>
      {quote && result?.summary && (
        <div aria-live="polite">
          {Object.entries(result.summary).map(([k, v]) => (
            <p key={k}>
              {t(k)} · {v} MAD
            </p>
          ))}
        </div>
      )}
      {(error || !methods.length) && (
        <p role="alert" style={{ color: "var(--error)" }}>
          {t("unavailable")}
        </p>
      )}
      <button
        className="action app-working"
        aria-busy={pending}
        disabled={!cart.length || pending || preview || !methods.length}
      >
        {t(pending ? "loading" : quote ? "submit" : "review")}
      </button>
    </form>
  );
}
export function Tracking({
  initialCode = "",
  l,
  confirmation,
  contact,
  preview,
}: {
  contact: boolean;
  preview: boolean;
  l: Locale;
  initialCode?: string;
  confirmation: boolean;
}) {
  const t = translator(l),
    [token, set] = useState(""),
    [result, show] = useState<Awaited<ReturnType<typeof track>>>(),
    [busy, start] = useTransition();
  useEffect(() => {
    const timer = setTimeout(() => {
      if (preview) return;
      const saved = initialCode || localStorage.getItem("web-receipt");
      if (saved) {
        set(saved);
        if (confirmation || initialCode)
          start(async () => show(await track(saved).catch(() => null)));
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [confirmation, initialCode, preview, start]);
  return (
    <form
      className="panel stack tracking"
      onSubmit={(e) => {
        e.preventDefault();
        if (!preview && !busy)
          start(async () => show(await track(token).catch(() => null)));
      }}
    >
      {confirmation && result && <CircleCheck size={50} />}
      <h1>{t(confirmation && result ? "success" : "track")}</h1>
      <p>{t("privacy")}</p>
      <label className="grid">
        {t("token")}
        <input
          dir="ltr"
          required
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={token}
          disabled={busy}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button
        className="action app-working"
        aria-busy={busy}
        disabled={busy || preview}
      >
        {t(busy ? "loading" : "track")}
      </button>
      {result === null
        ? t("empty")
        : result && (
            <div className="stack" aria-live="polite">
              <h2>
                <bdi>{result.number}</bdi> · <bdi>{result.total} MAD</bdi>
              </h2>
              <ol className="timeline">
                {(result.stage === "CANCELLED" || result.stage === "RETURNED"
                  ? [result.stage]
                  : [
                      "PENDING",
                      "CONFIRMED",
                      "PREPARING",
                      "SHIPPED",
                      "DELIVERED",
                    ].filter(
                      (x) =>
                        !result.pickup || x !== "SHIPPED" || result.stage === x,
                    )
                ).map((stage) => (
                  <li
                    key={stage}
                    aria-current={result.stage === stage ? "step" : undefined}
                  >
                    {t(stage)}
                  </li>
                ))}
              </ol>
              {result.items.map((x, i) => (
                <div key={i}>
                  {x.name} ·{" "}
                  <bdi>
                    {x.quantity} × {x.price} MAD
                  </bdi>
                </div>
              ))}
              <p>
                {t(result.pickup ? "pickup" : "delivery")} ·{" "}
                <bdi>{result.shipping} MAD</bdi> {result.carrier}{" "}
                {result.tracking}
              </p>
              {Number(result.discount) > 0 && (
                <p>
                  {t("discount")} · {result.discount} MAD
                </p>
              )}
              <p>
                {t(result.payment)} · {t(result.status)}
              </p>
              <div className="row">
                <Link href="/products">{t("continueShopping")}</Link>
                {contact && <a href="/contact">{t("contact")}</a>}
              </div>
            </div>
          )}
    </form>
  );
}
