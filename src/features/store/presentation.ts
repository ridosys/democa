import type { Config } from "./config";
function luminance(hex: string) {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
export function ink(text: string, bg: string) {
  const a = luminance(text) + 0.05,
    b = luminance(bg) + 0.05;
  return Math.max(a, b) / Math.min(a, b) >= 4.5
    ? text
    : b > 0.179
      ? "#000000"
      : "#ffffff";
}
export function tokens(colors: Config["colors"]) {
  const pairs = {
    buttonText: "button",
    secondaryText: "secondaryButton",
    text: "background",
    headingColor: "background",
    footerText: "footer",
    footerLink: "footer",
    footerTitle: "footer",
    nav: "header",
    navHover: "header",
    active: "header",
    cart: "header",
    price: "cardColor",
    productTitle: "cardColor",
    announcementText: "announcement",
  } as const;
  const result = { ...colors };
  for (const key of Object.keys(pairs) as (keyof typeof pairs)[])
    result[key] = ink(colors[key], colors[pairs[key]]);
  return {
    ...result,
    hoverInk: ink(colors.buttonText, colors.buttonHover),
    counterInk: ink("#ffffff", colors.counter),
    addInk: ink(colors.buttonText, colors.add),
  };
}
