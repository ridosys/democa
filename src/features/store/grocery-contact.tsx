"use client";

import { subjects, whatsappNumber } from "./contact-message";
import { submitContact } from "./public-actions";
import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Clock,
  Headset,
  Link2,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  PhoneCall,
  Send,
  UserRound,
} from "lucide-react";
import type { Locale } from "@/i18n/config";
import { local, type Config } from "./config";
import { translator } from "./labels";

function WhatsApp() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M12 1a11 11 0 1 1-5.3 20.64L1 23.1l1.5-5.58A11 11 0 0 1 12 1Zm0 1.9A9.1 9.1 0 0 0 4.54 17.2l-.88 3.25 3.32-.85A9.1 9.1 0 1 0 12 2.9Z"
      />
      <path d="M8.2 6.5c.4 0 .6.1.8.6l1.1 2.5c.16.37 0 .6-.3.98l-.75.92c.87 1.7 1.96 2.6 3.76 3.34l1.28-1.52c.2-.24.46-.27.8-.1l2.65 1.26c.55.3.15 1.65-.22 2.14-.69.9-2.2 1.45-3.4 1.1-3.43-.93-6.06-3.38-7.6-6.23-.8-1.66-.24-3.76.95-4.75.25-.2.64-.24.93-.24Z" />
    </svg>
  );
}

function NetworkIcon({ href }: { href: string }) {
  const host = new URL(href, "https://store.invalid").hostname
    .split(".")
    .slice(-2)
    .join(".");
  const mark = {
    "instagram.com": (
      <>
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle
          cx="12"
          cy="12"
          r="4.3"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="17.6" cy="6.5" r="1.2" />
      </>
    ),
    "facebook.com": (
      <path d="M14 22V13h3l.5-3.5H14V7.3c0-1.15.34-1.85 1.92-1.85H18V2.3a22 22 0 0 0-3-.25C11.85 2.05 10 4 10 7v2.5H7V13h3v9Z" />
    ),
    "youtube.com": (
      <path
        fillRule="evenodd"
        d="M2 6C3 4 5 4 12 4s9 0 10 2 1 10 0 12-3 2-10 2-9 0-10-2-1-10 0-12Zm8 2.5v7l6-3.5Z"
      />
    ),
    "tiktok.com": (
      <path d="M13 2h3.6c.25 2.9 2.1 4.75 5 5v3.7A9 9 0 0 1 16.6 9v6.5a6.6 6.6 0 1 1-7.5-6.55v3.8a2.9 2.9 0 1 0 3.9 2.75Z" />
    ),
  }[host];
  return mark ? (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      {mark}
    </svg>
  ) : (
    <Link2 size={20} />
  );
}

