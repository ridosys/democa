import { z } from "zod";
import type { Locale } from "@/i18n/config";
export const text = z.string().trim().max(4000);
export const multi = z.object({
  ar: text.default(""),
  fr: text.default(""),
  en: text.default(""),
});
export type Multi = z.infer<typeof multi>;
export const blank = () => multi.parse({});
export function local(v: Multi | undefined, l: Locale) {
  return v?.[l] || v?.fr || v?.ar || v?.en || "";
}

export const slug = z
  .string()
  .trim()
  .regex(/^[\p{L}\p{N}_-]{1,120}$/u);
export const url = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => {
    if (!v) return true;
    if (/[\\\s\u0000-\u001f]/.test(v)) return false;
    try {
      const u = new URL(v, "https://store.invalid");
      return (
        (v.startsWith("/") &&
          !v.startsWith("//") &&
          u.origin === "https://store.invalid") ||
        (/^https:\/\//.test(v) &&
          u.protocol === "https:" &&
          !u.username &&
          !u.password)
      );
    } catch {
      return false;
    }
  });
export const image = url.refine(
  (v) => !v || v.startsWith("https://res.cloudinary.com/"),
);
export const color = z.string().regex(/^#[A-Fa-f0-9]{6}$/);
export const fonts = [
  "Cairo",
  "Tajawal",
  "Almarai",
  "IBM Plex Sans Arabic",
  "Noto Sans Arabic",
  "Inter",
  "Poppins",
  "Roboto",
  "Montserrat",
  "Playfair Display",
] as const;
export const palettes = {
  "Ocean Blue": ["#164ce5", "#e89928", "#f6f9ff", "#112344"],
  "Forest Green": ["#245545", "#c68646", "#fffaf2", "#202b26"],
  "Luxury Black": ["#141414", "#ad853f", "#faf9f7", "#171717"],
  "Warm Beige": ["#714c36", "#bf8245", "#fff6e9", "#30241c"],
  "Royal Purple": ["#6034af", "#dd6285", "#faf6ff", "#261644"],
  "Modern Orange": ["#c13c09", "#166663", "#fffcf6", "#251911"],
  Rose: ["#a42453", "#b56e46", "#fff5f7", "#331820"],
  Monochrome: ["#242424", "#626262", "#ffffff", "#141414"],
};
export function colors([p, a, b, t]: string[]) {
  return {
    headingColor: t,
    cardColor: "#ffffff",
    primary: p,
    secondary: a,
    accent: a,
    background: b,
    surface: "#ffffff",
    text: t,
    muted: "#596270",
    border: "#dce1e8",
    link: p,
    success: "#15754b",
    warning: "#924700",
    error: "#bf1825",
    header: b,
    nav: t,
    navHover: p,
    active: p,
    search: "#ffffff",
    cart: t,
    counter: a,
    button: p,
    buttonText: "#ffffff",
    buttonHover: t,
    secondaryButton: b,
    secondaryText: p,
    secondaryBorder: p,
    productTitle: t,
    price: p,
    oldPrice: "#71717a",
    discount: "#ac2739",
    newBadge: p,
    outOfStock: "#565d69",
    add: p,
    footer: p,
    footerText: "#f7f7f7",
    footerLink: "#ffffff",
    footerTitle: "#ffffff",
    announcement: p,
    announcementText: "#ffffff",
  };
}
// Appearance presets replace colors without replacing the storefront template.
export const brandPresets = {
  oceanBlue: palettes["Ocean Blue"],
  forestGreen: palettes["Forest Green"],
  royalPurple: palettes["Royal Purple"],
  rosePink: palettes.Rose,
  luxuryBlack: palettes["Luxury Black"],
};

export function applyBrandPreset(
  store: Config,
  key: keyof typeof brandPresets,
) {
  const palette = colors(brandPresets[key]);
  const defaults = slide();
  return {
    colors: palette,
    sections: store.sections.map((section) => ({
      ...section,
      slides: section.slides.map((banner) => ({
        ...banner,
        // Use the layout's automatic foreground and background again.
        bg: defaults.bg,
        ink: defaults.ink,
        customInk: false,
        descriptionInk: palette.text,
        ctaBackground: palette.button,
        ctaInk: palette.buttonText,
        overlay: palette.background,
      })),
    })),
  };
}

export const baseColors = colors(palettes["Forest Green"]);
export const ranges = {
  width: [1280, 760, 2000],
  padding: [24, 4, 90],
  mobilePadding: [14, 4, 32],
  sectionGap: [32, 0, 100],
  gap: [16, 4, 48],
  radius: [12, 0, 48],
  buttonRadius: [8, 0, 48],
  imageRadius: [10, 0, 48],
  cardRadius: [10, 0, 48],
  inputRadius: [6, 0, 40],
  borderWidth: [1, 0, 5],
  shadow: [4, 0, 30],
  logoWidth: [120, 32, 290],
  logoHeight: [48, 24, 130],
  size: [16, 12, 22],
  heading: [40, 18, 80],
  subheading: [24, 14, 48],
  weight: [400, 300, 900],
  headingWeight: [700, 300, 900],
  lineHeight: [155, 110, 220],
  letterSpacing: [0, 0, 5],
  buttonSize: [14, 11, 24],
  titleSize: [16, 12, 28],
  priceSize: [17, 12, 32],
  desktop: [4, 1, 6],
  tablet: [3, 1, 4],
  mobile: [2, 1, 3],
  rotation: [6, 2, 60],
  reservationMinutes: [60, 5, 1440],
};
export const switches = {
  cartDrawer: true,
  bottomNav: false,
  fullWidth: false,
  motion: true,
  sticky: false,
  transparent: false,
  searchBar: true,
  expandSearch: true,
  categories: true,
  mega: false,
  cartIcon: true,
  wishlist: true,
  account: true,
  language: true,
  showPhone: false,
  showWhatsApp: false,
  announce: false,
  secondImage: true,
  category: false,
  brand: false,
  showPrice: true,
  compare: true,
  percentage: true,
  availability: true,
  stock: false,
  badges: true,
  heart: true,
  quickView: true,
  addButton: true,
  quantity: false,
  paymentIcons: true,
};
export const choices = {
  categoryStyle: [
    "Auto",
    "circles",
    "tiles",
    "icons",
    "strips",
    "editorial",
    "asymmetric",
    "square",
    "slider",
  ],
  footerStyle: ["columns", "compact"],
  headingFont: ["Auto", ...fonts],
  bodyFont: ["Auto", ...fonts],
  arabicFont: ["Cairo", ...fonts.slice(1, 5)],
  latinFont: ["Inter", ...fonts.slice(6)],
  logoAlign: ["start", "center", "end"],
  navPosition: ["inline", "below"],
  card: ["modern", "minimal", "classic", "premium", "natural", "grocery"],
  aspect: ["4/3", "1/1", "3/4", "16/9"],
  hover: ["zoom", "lift", "none"],
  addStyle: ["full", "icon", "floating", "hover"],
};
function shape<T extends Record<string, unknown>, S extends z.ZodType>(
  source: T,
  make: (key: keyof T) => S,
) {
  return z.object(
    Object.fromEntries(Object.keys(source).map((k) => [k, make(k)])) as Record<
      keyof T,
      S
    >,
  );
}
export const types = [
  "hero",
  "carousel",
  "featured",
  "new",
  "best",
  "sale",
  "categories",
  "brands",
  "promo",
  "imageText",
  "text",
  "video",
  "benefits",
  "testimonials",
  "faq",
  "newsletter",
  "contact",
  "social",
  "collection",
  "spotlight",
  "viewed",
] as const;
export type SectionKind = (typeof types)[number];
export const bannerKinds: readonly SectionKind[] = [
  "hero",
  "carousel",
  "promo",
  "imageText",
  "spotlight",
];
export const alignment = z.enum(["start", "center", "end"]);
export const layouts = [
  "Auto",
  "split",
  "backdrop",
  "centered",
  "showcase",
  "cinematic",
  "editorial",
  "marketplace",
  "bento",
  "organic",
  "film",
  "duo",
  "trio",
  "reverse",
] as const;
export const arrangements = [
  "Auto",
  "grid",
  "rail",
  "tabs",
  "lead",
  "pair",
  "cards",
  "plain",
] as const;
const date = z.string().datetime().or(z.literal(""));
export const benefitIcons = [
  "Auto",
  "supportIcon",
  "qualityIcon",
  "paymentIcon",
  "deliveryIcon",
  "secureIcon",
] as const;
export const banner = z.object({
  enabled: z.boolean().default(true),
  starts: date.default(""),
  ends: date.default(""),
  benefitIcon: z.enum(benefitIcons).default("Auto"),
  title: multi,
  subtitle: multi,
  description: multi,
  layout: z.enum(layouts).default("Auto"),
  highlight: multi.default(blank()),
  bleed: z.boolean().default(false),
  vertical: z.enum(["start", "center", "end"]).default("center"),
  bannerGap: z.number().int().min(-1).max(160).default(-1),
  sideCardGap: z.number().int().min(-1).max(160).default(-1),
  mobileHeight: z.number().min(180).max(800).default(380),
  copyWidth: z.number().min(25).max(100).default(90),
  imageWidth: z.number().min(30).max(70).default(50),
  zoomFactor: z.number().min(100).max(200).default(100),
  inset: z.number().min(0).max(120).default(44),
  heroRadius: z.number().min(-1).max(64).default(-1),
  headlineSize: z.number().min(0).max(110).default(0),
  customInk: z.boolean().default(false),
  descriptionInk: color.default("#252525"),
  ctaBackground: color.default("#181818"),
  ctaInk: color.default("#ffffff"),
  gradient: z.boolean().default(false),
  videoUrl: image.default(""),
  desktop: image.or(z.enum(["/grocery.webp", "/market.webp", "/grains.webp"])),
  mobile: image.or(z.literal("/grocery.webp")),
  bg: color,
  ink: color,
  overlay: color,
  opacity: z.number().min(0).max(100),
  position: z.enum(["left", "center", "right", "top", "bottom"]),
  fit: z.enum(["cover", "contain"]),
  focal: z.number().min(0).max(100),
  height: z.number().min(120).max(900),
  align: alignment,
  cta: multi,
  href: url,
  second: multi,
  secondHref: url,
});
export function slide() {
  return banner.parse({
    title: blank(),
    subtitle: blank(),
    description: blank(),
    desktop: "",
    mobile: "",
    bg: "#f2ede5",
    ink: "#153e32",
    overlay: "#ffffff",
    opacity: 10,
    position: "center",
    fit: "cover",
    focal: 50,
    height: 370,
    align: "start",
    cta: blank(),
    href: "/products",
    second: blank(),
    secondHref: "",
  });
}
const sectionBase = z.object({
  categoryFilter: z.string().max(180).default(""),
  arrangement: z.enum(arrangements).default("Auto"),
  spacing: z.number().min(0).max(120).default(0),
  effect: z.enum(["fade", "slide", "none"]).default("fade"),
  visible: z.boolean(),
  mobile: z.boolean(),
  slides: z.array(banner).min(1).max(12),
  items: z.array(z.string().max(100)).max(100),
  autoplay: z.boolean(),
  duration: z.number().min(2).max(60),
  transition: z.number().min(0).max(3000),
  arrows: z.boolean(),
  dots: z.boolean(),
});
export const section = sectionBase.extend({ kind: z.enum(types) });
export type Section = z.infer<typeof section>;
export function block(kind: Section["kind"]): Section {
  return {
    kind,
    categoryFilter: "",
    arrangement: "Auto",
    spacing: 0,
    effect: "fade",
    visible: true,
    mobile: true,
    slides: [slide()],
    items: [],
    autoplay: true,
    duration: 6,
    transition: 450,
    arrows: true,
    dots: true,
  };
}
export const link = z.object({
  label: multi,
  href: url,
  parent: text,
  column: text,
});

export const amount = z.number().min(0).max(9999999).multipleOf(0.01);
export const paymentKeys = ["cod", "bank", "pickup"] as const;
const payment = z.object({ enabled: z.boolean(), instructions: multi });
export const checkoutFields = [
  "region",
  "email",
  "city",
  "address",
  "extra",
  "postal",
  "instructions",
  "notes",
] as const;
export const optionalCheckoutFields = [...checkoutFields, "coupon"] as const;
export type CheckoutField = (typeof optionalCheckoutFields)[number];

export const footerAlignments = [
  "templateDefault",
  "start",
  "center",
  "end",
  "spread",
] as const;
const footerColumns = [
  "showBrands",
  "showIdentity",
  "showDescription",
  "showContact",
  "showCategories",
  "showCustomLinks",
] as const;
const footerLayout = z.object({
  footerOrder: z
    .array(z.enum(footerColumns))
    .length(footerColumns.length)
    .refine((order) => new Set(order).size === footerColumns.length)
    .default([...footerColumns]),
  footerAlignment: z.enum(footerAlignments).default("templateDefault"),
  footerGap: z.number().int().min(-1).max(160).default(-1),
  footerPadding: z.number().int().min(-1).max(120).default(-1),
  showIdentity: z.boolean().default(true),
  showDescription: z.boolean().default(true),
  showContact: z.boolean().default(true),
  showCategories: z.boolean().default(true),
  showBrands: z.boolean().default(true),
  showCustomLinks: z.boolean().default(true),
  showBottomLinks: z.boolean().default(true),
  showLanguage: z.boolean().default(true),
  showPayments: z.boolean().default(true),
  showCopyright: z.boolean().default(true),
});

export const builtInPages = ["about", "contact", "faq"] as const;
export type BuiltInPage = (typeof builtInPages)[number];
export function isBuiltInPage(slug: string): slug is BuiltInPage {
  return builtInPages.some((key) => key === slug);
}

const schema = z.object({
  version: z.literal(1),
  template: z.enum([
    "modern",
    "minimal",
    "classic",
    "premium",
    "natural",
    "grocery",
  ]),
  name: multi,
  short: multi,
  description: multi,
  slogan: multi,
  logo: image,
  alternative: image,
  mobileLogo: image,
  favicon: image,
  share: image,
  footerLogo: image,
  groceryFooter: z.object({
    showBanner: z.boolean().default(true),
    googlePlayUrl: url.refine(v => !v || v.startsWith("https://play.google.com/")).default(""),
    appStoreUrl: url.refine(v => !v || v.startsWith("https://apps.apple.com/")).default(""),
    bannerMessage: multi.default(blank()),
  }).prefault({}),
  aboutImage: image.default(""),
  mapUrl: url.refine((v) => !v || v.startsWith("https://")).default(""),
  colors: z.preprocess(
    (v) => {
      if (!v || typeof v !== "object") return v;
      const x = v as Record<string, unknown>;
      return { headingColor: x.text, cardColor: x.surface, ...x };
    },
    shape(baseColors, () => color),
  ),
  sizes: shape(ranges, (k) =>
    z.number().int().min(ranges[k][1]).max(ranges[k][2]),
  ),
  flags: shape(switches, (k) =>
    k === "cartDrawer" || k === "bottomNav"
      ? z.boolean().default(switches[k])
      : z.boolean(),
  ),
  style: shape(choices, (k) =>
    z
      .string()
      .refine((s) => choices[k].includes(s))
      .prefault(
        k === "categoryStyle" || k === "footerStyle" ? choices[k][0] : "",
      ),
  ),
  homepageVersion: z.literal(2).optional(),
  sections: z.array(section).max(40).default([]),
  customNavigation: z.boolean().optional(),
  navigation: z.array(link).max(60),
  social: z.array(link).max(30),
  footer: z.array(link).max(60),
  footerLayout: footerLayout.prefault({}),
  announcements: z
    .array(z.object({ label: multi, href: url, starts: date, ends: date }))
    .max(20),
  phone: text,
  whatsapp: z.string().regex(/^\+?\d{0,18}$/),
  email: z
    .string()
    .trim()
    .pipe(z.email().or(z.literal(""))),
  address: multi,
  hours: multi,
  copyright: multi,
  deletedPages: z
    .array(z.enum(builtInPages))
    .max(builtInPages.length)
    .default([]),
  pages: z
    .array(
      z
        .object({
          slug,
          title: multi,
          body: multi,
          seo: multi,
          custom: z.literal(true).optional(),
        })
        .refine((p) => !p.custom || !isBuiltInPage(p.slug), { path: ["slug"] }),
    )
    .max(80 + builtInPages.length)
    .refine(
      (pages) => pages.filter((p) => !isBuiltInPage(p.slug)).length <= 80,
    ),
  seoTitle: multi,
  seoDescription: multi,
  maintenance: z.boolean(),
  message: multi,
  tier: z.enum(["price1", "price2", "price3", "custom"]),
  delivery: z.boolean(),
  pickup: z.boolean(),
  fee: amount,
  minimum: amount,
  free: amount,
  estimate: multi,
  carriers: text,
  zones: z
    .array(
      z.object({
        city: text,
        region: text,
        fee: amount,
        restricted: z.boolean(),
      }),
    )
    .max(200),
  methods: z.object({ cod: payment, bank: payment, pickup: payment }),
  hiddenFields: z
    .array(z.enum(optionalCheckoutFields))
    .max(optionalCheckoutFields.length)
    .default([]),
  required: z.array(z.enum(checkoutFields)).max(checkoutFields.length),
});
export const config = schema.transform((c) => {
  // Older published templates and drafts can still contain the retired signup block.
  c.sections = c.sections.filter((section) => section.kind !== "newsletter");
  c.required = c.required.filter((field) => !c.hiddenFields.includes(field));
  // Earlier "keep content" drafts can contain the empty product hero from
  // another theme. Only upgrade that exact placeholder, never merchant copy.
  if (c.template === "grocery") {
    const first = c.sections[0];
    if (
      first?.visible &&
      first.kind === "hero" &&
      first.slides.length === 1 &&
      !first.items.length &&
      JSON.stringify(first.slides[0]) ===
        JSON.stringify({ ...slide(), height: 430 })
    ) {
      const defaults = theme("grocery").sections;
      c.sections[0] = {
        ...defaults[0],
        mobile: first.mobile,
        spacing: first.spacing,
      };
      if (
        c.sections.length < 40 &&
        !c.sections.some((s) => s.kind === "benefits")
      )
        c.sections.splice(1, 0, defaults[1]);
    }
  }
  if (c.homepageVersion === 2) return c;
  // Legacy stores had no explicit marker for removed sections. Never revive a hidden hero.
  const defaults = theme(c.template);
  const signature = c.sections.map((x) => x.kind).join(",");
  const known = [
    "hero,featured,new",
    "text,new,categories",
    "categories,carousel,sale,new",
    "categories,carousel,sale,new,hero,featured",
    "hero,imageText,featured,best",
    "hero,categories,imageText,new",
  ];
  const untouched =
    known.includes(signature) &&
    c.sections.every(
      (x) => JSON.stringify(x) === JSON.stringify(section.parse(block(x.kind))),
    );
  const sections =
    !c.sections.length || untouched ? defaults.sections : [...c.sections];
  if (
    sections.length < 40 &&
    !sections.some((x) => x.kind === "hero" || x.kind === "carousel")
  )
    sections.unshift(defaults.sections[0]);
  return { ...c, sections, homepageVersion: 2 as const };
});
export type Config = z.infer<typeof schema>;
/** Keep unfinished contact text in the editor preview only. Never pass
 * invalid navigation, media or theme values through to the storefront. */
export function contactPreview(draft: Config, saved: Config): Config {
  const { phone, whatsapp, email } = draft;
  const rest = config.safeParse({
    ...draft,
    phone: "",
    whatsapp: "",
    email: "",
  });
  return { ...(rest.success ? rest.data : saved), phone, whatsapp, email };
}

export function checkoutFieldState(
  c: Config,
  field: CheckoutField,
  pickup = false,
) {
  const deliveryOnly = [
    "region",
    "city",
    "address",
    "extra",
    "postal",
  ].includes(field);
  const locked =
    !pickup &&
    ((field === "city" && c.zones.length > 0) ||
      (field === "region" && c.zones.some((zone) => !!zone.region)));
  const visible =
    !(pickup && deliveryOnly) && (locked || !c.hiddenFields.includes(field));
  const required =
    visible && field !== "coupon" && (locked || c.required.includes(field));
  return { visible, required, locked };
}

export const templates = {
  modern: {
    label: "modern",
    hero: "split",
    header: "balanced",
    category: "tiles",
    grid: "grid",
    detail: "studio",
    footer: "columns",
    motion: "rise",
    palette: "Forest Green",
    font: "Inter",
    arabic: "Cairo",
    add: "icon",
    aspect: "1/1",
    columns: 4,
    gap: 44,
    heading: 52,
    radius: 14,
    sections: [
      "hero",
      "categories",
      "best",
      "promo",
      "spotlight",
      "new",
      "brands",
      "benefits",
    ],
  },
  minimal: {
    label: "minimal",
    hero: "editorial",
    header: "quiet",
    category: "strips",
    grid: "rail",
    detail: "lookbook",
    footer: "compact",
    motion: "fade",
    palette: "Monochrome",
    font: "Montserrat",
    arabic: "Tajawal",
    add: "hover",
    aspect: "3/4",
    columns: 4,
    gap: 48,
    heading: 48,
    radius: 0,
    sections: [
      "hero",
      "collection",
      "new",
      "imageText",
      "categories",
      "featured",
      "text",
    ],
  },
  grocery: {
    label: "grocery",
    hero: "split",
    header: "search",
    category: "tiles",
    grid: "tabs",
    detail: "specs",
    footer: "directory",
    motion: "fast",
    palette: "Modern Orange",
    font: "Inter",
    arabic: "Cairo",
    add: "full",
    aspect: "1/1",
    columns: 4,
    gap: 18,
    heading: 32,
    radius: 12,
    sections: [
      "carousel",
      "benefits",
      "categories",
      "featured",
      "brands",
      "viewed",
    ],
  },
  classic: {
    label: "marketplace",
    hero: "marketplace",
    header: "search",
    category: "circles",
    grid: "tabs",
    detail: "specs",
    footer: "directory",
    motion: "fast",
    palette: "Ocean Blue",
    font: "Roboto",
    arabic: "Almarai",
    add: "full",
    aspect: "1/1",
    columns: 5,
    gap: 24,
    heading: 38,
    radius: 9,
    sections: [
      "carousel",
      "categories",
      "sale",
      "best",
      "promo",
      "collection",
      "new",
      "brands",
      "viewed",
      "benefits",
    ],
  },
  premium: {
    label: "luxury",
    hero: "cinematic",
    header: "masthead",
    category: "editorial",
    grid: "grid",
    detail: "signature",
    footer: "signature",
    motion: "cinema",
    palette: "Luxury Black",
    font: "Playfair Display",
    arabic: "Noto Sans Arabic",
    add: "icon",
    aspect: "4/3",
    columns: 4,
    gap: 54,
    heading: 56,
    radius: 0,
    sections: [
      "hero",
      "text",
      "featured",
      "imageText",
      "spotlight",
      "collection",
      "benefits",
    ],
  },
  natural: {
    label: "natural",
    hero: "organic",
    header: "artisan",
    category: "asymmetric",
    grid: "lead",
    detail: "origin",
    footer: "artisan",
    motion: "soft",
    palette: "Warm Beige",
    font: "Playfair Display",
    arabic: "Cairo",
    add: "full",
    aspect: "1/1",
    columns: 3,
    gap: 42,
    heading: 48,
    radius: 20,
    sections: [
      "hero",
      "categories",
      "featured",
      "text",
      "imageText",
      "benefits",
      "spotlight",
      "best",
      "testimonials",
      "faq",
    ],
  },
} as const;
export type TemplateId = keyof typeof templates;
function grocerySection(s: Section) {
  const label = (ar: string, fr: string, en: string) => ({ ar, fr, en });
  if (s.kind === "carousel") {
    s.autoplay = true;
    const shop = label("تسوق الآن", "Acheter", "Shop now");
    const offers = label("اكتشف العروض", "Voir les offres", "Explore deals");
    const main = {
      ...slide(),
      desktop: "/market.webp",
      mobile: "/grocery.webp",
      bleed: true,
      height: 350,
      inset: 16,
      align: "center" as const,
      bg: "#fff3e8",
      opacity: 0,
      title: label("مقاضيك اليومية", "Vos courses", "Daily groceries"),
      highlight: label("في مكان واحد", "au même endroit", "in one place"),
      subtitle: label(
        "جودة عالية · أسعار مناسبة",
        "Qualité et prix doux",
        "Quality at fair prices",
      ),
      description: label(
        "مواد غذائية، زيوت، حبوب وأكثر مع توصيل سريع",
        "Épicerie, huiles et céréales en livraison rapide",
        "Pantry staples, oils and grains delivered fast",
      ),
      cta: shop,
      second: offers,
      secondHref: "/products?sale=1",
    };
    s.slides = [
      main,
      {
        ...main,
        desktop: "/grains.webp",
        mobile: "",
        title: label("اكتشف", "Découvrez", "Browse"),
        highlight: label("أقسامنا", "nos rayons", "our aisles"),
        href: "/categories",
      },
      {
        ...main,
        desktop: "/grocery.webp",
        mobile: "",
        title: label("وفّر مع", "Profitez de", "Save with"),
        highlight: label("عروضنا", "nos offres", "our deals"),
        cta: offers,
        href: main.secondHref,
        second: shop,
        secondHref: "/products",
      },
    ];
  }
  if (s.kind === "benefits") {
    s.slides = [
      [
        label("خدمة الزبناء", "Service client", "Customer service"),
        label("تواصل معنا", "Contactez-nous", "Get in touch"),
      ],
      [
        label("جودة مضمونة", "Qualité garantie", "Quality guaranteed"),
        label("منتجات أصلية", "Produits authentiques", "Genuine products"),
      ],
      [
        label(
          "دفع عند الاستلام",
          "Paiement à la livraison",
          "Cash on delivery",
        ),
        label("آمن وموثوق", "Simple et sûr", "Safe and reliable"),
      ],
      [
        label("توصيل سريع", "Livraison rapide", "Fast delivery"),
        label("إلى باب منزلك", "À domicile", "To your door"),
      ],
    ].map(([title, description], i) => ({
      ...slide(),
      title,
      description,
      benefitIcon: benefitIcons[i + 1],
    }));
  }
  if (s.kind === "categories")
    s.slides[0].title = label(
      "الأقسام الرئيسية",
      "Nos rayons",
      "Shop by category",
    );
  if (s.kind === "featured")
    s.slides[0].title = label(
      "منتجات مميزة",
      "Produits en vedette",
      "Featured products",
    );
}

export function theme(template: TemplateId) {
  const d = templates[template];
  const sections = d.sections.map((kind) => {
    const s = block(kind);
    s.autoplay = false;
    if (kind === "carousel" || kind === "hero") {
      s.slides[0].height =
        template === "classic" ? 350 : template === "premium" ? 488 : 430;
      s.slides[0].bleed = ["minimal", "premium"].includes(template);
    }
    if (kind === "promo")
      s.slides[0].layout = template === "modern" ? "bento" : "duo";
    if (kind === "collection")
      s.arrangement =
        template === "classic"
          ? "tabs"
          : template === "minimal"
            ? "pair"
            : "rail";
    if (kind === "new" || kind === "featured") s.arrangement = d.grid;
    if (template === "grocery") grocerySection(s);
    return s;
  });
  const palette = colors(palettes[d.palette]);
  if (template === "grocery")
    Object.assign(
      palette,
      colors(["#bd4b00", "#e46000", "#ffffff", "#191a23"]),
      {
        search: "#f6f5f8",
        price: "#191a23",
        footer: "#fff9f5",
        footerText: "#22222c",
        footerLink: "#22222c",
        footerTitle: "#bd4b00",
        border: "#ecebf0",
      },
    );
  if (template === "natural")
    Object.assign(palette, {
      primary: "#244936",
      button: "#244936",
      footer: "#203e30",
      add: "#244936",
      link: "#244936",
      price: "#244936",
    });
  if (template === "modern")
    Object.assign(palette, {
      background: "#ffffff",
      header: "#ffffff",
      surface: "#f5f6f7",
      primary: "#161b20",
      text: "#15191c",
      button: "#141a20",
      add: "#141a20",
      footer: "#141a20",
      link: "#161b20",
      price: "#15191c",
      headingColor: "#15191c",
    });
  return {
    template,
    colors: palette,
    sections,
    style: {
      ...Object.fromEntries(Object.entries(choices).map(([k, v]) => [k, v[0]])),
      card: template,
      latinFont: d.font,
      arabicFont: d.arabic,
      aspect: d.aspect,
      addStyle: d.add,
      navPosition: d.header === "search" ? "below" : "inline",
      footerStyle: template === "minimal" ? "compact" : "columns",
      logoAlign: template === "premium" ? "center" : "start",
    } as Config["style"],
    sizes: {
      ...Object.fromEntries(Object.entries(ranges).map(([k, v]) => [k, v[0]])),
      ...(template === "grocery" && {
        width: 1160,
        gap: 12,
        size: 14,
        subheading: 22,
        titleSize: 13,
        priceSize: 13,
        buttonSize: 12,
      }),
      desktop: d.columns,
      sectionGap: d.gap,
      heading: d.heading,
      radius: d.radius,
      cardRadius: d.radius,
      imageRadius: d.radius,
      buttonRadius: template === "modern" ? 32 : d.radius,
      shadow: 0,
      headingWeight:
        template === "grocery"
          ? 800
          : template === "minimal"
            ? 500
            : template === "premium"
              ? 600
              : 700,
    } as Config["sizes"],
    flags: {
      ...switches,
      sticky: true,
      announce: template !== "minimal" && template !== "grocery",
      brand: template === "classic",
      mega: d.header === "search",
      quantity: template === "classic",
      expandSearch: d.header !== "search",
      badges: true,
      availability: true,
      quickView: true,
      category: template === "grocery",
    },
  };
}
export function applyTemplate(
  c: Config,
  id: TemplateId,
  complete: boolean,
): Config {
  const next = theme(id),
    old = theme(c.template);
  const sizes = {
    ...next.sizes,
    reservationMinutes: c.sizes.reservationMinutes,
  };
  if (complete) {
    if (id === "grocery" && c.colors.primary !== old.colors.primary) {
      for (const key of keys(next.colors))
        if (next.colors[key] === next.colors.primary && key !== "primary")
          next.colors[key] = c.colors.primary;
      next.colors.primary = c.colors.primary;
      next.colors.accent = c.colors.primary;
    }
    return { ...c, ...next, sizes, homepageVersion: 2 };
  }
  function keep<T extends Record<string, string | number | boolean>>(
    current: T,
    base: T,
    replacement: T,
  ) {
    return {
      ...replacement,
      ...Object.fromEntries(
        Object.entries(current).filter(([k, v]) => v !== base[k]),
      ),
    };
  }
  const sections = c.sections.map((s) => {
    const prev = old.sections.find((x) => x.kind === s.kind),
      target = next.sections.find((x) => x.kind === s.kind);
    if (!prev || !target) return s;
    return {
      ...s,
      arrangement:
        s.arrangement === prev.arrangement ? target.arrangement : s.arrangement,
      slides: s.slides.map((a) => ({
        ...a,
        height:
          a.height === prev.slides[0].height
            ? target.slides[0].height
            : a.height,
        bleed:
          a.bleed === prev.slides[0].bleed ? target.slides[0].bleed : a.bleed,
      })),
    };
  });
  return {
    ...c,
    template: id,
    sections,
    colors: keep(c.colors, old.colors, next.colors),
    style: keep(c.style, old.style, next.style),
    flags: keep(c.flags, old.flags, next.flags),
    sizes: keep(c.sizes, old.sizes, sizes),
  };
}
export function initial(name = ""): Config {
  const instructions = blank();
  return config.parse({
    ...theme("modern"),
    version: 1,
    homepageVersion: 2,
    name: { ...blank(), fr: name },
    short: blank(),
    description: blank(),
    slogan: blank(),
    logo: "",
    mobileLogo: "",
    alternative: "",
    favicon: "",
    share: "",
    footerLogo: "",

    navigation: [],
    social: [],
    footer: [],
    announcements: [],
    phone: "",
    whatsapp: "",
    email: "",
    address: blank(),
    hours: blank(),
    copyright: blank(),
    pages: [],
    seoTitle: blank(),
    seoDescription: blank(),
    maintenance: false,
    message: blank(),
    tier: "price1",
    delivery: true,
    pickup: false,
    fee: 0,
    minimum: 0,
    free: 0,
    estimate: blank(),
    carriers: "",
    zones: [],
    methods: {
      cod: { enabled: true, instructions },
      bank: { enabled: false, instructions },
      pickup: { enabled: false, instructions },
    },
    required: ["address", "city"],
  });
}
export const listingContent = z.object({
  title: multi,
  description: multi,
  seo: multi,
  specs: multi,
  packaging: multi.default(blank()),
  gallery: z.array(image).max(12),
  related: z.array(z.string()).max(40),
});
export const emptyListing = {
  title: blank(),
  description: blank(),
  seo: blank(),
  specs: blank(),
  packaging: blank(),
  gallery: [],
  related: [],
};
export const tabs = [
  "overview",
  "appearance",
  "homepage",
  "products",
  "orders",
  "inbox",
  "couriers",
  "navigation",
  "shipping",
  "payments",
  "discounts",
  "pages",
  "seo",
  "settings",
] as const;
export type Tab = (typeof tabs)[number];
export const path = "/dashboard/ecommerce";
export const keys = <T extends object>(obj: T) =>
  Object.keys(obj) as Array<keyof T & string>;
