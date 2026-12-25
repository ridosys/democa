import { createRequire } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const load = createRequire(import.meta.url);
process.env.NODE_ENV = "test";
const { initial, config, theme, block } = load(
  "../src/features/store/config.ts",
);
const { tokens } = load("../src/features/store/presentation.ts");
const stub = (path, exports) => {
  load.cache[load.resolve(path)] = { exports };
};
stub("../src/i18n/locale-provider.tsx", { useLocale: () => ({}) });
stub("../src/features/store/public-actions.ts", {});
stub("../src/features/store/shop.css", {});
const { Shop } = load("../src/features/store/shop.tsx");
const src = "https://res.cloudinary.com/test/image/upload/v1/portrait.webp";
const item = {
  id: "p",
  slug: "p",
  title: "منتج ".repeat(40),
  images: [src],
  price: 10,
  compare: 20,
  category: "Food",
  categorySlug: "food",
  available: true,
  groups: [],
  related: [],
};

test("published v1 banners and theme tokens load without resaving", () => {
  const c = initial();
  delete c.flags.cartDrawer;
  delete c.flags.bottomNav;
  delete c.colors.headingColor;
  delete c.colors.cardColor;
  delete c.style.categoryStyle;
  delete c.style.footerStyle;
  const banner = c.sections[0].slides[0];
  delete banner.videoUrl;
  delete banner.layout;
  banner.desktop = src;
  const migrated = config.parse(c);
  assert.equal(migrated.sections[0].slides[0].desktop, src);
  assert.equal(migrated.sections[0].slides[0].layout, "Auto");
  assert.equal(migrated.colors.cardColor, c.colors.surface);
  assert.equal(migrated.flags.cartDrawer, true);
  assert.equal(
    tokens({ ...migrated.colors, button: "#ffffff", buttonText: "#ffffff" })
      .buttonText,
    "#000000",
  );
});
for (const template of ["modern", "premium", "classic", "minimal", "natural"]) {
  test(
    template + " shares theme, catalog and responsive banners with preview",
    () => {
      const c = config.parse({
        ...initial("Demo"),
        ...theme(template),
        sections: [block("hero"), block("categories"), block("new")],
      });
      const items = [
        item,
        {
          ...item,
          id: "missing",
          slug: "missing",
          images: [],
          available: false,
        },
      ];
      for (const l of ["ar", "fr", "en"]) {
        const props = { c, l, items, best: [], page: "/" };
        const html = renderToStaticMarkup(createElement(Shop, props));
        assert.ok(html.includes('data-theme="' + template + '"'));
        assert.ok(html.includes(l === "ar" ? 'dir="rtl"' : 'dir="ltr"'));
        assert.match(html, /object-fit:contain/);
        assert.match(html, /−50%/);
        assert.ok(html.includes("/products/missing"));
      }
      c.sections[0].slides[0].desktop = src.replace("portrait", "landscape");
      c.sections[0].slides[0].mobile = src;
      c.sections[1].visible = false;
      for (const preview of [undefined, () => {}]) {
        const html = renderToStaticMarkup(
          createElement(Shop, {
            c,
            l: "en",
            items,
            best: [],
            page: "/",
            preview,
          }),
        );
        assert.match(html, /landscape.webp/);
        assert.doesNotMatch(html, /data-kind="categories"/);
      }
    },
  );
}
test("required product options, sold out states and empty cart", () => {
  const c = initial("Demo");
  const render = (page, p) =>
    renderToStaticMarkup(
      createElement(Shop, { c, l: "en", items: [p], page, best: [] }),
    );
  assert.match(
    render("/products/p", {
      ...item,
      groups: [
        {
          name: "Size",
          isRequired: true,
          options: [{ id: "M", name: "Medium", extra: 1 }],
        },
      ],
    }),
    /Medium/,
  );
  assert.doesNotMatch(
    render("/products/p", { ...item, available: false }),
    /data-buy/,
  );
  assert.match(render("/cart", item), /Your cart is empty/);
  assert.match(render("/categories/none", item), /Clear/);
});

test("supporting banners avoid duplicate hero photos and retain custom text", () => {
  const c = { ...initial("Demo"), ...theme("premium") };
  const render = () =>
    renderToStaticMarkup(
      createElement(Shop, { c, items: [item], l: "en", page: "/", best: [] }),
    );
  assert.doesNotMatch(render(), /data-supporting="true"/);
  c.sections[1].slides[0].title.en = "Story";
  assert.match(render(), /Story/);
});

