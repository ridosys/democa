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
