import Link from "next/link";
import {
  Camera,
  Link2,
  Mail,
  MessageCircle,
  PackageSearch,
  ShoppingBag,
  Video,
} from "lucide-react";
import type { Locale } from "@/i18n/config";
import { local, type Config } from "./config";
import { Hero } from "./hero";
import { translator } from "./labels";

export function FooterBanner({
  c,
  l,
  preview,
}: {
  c: Config;
  l: Locale;
  preview: boolean;
}) {
  const t = translator(l);
  const { showBanner, googlePlayUrl, appStoreUrl, bannerMessage } =
    c.groceryFooter;
  const source = c.sections.find(
    (s) => s.visible && (s.kind === "carousel" || s.kind === "hero"),
  );
  if (!showBanner || !source) return null;
  const message = local(bannerMessage, l)
    ? bannerMessage
    : {
        ar: translator("ar")("footerTracking"),
        fr: translator("fr")("footerTracking"),
        en: translator("en")("footerTracking"),
      };
  const slides = source.slides.map((a) => ({
    ...a,
    layout: "split" as const,
    height: 320,
    bleed: false,
    desktop: a.desktop || "/market.webp",
    description: message,
    align: "start" as const,
  }));
  return (
    <div className="footer-promo">
      <Hero
        c={c}
        l={l}
        preview={preview}
        items={[]}
        s={{ ...source, slides, autoplay: false, arrows: true, dots: true }}
        footerActions={
          <div className="footer-badges">
            {appStoreUrl && (
              <a dir="ltr" href={appStoreUrl}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path
                    fill="currentColor"
                    d="M17 1c0 2.6-2 5-4.7 5 .1-2.5 2.2-4.9 4.7-5ZM21 17c-.6 1.9-2.8 6-5.1 6-1.3 0-2.2-.9-3.7-.9-1.4 0-2.4.9-3.7.9C6 23 2.8 17.6 2.8 12.9 2.8 9 5.3 6.6 8.4 6.6c1.4 0 2.8.9 3.8.9 1 0 2.5-1 4.2-1 1.8 0 3.5.9 4.5 2.3-3.7 2.2-3.6 6.3.1 8.2Z"
                  />
                </svg>
                <span>
                  <span className="badge-caption">Download on the</span>App Store
                </span>
              </a>
            )}
            {googlePlayUrl && (
              <a dir="ltr" href={googlePlayUrl}>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path fill="#42c9fa" d="M2 1v22l11-11Z" />
                  <path fill="#45d58c" d="M2 1l11 11 3-3Z" />
                  <path fill="#ffcc40" d="m13 12 3-3 6 3-6 3Z" />
                  <path fill="#fa4755" d="m2 23 11-11 3 3Z" />
                </svg>
                <span>
                  <span className="badge-caption">GET IT ON</span>Google Play
                </span>
              </a>
            )}
            {!appStoreUrl && !googlePlayUrl && (
              <>
                <Link href="/products">
                  <ShoppingBag />
                  {t("shop")}
                </Link>
                <Link href="/track-order">
                  <PackageSearch />
                  {t("track")}
                </Link>
              </>
            )}
          </div>
        }
      />
      <svg
        className="footer-wave"
        viewBox="0 0 1320 64"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          fill="var(--footer)"
          stroke="white"
          strokeWidth="6"
          d="M-5 25 C125 9 189 69 426 56 S618 46 846 51 S1175 -14 1325 20 V78 H-5Z"
        />
      </svg>
    </div>
  );
}

export function FooterSocial({ c, l }: { c: Config; l: Locale }) {
  const links = c.social.filter((x) => x.href);
  if (!links.length && !c.email && !c.whatsapp) return null;
  return (
    <div className="footer-social">
      {c.email && (
        <a href={"mailto:" + c.email} aria-label={c.email}>
          <Mail />
        </a>
      )}
      {c.whatsapp && (
        <a
          href={"https://wa.me/" + c.whatsapp.replace("+", "")}
          aria-label="WhatsApp"
        >
          <MessageCircle />
        </a>
      )}
      {links.map((x, i) => {
        const Icon = x.href.includes("instagram.")
          ? Camera
          : x.href.includes("youtube.")
            ? Video
            : Link2;
        const name = local(x.label, l) || x.href;
        return (
          <a key={i} href={x.href} title={name} aria-label={name}>
            <Icon />
            {Icon === Link2 && <span>{name}</span>}
          </a>
        );
      })}
    </div>
  );
}