test("legacy defaults gain heroes without reviving hidden or removed sections", () => {
  const c = initial("Store");
  delete c.homepageVersion;
  for (const sections of [
    [],
    [block("text"), block("new"), block("categories")],
  ]) {
    const migrated = config.parse({ ...c, template: "minimal", sections });
    assert.equal(migrated.sections[0].kind, "hero");
    assert.deepEqual(config.parse(migrated), migrated);
  }
  const hidden = { ...block("hero"), visible: false };
  assert.deepEqual(config.parse({ ...c, sections: [hidden] }).sections, [
    hidden,
  ]);
  assert.deepEqual(config.parse({ ...initial(), sections: [] }).sections, []);
});
test("preserve keeps customized sections, tokens and settings, full design replaces layout only", () => {
  const { applyTemplate, templates } = load("../src/features/store/config.ts");
  const c = initial("Merchant");
  c.colors.primary = "#121314";
  c.sections[0].slides[0].desktop = src;
  c.sections[1].visible = false;
  c.sizes.reservationMinutes = 89;
  for (const id of Object.keys(templates)) {
    const next = config.parse(applyTemplate(c, id, false));
    assert.equal(next.sections[0].slides[0].desktop, src);
    assert.equal(next.colors.primary, c.colors.primary);
    assert.equal(next.sections[1].visible, false);
    const full = config.parse(applyTemplate(c, id, true));
    assert.equal(full.sizes.reservationMinutes, 89);
    assert.deepEqual(full.sections, theme(id).sections);
    assert.deepEqual(full.name, c.name);
  }
});

test("all five presets replace the whole palette and keep store content", () => {
  const { applyBrandPreset, brandPresets, colors } = load("../src/features/store/config.ts");
  const original = initial("Store");
  original.colors.button = "#010203";
  original.sections[0].slides[0].customInk = true;
  original.sections[0].slides[0].title.en = "Our offer";
  assert.equal(Object.keys(brandPresets).length, 5);
  for (const [key, palette] of Object.entries(brandPresets)) {
    const result = applyBrandPreset(original, key);
    assert.deepEqual(result.colors, colors(palette));
    const banner = result.sections[0].slides[0];
    assert.equal(banner.customInk, false);
    assert.equal(banner.ctaBackground, result.colors.button);
    assert.equal(banner.title.en, "Our offer");
    assert.equal(config.safeParse({ ...original, ...result }).success, true);
  }
  assert.equal(original.colors.button, "#010203");
  assert.equal(original.sections[0].slides[0].customInk, true);
});

test("footer groups contacts and displays the WhatsApp number left to right", () => {
  const c = initial("Demo");
  c.whatsapp = "+212600000001";
  c.phone = "0600000002";
  c.email = "store@example.com";
  for (const l of ["ar", "fr", "en"]) {
    const html = renderToStaticMarkup(
      createElement(Shop, { c, l, items: [], best: [], page: "/" }),
    );
    const contact = html.split('class="footer-contact">')[1].split("</section>")[0];
    assert.ok(contact.includes('href="https://wa.me/212600000001"'));
    assert.ok(contact.includes('WhatsApp · <bdi dir="ltr">+212600000001</bdi>'));
    assert.ok(contact.includes('href="tel:0600000002"'));
    assert.ok(contact.includes('href="mailto:store@example.com"'));
  }
});

test("checkout visibility clears required flags and supports older stores", () => {
  const { Checkout } = load("../src/features/store/checkout.tsx");
  const old = initial("Store");
  delete old.hiddenFields;
  const c = config.parse(old);
  assert.deepEqual(c.hiddenFields, []);
  const render = (c) => renderToStaticMarkup(createElement(Checkout, {
    c, l: "en", preview: true, cart: [], clear() {}, coupon: "",
  }));
  assert.match(render(c), /name="address"/);
  const hidden = config.parse({ ...c, hiddenFields: ["address", "email", "coupon"] });
  assert.ok(!hidden.required.includes("address"));
  assert.doesNotMatch(render(hidden), /name="(address|email|coupon)"/);
  assert.match(render(hidden), /name="phone"/);
  assert.match(render(hidden), /name="city"/);
});

test("delivery zones lock routing fields for delivery only", () => {
  const { checkoutFieldState } = load("../src/features/store/config.ts");
  const c = initial("Store");
  c.zones = [{ region: "North", city: "Tangier", fee: 20, restricted: false }];
  c.hiddenFields = ["city", "region", "notes"];
  for (const field of ["city", "region"]) {
    assert.deepEqual(checkoutFieldState(c, field), { visible: true, required: true, locked: true });
    assert.deepEqual(checkoutFieldState(c, field, true), { visible: false, required: false, locked: false });
  }
  assert.equal(checkoutFieldState(c, "notes").visible, false);
});