export function GroceryContact({
  c,
  l,
  preview,
}: {
  c: Config;
  l: Locale;
  preview: boolean;
}) {
  const t = translator(l);

  const page = c.pages.find((p) => p.slug === "contact");
  const title = local(page?.title, l);
  const number = whatsappNumber(c.whatsapp);
  const whatsapp = number && "https://wa.me/" + number;
  const social = c.social.filter((x) => x.href);
  const channels = [
    { name: "whatsapp", icon: <WhatsApp />, value: c.whatsapp, href: whatsapp },
    { name: "phone", icon: <Phone />, value: c.phone, href: "tel:" + c.phone },
    {
      name: "email",
      icon: <Mail />,
      value: c.email,
      href: "mailto:" + c.email,
    },
    { name: "hours", icon: <Clock />, value: local(c.hours, l) },
    {
      name: "address",
      icon: <MapPin />,
      value: local(c.address, l) || (c.mapUrl && t("mapUrl")),
      href: c.mapUrl,
    },
  ].filter((x) => x.value);
  return (
    <section className="grocery-contact">
      <Mail className="contact-watermark" aria-hidden strokeWidth={1.25} />
      <div className="contact-intro">
        <span>
          <Headset size={18} />
          {t("footerContact")}
        </span>
        <h1>
          {title || (
            <>
              {t("hereTo")} <em>{t("helpYou")}</em>
            </>
          )}
        </h1>
        <p>{local(page?.body, l) || t("contactLead")}</p>
      </div>
      <div className="contact-columns">
        <ContactForm l={l} preview={preview} grocery />
        {(channels.length > 0 || social.length > 0) && (
          <aside>
            <h2>{t("contactDetails")}</h2>
            {channels.map(({ name, icon, value, href }) => {
              const Tag = href ? "a" : "div";
              return (
                <Tag
                  key={name}
                  className="contact-channel"
                  href={href || undefined}
                  data-channel={name}
                >
                  <span>{icon}</span>
                  <div>
                    <strong>
                      {name === "whatsapp"
                        ? l === "ar"
                          ? "واتساب"
                          : "WhatsApp"
                        : t(name)}
                    </strong>
                    <bdi
                      dir={
                        ["email", "phone", "whatsapp"].includes(name)
                          ? "ltr"
                          : "auto"
                      }
                    >
                      {name === "hours"
                        ? value
                            .split(/(\d{1,2}:\d{2}\s*[-–—]\s*\d{1,2}:\d{2})/)
                            .map((part, i) =>
                              i % 2 ? (
                                <bdi key={i} dir="ltr">
                                  {part}
                                </bdi>
                              ) : (
                                part
                              ),
                            )
                        : value}
                    </bdi>
                  </div>
                </Tag>
              );
            })}
            {!!social.length && (
              <div className="contact-networks">
                <strong>
                  <Headset size={16} />
                  {t("followUs")}
                </strong>
                <div>
                  {social.map((x, i) => (
                    <a
                      key={i}
                      aria-label={local(x.label, l) || x.href}
                      href={x.href}
                    >
                      <NetworkIcon href={x.href} />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}

export function ContactForm({
  l,
  preview,
  grocery = false,
}: {
  l: Locale;
  preview: boolean;
  grocery?: boolean;
}) {
  const t = translator(l);
  const [length, count] = useState(0);
  const [state, setState] = useState<"idle" | "pending" | "sent" | "failed">(
    "idle",
  );
  const request = useRef("");
  const sending = useRef(false);
  const pending = state === "pending";
  const labels = {
    name: t("fullName"),
    phone: t("phoneNumber"),
    email: t("email"),
    subject: t("messageSubject"),
    message: l === "ar" ? "الرسالة" : t("message"),
  };

  if (state === "sent")
    return (
      <div className="panel stack contact-sent" role="status">
        <Check size={32} />
        <h2>{t("messageReceived")}</h2>
        <p>{t("messageThanks")}</p>
        <button className="action" onClick={() => setState("idle")}>
          {t("anotherMessage")}
        </button>
      </div>
    );
  return (
    <form
      className={grocery ? undefined : "panel stack contact-form"}
      aria-busy={pending}
      onChange={() => {
        if (!sending.current) request.current = "";
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (preview || sending.current) return;
        sending.current = true;
        setState("pending");
        try {
          request.current ||= crypto.randomUUID();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          const ok = await submitContact({
            ...data,
            locale: l,
            requestId: request.current,
          });
          if (ok) {
            request.current = "";
            count(0);
          }
          setState(ok ? "sent" : "failed");
        } catch {
          setState("failed");
        } finally {
          sending.current = false;
        }
      }}
    >
      <fieldset disabled={pending} className="contact-fields">
        <h2>
          <Send aria-hidden />
          {t("sendMessage")}
        </h2>
        <label>
          {labels.name}
          <b aria-hidden> *</b>
          <span>
            <UserRound />
            <input
              name="name"
              autoComplete="name"
              placeholder={t("enterName")}
              required
              pattern=".*\S.*"
              maxLength={100}
            />
          </span>
        </label>
        <label>
          {labels.phone}
          <b aria-hidden> *</b>
          <span>
            <PhoneCall />
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="0690 201 401"
              required
              pattern={String.raw`[+]?(?:[0-9][\s\-]*){8,15}`}
              maxLength={25}
            />
          </span>
        </label>
        <label>
          {labels.email}
          <span>
            <Mail />
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="example@mail.com"
              maxLength={180}
            />
          </span>
        </label>
        <label>
          {labels.subject}
          <b aria-hidden> *</b>
          <span>
            <select name="subject" required defaultValue="">
              <option value="" disabled>
                {t("chooseSubject")}
              </option>
              {subjects.map((key) => (
                <option key={key} value={key}>
                  {t(key)}
                </option>
              ))}
            </select>
            <ChevronDown />
          </span>
        </label>
        <label className="message-box">
          {labels.message}
          <b aria-hidden> *</b>
          <span>
            <MessageSquareText />
            <textarea
              name="message"
              placeholder={t("writeMessage")}
              required
              maxLength={1000}
              aria-describedby="message-count"
              onChange={(e) => {
                const el = e.currentTarget;
                count(el.value.length);
                el.setCustomValidity(
                  el.value && !el.value.trim() ? t("writeMessage") : "",
                );
              }}
            />
          </span>
          <small id="message-count" dir="ltr">
            {length} / 1000
          </small>
        </label>
        <div className="contact-submit">
          <button
            className={grocery ? undefined : "action"}
            disabled={preview || pending}
          >
            <Send size={18} />
            {t(pending ? "sendingMessage" : "sendMessage")}
          </button>
          {grocery && (
            <div aria-hidden className="letter">
              <i />
              <Check />
              <span />
            </div>
          )}
        </div>

        {state === "failed" && <p role="alert">{t("messageFailed")}</p>}
      </fieldset>
    </form>
  );
}
