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