test("unfinished email keeps unsaved contact details visible in the footer", () => {
  const { contactPreview } = load("../src/features/store/config.ts");
  const saved = initial("Store");
  const draft = { ...saved, phone: "0600000001", email: "shop@exam" };
  assert.equal(config.safeParse(draft).success, false);
  const c = contactPreview(draft, saved);
  const html = renderToStaticMarkup(
    createElement(Shop, { c, l: "ar", items: [], best: [], page: "/", preview() {} }),
  );
  const footer = html.split("<footer")[1];
  assert.ok(footer.includes("shop@exam"));
  assert.ok(footer.includes("0600000001"));
  assert.equal(config.parse({ ...draft, email: " shop@example.com " }).email, "shop@example.com");
  assert.equal(saved.email, "");
});

test("footer controls preserve content and older store layouts", () => {
  const legacy = initial("Shop");
  delete legacy.footerLayout;
  legacy.phone = "0600000001";
  const c = config.parse(legacy);
  const render = () => renderToStaticMarkup(createElement(Shop, {
    c, l: "en", items: [item], best: [], page: "/",
  })).split("<footer")[1].split("</footer>")[0];
  const before = render();
  assert.match(before, /data-align="templateDefault"/);
  assert.match(before, /tel:0600000001/);
  assert.match(before, /categories\/food/);
  assert.ok(before.indexOf("tel:0600000001") < before.indexOf("categories/food"));
  c.footerLayout.footerOrder.reverse();
  const reordered = render();
  assert.ok(reordered.indexOf("categories/food") < reordered.indexOf("tel:0600000001"));
  assert.deepEqual(config.parse(c).footerLayout.footerOrder, c.footerLayout.footerOrder);
  c.footerLayout.showContact = false;
  c.footerLayout.showCategories = false;
  c.footerLayout.footerGap = 48;
  c.footerLayout.footerPadding = 12;
  const after = render();
  assert.doesNotMatch(after, /tel:0600000001|categories\/food/);
  assert.match(after, /data-align="center"/);
  assert.match(after, /--footer-gap:48px/);
  assert.match(after, /--footer-padding:12px/);
  assert.equal(c.phone, "0600000001");
  assert.equal(c.flags.categories, true);
});

test("new templates and saved storefronts omit the newsletter block", () => {
  for (const template of ["modern", "minimal", "classic", "premium", "natural"]) {
    const design = theme(template);
    assert.ok(!design.sections.some(s => s.kind === "newsletter"));
    const c = config.parse({
      ...initial("Demo"),
      ...design,
      sections: [...design.sections, block("newsletter")],
    });
    assert.deepEqual(c.sections, design.sections);
    for (const preview of [undefined, () => {}]) {
      const html = renderToStaticMarkup(createElement(Shop, {
        c, l: "ar", items: [item], best: [], page: "/", preview,
      }));
      assert.doesNotMatch(html, /data-kind="newsletter"|النشرة البريدية/);
    }
  }
});

test("banner and side card gaps can be set independently", () => {
  const draft = initial();
  draft.sections = [block("hero")];
  Object.assign(draft.sections[0].slides[0], { bannerGap: 0, sideCardGap: 32 });
  const html = renderToStaticMarkup(createElement(Shop, {
    c: config.parse(draft), l: "ar", items: [item], best: [], page: "/",
  }));
  assert.match(html, /--banner-gap:0px/);
  assert.match(html, /--side-card-gap:32px/);
});

test("heroes with side cards stay aligned with the catalog in both directions", () => {
  const draft = initial();
  draft.sections = [block("hero")];
  const slide = draft.sections[0].slides[0];
  slide.bleed = true;
  const items = [item, { ...item, id: "second", slug: "second" }];
  for (const l of ["ar", "en"]) {
    for (const layout of ["marketplace", "bento", "split"]) {
      slide.layout = layout;
      const html = renderToStaticMarkup(createElement(Shop, {
        c: config.parse(draft), l, items, best: [], page: "/",
      }));
      const hasCards = layout !== "split";
      assert.ok(html.includes(`data-extra="${hasCards}" data-bleed="${!hasCards}"`));
    }
  }
});

