"use client";
import Image, { getImageProps } from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowRight,
  ShoppingCart,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { local, templates, type Config, type Section } from "./config";
import { translator } from "./labels";
import { ink } from "./presentation";
import type { Item } from "./service";
import type { Locale } from "@/i18n/config";

type Slide = Section["slides"][number];
type Props = {
  s: Section;
  c: Config;
  l: Locale;
  items: Item[];
  preview: boolean;
  footerActions?: React.ReactNode;
  purchase?: (p: Item) => void;
};
function photo(src: string, w: number) {
  return src.replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/,
    "$1c_limit,w_" + w + ",q_auto,f_auto/",
  );
}
function responsivePhoto(src: string) {
  if (src.startsWith("/")) {
    return getImageProps({
      src,
      alt: "",
      width: 2172,
      height: 724,
      sizes: "100vw",
    }).props.srcSet;
  }
  return [480, 900, 1500, 2100]
    .map((w) => photo(src, w) + " " + w + "w")
    .join(",");
}
function Art({
  a,
  src,
  alt,
  important,
  preview,
}: {
  a: Slide;
  src: string;
  alt: string;
  important: boolean;
  preview: boolean;
}) {
  const [small, set] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const parent = box.current?.closest(".storefront");
    if (!parent || (!preview && !a.videoUrl)) return;
    const observer = new ResizeObserver(([entry]) =>
      set(entry.contentRect.width <= 640),
    );
    observer.observe(parent);
    return () => observer.disconnect();
  }, [preview, a.videoUrl]);
  const custom = !!(a.desktop || a.mobile);
  return (
    <div className="feature-art" ref={box}>
      {a.videoUrl && !(small && a.mobile) ? (
        <video
          muted
          playsInline
          controls
          preload="metadata"
          poster={src || undefined}
          src={a.videoUrl}
          aria-label={alt}
        />
      ) : src ? (
        <picture>
          {a.mobile && (
            <source
              media={
                preview ? (small ? "all" : "not all") : "(max-width:640px)"
              }
              srcSet={
                a.mobile.startsWith("/")
                  ? responsivePhoto(a.mobile)
                  : photo(a.mobile, 960)
              }
            />
          )}
          <img
            alt={alt}
            src={src}
            onError={({ currentTarget: img }) => {
              if (!img.hasAttribute("srcset")) return;
              img.parentElement
                ?.querySelector("source")
                ?.removeAttribute("srcset");
              img.removeAttribute("srcset");
              img.src = src;
            }}
            srcSet={responsivePhoto(src)}
            sizes={custom ? "100vw" : "(max-width:640px) 90vw, 45vw"}
            loading={important ? "eager" : "lazy"}
            fetchPriority={important ? "high" : "auto"}
            style={{
              objectFit: custom ? a.fit : "contain",
              objectPosition: ["top", "bottom"].includes(a.position)
                ? a.focal + "% " + a.position
                : a.position + " " + a.focal + "%",
              transform: "scale(" + a.zoomFactor / 100 + ")",
            }}
          />
        </picture>
      ) : (
        <span className="monogram" aria-hidden>
          {Array.from(alt)[0]}
        </span>
      )}
    </div>
  );
}
export function Hero(props: Props) {
  const [now, tick] = useState(0);
  const { slides } = props.s;
  useEffect(() => {
    if (!slides.some((a) => a.starts || a.ends)) return;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      const time = Date.now();
      tick(time);
      const next = Math.min(
        ...slides
          .flatMap((a) => [Date.parse(a.starts), Date.parse(a.ends)])
          .filter((t) => t > time),
      );
      if (Number.isFinite(next))
        timer = setTimeout(refresh, Math.min(next - time, 2147483647));
    };
    timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [slides]);
  const active = slides.filter(
    (a) =>
      a.enabled &&
      (!a.starts || Date.parse(a.starts) <= now) &&
      (!a.ends || (now && Date.parse(a.ends) > now)),
  );
  return active.length ? (
    <Slider {...props} s={{ ...props.s, slides: active }} />
  ) : null;
}

