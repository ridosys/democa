import { builtInPages, isBuiltInPage, type Config } from "./config";

export function pagePaths(c: Config) {
  return [
    ...builtInPages.filter(key => !c.deletedPages.includes(key)).map(key => "/" + key),
    ...c.pages.filter(p => p.slug && !isBuiltInPage(p.slug)).map(p => "/pages/" + p.slug),
  ];
}

// Also handle older menu links to /pages/about, query strings and fragments.
export function pageAvailable(c: Config, href: string) {
  if (!href.startsWith("/") || href.startsWith("//")) return true;
  const path = new URL(href, "https://store.invalid").pathname.replace(/\/+$/, "");
  const custom = path.startsWith("/pages/");
  let key = path.slice(custom ? 7 : 1);
  try {
    key = decodeURIComponent(key);
  } catch {
    return false;
  }
  if (isBuiltInPage(key) && c.deletedPages.includes(key)) return false;
  return !custom || c.pages.some(p => p.slug === key);
}

// Keep the draft intact so restoring a page restores its links as well.
export function storefrontPages(c: Config): Config {
  const visible = (href: string) => pageAvailable(c, href);
  const link = (href: string) => visible(href) ? href : "";
  return {
    ...c,
    pages: c.pages.filter(p => !isBuiltInPage(p.slug) || !c.deletedPages.includes(p.slug)),
    navigation: c.navigation.filter(x => visible(x.href) && visible(x.parent)),
    footer: c.footer.filter(x => visible(x.href)),
    social: c.social.filter(x => visible(x.href)),
    announcements: c.announcements.map(x => ({ ...x, href: link(x.href) })),
    sections: c.sections.map(s => ({
      ...s,
      slides: s.slides.map(a => ({ ...a, href: link(a.href), secondHref: link(a.secondHref) })),
    })),
  };
}

export function headerKeys(c: Config) {
  return (c.template === "grocery"
    ? ["", "products", "sale", "brands", "about", "contact"]
    : ["", "products", "about"]
  ).filter(key => pageAvailable(c, "/" + key));
}

export function headerHref(key: string) {
  return key === "sale" ? "/products?sale=1" : "/" + key;
}