test("grocery template uses catalog discounts and falls back to unfeatured items", () => {
  const c = config.parse({ ...initial("Market"), ...theme("grocery") });
  const render = (items, l) =>
    renderToStaticMarkup(createElement(Shop, { c, l, items, best: [], page: "/" }));
  const html = render([item], "ar");
  assert.match(html, /مقاضيك اليومية/);
  assert.match(html, /grocery\.webp/);
  assert.match(html, /class="grocery-offer"/);
  assert.match(html, /data-kind="featured".*\/products\/p/s);
  const pick = render([{ ...item, compare: 0 }], "fr");
  assert.match(pick, /Notre sélection/);
  assert.doesNotMatch(pick, /Offre spéciale/);
  assert.match(pick, /Vos courses/);
  assert.doesNotMatch(render([{ ...item, available: false }], "fr"), /class="grocery-offer"/);
});

test("built-in pages can be edited, removed from public links, and restored", () => {
  const { pageAvailable, pagePaths, storefrontPages } = load("../src/features/store/page-settings.ts");
  const { blank, builtInPages } = load("../src/features/store/config.ts");
  const legacy = initial("Merchant");
  delete legacy.deletedPages;
  const c = config.parse(legacy);
  const render = (page) => renderToStaticMarkup(createElement(Shop, {
    c: storefrontPages(c), l: "en", items: [], best: [], page,
  }));
  c.email = "help@example.com";
  assert.deepEqual(pagePaths(c), ["/about", "/contact", "/faq"]);
  for (const slug of builtInPages) {
    const href = "/" + slug;
    const alias = "/pages/" + slug;
    const title = { ...blank(), en: "Updated " + slug };
    c.pages.push({ slug, title, body: { ...blank(), en: "Edited content " + slug }, seo: blank() });
    assert.ok(render(href).includes("Edited content " + slug));
    assert.ok(render(href).includes("<h1>Updated " + slug + "</h1>"));
    assert.ok(render("/").includes('href="' + href + '"'));
    const entry = { href: href + "?from=menu", label: title, parent: "", column: "" };
    c.navigation = [entry];
    c.footer = [{ ...entry, href: alias + "#intro" }];
    c.sections[0].slides[0].href = href;
    c.deletedPages = [slug];
    assert.equal(pageAvailable(c, href), false);
    assert.equal(pageAvailable(c, alias), false);
    assert.ok(!pagePaths(c).includes(href));
    const visible = storefrontPages(c);
    assert.equal(visible.navigation.length, 0);
    assert.equal(visible.footer.length, 0);
    assert.equal(visible.sections[0].slides[0].href, "");
    assert.ok(!visible.pages.some(p => p.slug === slug));
    assert.ok(!render("/").includes('href="' + href + '"'));
    assert.ok(render("/").includes('href="/products"'));
    c.deletedPages = [];
    assert.equal(pageAvailable(c, href), true);
    assert.equal(storefrontPages(c).navigation[0].href, entry.href);
    assert.ok(render(href).includes("Edited content " + slug));
    c.navigation = [];
    c.footer = [];
  }
});

test("custom page slugs cannot replace built-ins and deleted custom links disappear", () => {
  const { blank } = load("../src/features/store/config.ts");
  const { pageAvailable, storefrontPages } = load("../src/features/store/page-settings.ts");
  const c = initial("Market");
  const custom = { custom: true, slug: "about", title: blank(), body: blank(), seo: blank() };
  assert.equal(config.safeParse({ ...c, pages: [custom] }).success, false);
  custom.slug = "about-us";
  c.pages = [custom];
  c.navigation = [{ href: "/pages/about-us", label: blank(), parent: "", column: "" }];
  assert.equal(pageAvailable(config.parse(c), "/pages/about-us"), true);
  c.pages = [];
  assert.equal(pageAvailable(c, "/pages/about-us"), false);
  assert.deepEqual(storefrontPages(c).navigation, []);
  assert.equal(pageAvailable(c, "/about"), true);
});