function Slider({ s, c, l, items, preview, purchase, footerActions }: Props) {
  const t = translator(l),
    lead = s.kind === "hero" || s.kind === "carousel",
    spot = s.kind === "spotlight";
  const pool = s.items.length
    ? s.items.flatMap((id) => items.filter((p) => p.id === id))
    : [...items.filter((p) => p.featured), ...items.filter((p) => !p.featured)];
  const photos = pool.filter((p) => p.images[0]);
  const list = photos.length ? photos : pool;
  const [n, go] = useState(0),
    [paused, pause] = useState(false),
    [focused, focus] = useState(false),
    [hover, hold] = useState(false),
    start = useRef(0);
  const auto = templates[c.template].hero;
  const mode =
    s.slides[0].layout === "Auto"
      ? lead
        ? auto
        : spot
          ? "showcase"
          : "reverse"
      : s.slides[0].layout;
  const mosaic = ["bento", "duo", "trio"].includes(mode),
    market = mode === "marketplace";
  const count = mosaic
    ? 1
    : s.slides.length > 1
      ? s.slides.length
      : s.kind === "carousel" &&
          !s.slides[0].desktop &&
          !s.slides[0].mobile &&
          !s.slides[0].videoUrl
        ? Math.max(1, Math.min(list.length, 6))
        : 1;
  const index = n % count;
  const step = (delta: number) => {
    pause(true);
    go((index + delta + count) % count);
  };
  useEffect(() => {
    if (
      count < 2 ||
      !s.autoplay ||
      !c.flags.motion ||
      paused ||
      hover ||
      focused ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(
      () => go((x) => (x + 1) % count),
      s.duration * 1000,
    );
    return () => clearInterval(timer);
  }, [count, s.autoplay, s.duration, c.flags.motion, paused, hover, focused]);
  const a = s.slides[index] || s.slides[0];
  const custom = !!(a.desktop || a.mobile || a.videoUrl);
  const offset =
    lead || s.items.length ? 0 : spot ? Math.min(2, list.length - 1) : 1;
  const p =
    list.length && offset < list.length
      ? list[(index + offset) % list.length]
      : undefined;
  const name = local(c.name, l) || t("store");
  const title = local(a.title, l),
    description = local(a.description, l);
  if (
    !lead &&
    !custom &&
    !title &&
    !description &&
    !local(a.subtitle, l) &&
    !local(a.cta, l) &&
    !a.secondHref &&
    !p
  )
    return null;
  const layout = a.layout === "Auto" ? mode : a.layout;
  const dark = layout === "cinematic" && !custom;
  const bg =
    a.bg !== "#f2ede5"
      ? a.bg
      : dark
        ? c.colors.primary
        : layout === "organic"
          ? c.colors.background
          : layout === "marketplace"
            ? c.colors.primary
            : layout === "editorial"
              ? c.colors.surface
              : c.colors.background;
  const fg = ink(a.ink === "#153e32" ? c.colors.headingColor : a.ink, bg);
  const src = a.desktop || a.mobile || (!custom && p?.images[0]) || c.logo;
  const product = !custom && p;
  const heading =
    title ||
    (lead && local(c.slogan, l)) ||
    (spot && p?.title) ||
    (product && market && product.title) ||
    (lead && name) ||
    p?.title ||
    name;
  const detail =
    description ||
    (lead && local(c.description, l)) ||
    (product && product.title !== heading ? product.title : "") ||
    (spot && p?.description) ||
    "";
  const label =
    local(a.subtitle, l) ||
    (product && (market ? name : product.category)) ||
    (heading !== name ? name : "");
  const full =
    ["cinematic", "backdrop", "centered", "film"].includes(layout) && custom;
  const others =
    market || mosaic
      ? [...list.slice(index + offset + 1), ...list.slice(0, index + offset)]
          .filter((x) => x !== p)
          .slice(0, layout === "duo" ? 1 : 2)
      : [];
  const extra = mosaic && s.slides.length > 1 ? s.slides.slice(1, 4) : [];
  const side = extra.length || others.length;
  const style = {
    "--scene": bg,
    "--scene-ink": fg,
    "--banner-gap": a.bannerGap >= 0 ? a.bannerGap + "px" : undefined,
    "--side-card-gap": a.sideCardGap >= 0 ? a.sideCardGap + "px" : undefined,
    "--scene-height": a.height + "px",
    "--mobile-height": a.mobileHeight + "px",
    "--copy-width": a.copyWidth + "%",
    "--picture-width": a.imageWidth + "%",
    "--scene-pad": a.inset + "px",
    "--scene-radius":
      a.heroRadius === -1 ? "var(--radius)" : a.heroRadius + "px",
    "--scene-size": a.headlineSize ? a.headlineSize + "px" : "var(--heading)",
    "--scene-time": s.transition + "ms",
    "--align": layout === "centered" ? "center" : a.align,
    "--vertical": a.vertical,
    ...(a.customInk
      ? {
          "--button": a.ctaBackground,
          "--buttonText": ink(a.ctaInk, a.ctaBackground),
        }
      : dark || market
        ? {
            "--button": c.colors.surface,
            "--buttonText": ink(c.colors.text, c.colors.surface),
          }
        : {}),
  } as CSSProperties;
  const art = (
    <Art
      {...{
        a,
        src,
        alt: title || p?.title || name,
        important: lead && !footerActions,
        preview,
      }}
    />
  );
  const Heading = lead && !footerActions ? "h1" : "h2";
  return (
    <div
      className={"campaign " + layout}
      data-panorama={
        c.template === "grocery" &&
        layout === "split" &&
        ["/market.webp", "/grains.webp"].includes(src)
      }
      role={count > 1 ? "region" : undefined}
      aria-label={count > 1 ? t("slides") : undefined}
      onKeyDown={(e) => {
        if (count < 2 || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        e.preventDefault();
        step((e.key === "ArrowLeft" ? -1 : 1) * (l === "ar" ? -1 : 1));
      }}
      data-extra={!!side}
      data-bleed={a.bleed && !side}
      data-supporting={!lead && !spot}
      data-photo={custom}
      data-full={full}
      style={style}
      onMouseEnter={() => hold(true)}
      onMouseLeave={() => hold(false)}
      onFocus={() => focus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) focus(false);
      }}
    >
      <div
        className="campaign-main"
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const d = start.current - e.changedTouches[0].clientX;
          if (count > 1 && Math.abs(d) > 50)
            step(Math.sign(d) * (l === "ar" ? -1 : 1));
        }}
      >
        <div className="composition" key={index} data-transition={s.effect}>
          {art}
          {dark && list[1]?.images[0] && (
            <a className="counter-shot" href={"/products/" + list[1].slug}>
              <Image
                width={800}
                height={800}
                unoptimized
                src={photo(list[1].images[0], 800)}
                alt={list[1].title}
              />
            </a>
          )}
          {custom && (
            <div
              className="veil"
              style={{
                background: a.gradient
                  ? "linear-gradient(" +
                    (l === "ar" ? "270" : "90") +
                    "deg," +
                    a.overlay +
                    ",transparent)"
                  : a.overlay,
                opacity: a.opacity / 100,
              }}
            />
          )}
          <div className="campaign-text">
            {label && <small>{label}</small>}
            <Heading>
              {heading}{" "}
              {local(a.highlight, l) && <em>{local(a.highlight, l)}</em>}
            </Heading>
            {detail && (
              <p
                style={{
                  color: a.customInk ? ink(a.descriptionInk, bg) : undefined,
                }}
              >
                {detail}
              </p>
            )}
            {(spot || (product && market)) && p && c.flags.showPrice && (
              <strong dir="ltr">{p.price.toFixed(2)} MAD</strong>
            )}
            {footerActions ?? (
              <div className="row">
                {spot && p && purchase && p.available && c.flags.addButton ? (
                  <button className="action" onClick={() => purchase(p)}>
                    {local(a.cta, l) ||
                      t(p.groups.length ? "quickView" : "addButton")}
                    <ArrowRight size={17} />
                  </button>
                ) : (
                  a.href && (
                    <a
                      className="action"
                      href={
                        product && a.href === "/products" && !local(a.cta, l)
                          ? "/products/" + product.slug
                          : a.href
                      }
                    >
                      {local(a.cta, l) || t("shop")}
                      {c.template === "grocery" ? (
                        <ShoppingCart size={16} />
                      ) : (
                        <ArrowRight size={17} />
                      )}
                    </a>
                  )
                )}
                {a.secondHref && (
                  <a className="action secondary" href={a.secondHref}>
                    {local(a.second, l) || t("products")}
                  </a>
                )}
              </div>
            )}
          </div>
          {layout === "editorial" && !custom && list[1] && (
            <a className="inset-shot" href={"/products/" + list[1].slug}>
              <Image
                width={480}
                height={480}
                unoptimized
                src={photo(list[1].images[0] || src, 480)}
                alt={list[1].title}
              />
            </a>
          )}
          {layout === "organic" && !custom && (
            <span className="botanical" aria-hidden>
              ✳
            </span>
          )}
        </div>
        {count > 1 && (
          <div className="pager">
            {s.autoplay && c.flags.motion && (
              <button
                className="rotation"
                aria-label={t(paused ? "play" : "pause")}
                onClick={() => pause(!paused)}
              >
                {paused ? <Play size={15} /> : <Pause size={15} />}
              </button>
            )}
            {(s.arrows || (!s.dots && !s.autoplay)) && (
              <button aria-label={t("previous")} onClick={() => step(-1)}>
                <ChevronLeft />
              </button>
            )}
            {s.dots &&
              Array.from({ length: count }, (_, i) => (
                <button
                  className="dot"
                  key={i}
                  aria-current={i === index}
                  aria-label={t("slides") + " " + (i + 1)}
                  onClick={() => step(i - index)}
                />
              ))}
            {(s.arrows || (!s.dots && !s.autoplay)) && (
              <button aria-label={t("next")} onClick={() => step(1)}>
                <ChevronRight />
              </button>
            )}
          </div>
        )}
      </div>
      {!!side && (
        <div className="satellites">
          {extra.length
            ? extra.map((slide, i) => (
                <a
                  key={i}
                  href={slide.href || undefined}
                  style={{
                    background:
                      slide.bg === "#f2ede5" ? c.colors.background : slide.bg,
                    color: ink(
                      slide.ink === "#153e32"
                        ? c.colors.headingColor
                        : slide.ink,
                      slide.bg === "#f2ede5" ? c.colors.background : slide.bg,
                    ),
                  }}
                >
                  <Art
                    a={slide}
                    src={slide.desktop || slide.mobile}
                    alt={local(slide.title, l)}
                    important={false}
                    preview={preview}
                  />
                  <strong>
                    {local(slide.title, l) || local(slide.cta, l)}
                  </strong>
                </a>
              ))
            : others.map((x) => (
                <a href={"/products/" + x.slug} key={x.id}>
                  <span>
                    <small>{x.category}</small>
                    <strong>{x.title}</strong>
                    <ArrowRight size={16} />
                  </span>
                  {x.images[0] && (
                    <Image
                      width={800}
                      height={800}
                      unoptimized
                      src={photo(x.images[0], 440)}
                      alt=""
                    />
                  )}
                </a>
              ))}
        </div>
      )}
    </div>
  );
}