test("grocery campaigns respect activation, scheduling, and supported checkout methods", () => {
  const c = config.parse({ ...initial("Market"), ...theme("grocery") });
  const hero = c.sections[0];
  assert.equal(hero.autoplay, true);
  assert.equal(hero.duration, 6);
  const render = () => renderToStaticMarkup(createElement(Shop, {
    c, l: "en", items: [item], best: [], page: "/",
  }));
  assert.match(render(), /data-panorama="true"/);
  assert.match(render(), /market\.webp/);
  hero.slides[0].enabled = false;
  hero.slides[2].starts = "2099-01-01T00:00:00.000Z";
  c.methods.cod.enabled = false;
  c.delivery = false;
  const html = render();
  assert.match(html, /grains\.webp/);
  assert.doesNotMatch(html, /market\.webp|Cash on delivery|Fast delivery/);
  hero.slides[1].enabled = false;
  assert.doesNotMatch(render(), /class="campaign /);
});

test("grocery footer uses available links and the current year", () => {
  const c = config.parse({ ...initial("Market"), ...theme("grocery") });
  const render = () => renderToStaticMarkup(createElement(Shop, {
    c, l: "en", items: [], best: [], page: "/",
  })).split("<footer")[1];
  assert.match(render(), new RegExp("© " + new Date().getFullYear() + " Market"));
  assert.match(render(), /Quick links/);
  assert.doesNotMatch(render(), /Legal information/);
  assert.match(render(), /href="\/contact"/);
  c.pages.push({ slug:"terms", title: { en:"Terms", fr:"", ar:"" }, body:c.description, seo:c.description });
  assert.match(render(), /href="\/pages\/terms"/);
  c.footerLayout.showBottomLinks = false;
  assert.doesNotMatch(render(), /Quick links|Legal information/);
});

test("old grocery drafts replace only the untouched generic hero", () => {
  const { applyTemplate, slide } = load("../src/features/store/config.ts");
  const prior = initial("Market");
  prior.colors.primary = "#234567";
  const full = applyTemplate(prior, "grocery", true);
  assert.equal(full.colors.primary, prior.colors.primary);
  assert.equal(full.colors.button, prior.colors.primary);
  const hero = block("hero");
  hero.slides = [{...slide(), height:430}];
  const draft = {...full, sections:[hero, block("collection")]};
  const migrated = config.parse(draft);
  assert.deepEqual(migrated.sections.map(s => s.kind), ["carousel", "benefits", "collection"]);
  hero.slides[0].title.en = "Merchant campaign";
  assert.equal(config.parse(draft).sections[0].slides[0].title.en, "Merchant campaign");
  hero.visible = false;
  assert.equal(config.parse(draft).sections[0].visible, false);
});

test("grocery footer renders configured app links and hides the banner on request", () => {
  const c = config.parse({ ...initial("Market"), ...theme("grocery") });
  const render = () => renderToStaticMarkup(createElement(Shop, {
    c, l: "ar", items: [], best: [], page: "/contact",
  })).split("<footer")[1];
  assert.match(render(), /footer-wave/);
  assert.doesNotMatch(render(), /Google Play|App Store/);
  c.groceryFooter.googlePlayUrl = "https://play.google.com/store/apps/details?id=example";
  c.groceryFooter.appStoreUrl = "https://apps.apple.com/app/id1234";
  assert.match(render(), /Google Play/);
  assert.match(render(), /App Store/);
  c.groceryFooter.showBanner = false;
  assert.doesNotMatch(render(), /footer-wave|footer-badges/);
  assert.match(render(), /footer-language/);
});

test("grocery contact page uses configured channels and localized form controls", () => {
  const c = config.parse({...initial("Shop"), ...theme("grocery")});
  const render = (l) => renderToStaticMarkup(createElement(Shop, {
    c, l, items: [], best: [], page: "/contact",
  })).split("<main")[1].split("</main>")[0];
  assert.match(render("ar"), /<form/);
  c.email = "contact@example.com";
  assert.match(render("en"), /Send us a message/);
  c.whatsapp = "+212600000001";
  const html = render("ar");
  assert.match(html, /أرسل لنا رسالة/);
  assert.match(html, /href="https:\/\/wa.me\/212600000001"/);
  assert.match(html, /name="subject" required/);
  assert.match(html, /maxLength="1000"/i);
  assert.match(render("fr"), /Envoyez-nous un message/);
  c.pages.push({slug:"contact",title:{en:"Reach us"},body:{en:"Store help"},seo:{}});
  assert.match(render("en"), /<h1>Reach us<\/h1><p>Store help<\/p>/);
});

test("header defaults, custom links, and deliberately empty menus survive saving", () => {
  const { storefrontPages } = load("../src/features/store/page-settings.ts");
  const c = { ...initial("Demo"), ...theme("grocery") };
  c.flags.categories = false;
  function menu() {
    const html = renderToStaticMarkup(createElement(Shop, {
      c: storefrontPages(config.parse(c)), l: "en", items: [item], best: [], page: "/",
    }));
    return html.match(/<header[^>]*>[\s\S]*?<nav[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";
  }
  assert.match(menu(), /href="\/products"/);
  c.navigation = [{ label: { en: "My link" }, href: "/contact", parent: "", column: "" }];
  assert.match(menu(), /My link/);
  assert.doesNotMatch(menu(), /href="\/products"/);
  c.customNavigation = true;
  c.deletedPages = ["contact"];
  assert.equal(menu(), "");
  c.navigation = [];
  assert.equal(menu(), "");
  c.customNavigation = false;
  assert.match(menu(), /href="\/products"/);
});
