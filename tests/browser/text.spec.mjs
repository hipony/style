// The behavior of the code, table, and callout layers. The screenshots of
// specimen.spec.mjs check their look.
import { expect, test } from "@playwright/test";
import tokens from "../../dist/tokens.json" with { type: "json" };
import { open, openMarkup } from "./pages.mjs";

const DESKTOP = { colorScheme: "light", viewport: { width: 1440, height: 900 } };
const PHONE = { colorScheme: "light", viewport: { width: 390, height: 844 } };

test.use(DESKTOP);

/** The computed form of an opaque color token in the light theme. */
function lightColor(name) {
  const channels = tokens.themes.light[`--h-${name}`].match(/[0-9a-f]{2}/gi).map((pair) => Number.parseInt(pair, 16));
  return `rgb(${channels.join(", ")})`;
}

/** The text color of each code token in the element `scope`, by its class. */
const tokenColors = (page, scope) =>
  page.evaluate(
    ([selector, names]) =>
      Object.fromEntries(
        names.map((name) => [name, getComputedStyle(document.querySelector(`${selector} .${name}`)).color]),
      ),
    [scope, tokens.classes.token],
  );

const ALL_TOKENS = tokens.classes.token.map((name) => `<span class="${name}">x</span>`).join(" ");

test("each token class shows its color, also outside the prose", async ({ page }) => {
  await openMarkup(page, `<pre><code>${ALL_TOKENS}</code></pre>`);
  const colors = await tokenColors(page, "pre");
  expect(colors).toEqual(Object.fromEntries(tokens.classes.token.map((name) => [name, lightColor(name)])));
});

for (const kind of ["hl-add", "hl-del"]) {
  test(`a comment and a punctuation mark on a band of ${kind} show the soft text color`, async ({ page }) => {
    await openMarkup(page, `<pre><code><span class="hl-line ${kind}">${ALL_TOKENS}</span></code></pre>`);
    const colors = await tokenColors(page, "pre");
    expect(colors).toEqual({
      ...Object.fromEntries(tokens.classes.token.map((name) => [name, lightColor(name)])),
      "hl-comment": lightColor("text-soft"),
      "hl-punctuation": lightColor("text-soft"),
    });
  });
}

test("the band of each diff line has the full scroll width of its pane", async ({ page }) => {
  await open(page);
  const { pane, bands } = await page.evaluate(() => {
    const pre = document.querySelector("[data-example] .h-prose > pre:has(.hl-add)");
    const left = pre.getBoundingClientRect().left + pre.clientLeft;
    return {
      pane: { width: pre.clientWidth, scrollWidth: pre.scrollWidth },
      bands: [...pre.querySelectorAll(".hl-line")].map((line) => {
        const box = line.getBoundingClientRect();
        return { left: Math.round(box.left - left), width: Math.round(box.width) };
      }),
    };
  });
  expect(pane.scrollWidth).toBeGreaterThan(pane.width);
  expect(bands).toEqual(Array(5).fill({ left: 0, width: pane.scrollWidth }));
});

test("a wide pane has the code width and the center of the column, and another pane stays in the column", async ({ page }) => {
  await open(page);
  const boxes = await page.evaluate(() => {
    const boxOf = (element) => {
      const { left, width } = element.getBoundingClientRect();
      return { center: left + width / 2, width };
    };
    const wide = document.querySelector("[data-example] pre.h-wide");
    const plain = document.querySelector("[data-example] .h-prose > pre:not(.h-wide)");
    return { column: boxOf(wide.parentElement), wide: boxOf(wide), plain: boxOf(plain) };
  });
  expect(boxes.column.width).toBe(672);
  expect(boxes.wide).toEqual({ center: boxes.column.center, width: 960 });
  expect(boxes.plain).toEqual(boxes.column);
});

test.describe("phone", () => {
  test.use(PHONE);

  test("a wide pane stays in the column", async ({ page }) => {
    await open(page);
    const [column, pane] = await page.evaluate(() => {
      const wide = document.querySelector("[data-example] pre.h-wide");
      return [wide.parentElement, wide].map((element) => {
        const { left, width } = element.getBoundingClientRect();
        return { left, width };
      });
    });
    expect(pane).toEqual(column);
  });

  test("the panes and the table box scroll, and the page does not", async ({ page }) => {
    await open(page);
    const scrolls = await page.evaluate(() => {
      const scrollsSideways = (selector) => {
        const element = document.querySelector(selector);
        element.scrollLeft = 20;
        return element.scrollLeft === 20;
      };
      return {
        page: scrollsSideways("html"),
        pane: scrollsSideways("[data-example] pre.h-wide"),
        diff: scrollsSideways("[data-example] .h-prose > pre:has(.hl-add)"),
        table: scrollsSideways("[data-example] .h-table-box"),
      };
    });
    expect(scrolls).toEqual({ page: false, pane: true, diff: true, table: true });
  });
});

test.describe("print", () => {
  // The width of an A4 page with a margin of 12 mm.
  test.use({ viewport: { width: 703, height: 1000 } });

  test("the code and the tables of the specimen stay inside the page, and the diff markers stay", async ({ page }) => {
    // set up: the specimen in print
    await open(page);
    await page.emulateMedia({ media: "print" });

    // act: measure the blocks and the markers
    const printed = await page.evaluate(() => {
      const isInside = ({ left, right }) => left >= 0 && right <= document.documentElement.clientWidth;
      const blocks = [...document.querySelectorAll("[data-example] :is(pre, .h-table-box)")];
      const markers = [...document.querySelectorAll("[data-example] .hl-marker")];
      return {
        blocks: blocks.length,
        cutOff: blocks.filter((block) => {
          const text = document.createRange();
          text.selectNodeContents(block);
          return block.scrollWidth > block.clientWidth || ![...text.getClientRects()].every(isInside);
        }).length,
        markers: markers.length,
        shownMarkers: markers.filter((marker) => marker.getBoundingClientRect().width > 0).length,
      };
    });

    // check
    expect(printed).toEqual({ blocks: 14, cutOff: 0, markers: 8, shownMarkers: 8 });
  });

  test("the marks that are backgrounds print by default", async ({ page }) => {
    await open(page);
    const adjusted = await page.evaluate(() => {
      const adjustOf = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo).printColorAdjust;
      return {
        bullet: adjustOf(".h-prose > ul > li", "::before"),
        swatch: adjustOf(".h-swatch", "::before"),
        left: adjustOf(".h-callout", "::before"),
        right: adjustOf(".h-callout", "::after"),
        label: adjustOf(".h-callout-label", "::before"),
      };
    });
    expect(adjusted).toEqual({ bullet: "exact", swatch: "exact", left: "exact", right: "exact", label: "exact" });
  });

  test("a table that scrolls on the screen wraps", async ({ page }) => {
    const cells = '<td class="h-cell-right">123,456,789 bytes</td>'.repeat(6);
    await openMarkup(page, `<div class="h-table-box"><table><tbody><tr>${cells}</tr></tbody></table></div>`);
    const overflow = () => page.locator(".h-table-box").evaluate((box) => box.scrollWidth - box.clientWidth);
    expect(await overflow()).toBeGreaterThan(0);
    await page.emulateMedia({ media: "print" });
    expect(await overflow()).toBe(0);
  });
});

test.describe("forced colors", () => {
  test.use({ contextOptions: { forcedColors: "active" } });

  test("the callout keeps its frame and its diamond, and a line separates the table rows", async ({ page }) => {
    await open(page);
    const styles = await page.evaluate(() => {
      const canvasText = document.body.appendChild(document.createElement("div"));
      canvasText.style.cssText = "forced-color-adjust: none; color: CanvasText";
      const text = getComputedStyle(canvasText).color;
      const styleOf = (selector, pseudo) => getComputedStyle(document.querySelector(`[data-example] ${selector}`), pseudo);
      const callout = styleOf(".h-callout");
      const left = styleOf(".h-callout", "::before");
      const right = styleOf(".h-callout", "::after");
      const label = styleOf(".h-callout-label", "::before");
      const rows = [...document.querySelectorAll("[data-example] .h-table-box tbody tr")].map((row) => getComputedStyle(row));
      return {
        frame: ["top", "right", "bottom", "left"].map((side) => callout.getPropertyValue(`border-${side}-width`)),
        pieces: [left, right].map(({ height, backgroundColor }) => backgroundColor === text && height),
        diamond: label.backgroundColor === text,
        rows: rows.length > 1 && rows.every((row) => row.borderTopWidth === "1px" && row.borderTopColor === text),
      };
    });
    expect(styles).toEqual({ frame: ["0px", "1px", "1px", "1px"], pieces: ["1px", "1px"], diamond: true, rows: true });
  });
});

test("a callout has the same frame and the same space inside it in the prose and outside of it", async ({ page }) => {
  const callout = `
    <div class="h-callout"><span class="h-callout-label">Note</span><h3>One</h3><p>Two</p><p>Three</p></div>`;
  await openMarkup(page, `${callout}<div class="h-prose">${callout}</div>`);
  const [outside, inside] = await page.evaluate(() =>
    [...document.querySelectorAll(".h-callout")].map((element) => ({
      frame: getComputedStyle(element).borderLeftWidth,
      first: getComputedStyle(element.children[1]).marginTop,
      last: getComputedStyle(element.children[3]).marginBottom,
      sides: getComputedStyle(element.children[2]).marginInline,
      heading: getComputedStyle(element.children[1]).fontFamily === getComputedStyle(element).fontFamily,
    })),
  );
  expect(outside).toEqual({ frame: "1px", first: "12px", last: "16px", sides: "20px", heading: true });
  expect(inside).toEqual(outside);
});

test("a link in the prose has a thicker underline on hover and on keyboard focus", async ({ page }) => {
  await openMarkup(page, '<div class="h-prose"><p><a href="#a">A link</a></p></div>');
  const link = page.locator("a");
  const thickness = () => link.evaluate((element) => getComputedStyle(element).textDecorationThickness);
  expect(await thickness()).toBe("1px");
  await link.hover();
  expect(await thickness()).toBe("2px");
  await page.mouse.move(0, 0);
  expect(await thickness()).toBe("1px");
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  expect(await thickness()).toBe("2px");
});

test("the marks of a quote and of a section rule have an empty alt text", async ({ page }) => {
  await openMarkup(page, '<div class="h-prose"><blockquote>A quote</blockquote><hr></div>');
  const [quote, rule] = await page.evaluate(() =>
    ["blockquote", "hr"].map((name) => getComputedStyle(document.querySelector(name), "::before").content),
  );
  expect(quote).toBe('"\u201C" / ""');
  expect(rule).toBe('"*\u2003*\u2003*" / ""');
});

test("a table box without side padding does not widen a window of 660 px", async ({ page }) => {
  await page.setViewportSize({ width: 660, height: 900 });
  const box = '<div class="h-table-box"><table><tbody><tr><td>Arapey</td></tr></tbody></table></div>';
  await openMarkup(page, `<style>body { margin: 0; }</style><main class="h-prose">${box}</main>`);
  const { left, right } = await page.locator(".h-table-box").evaluate((element) => element.getBoundingClientRect());
  expect({ left, right }).toEqual({ left: 0, right: 660 });
});

test("code in a header cell keeps its case, also outside the prose", async ({ page }) => {
  const table = '<div class="h-table-box"><table><thead><tr><th><code>readPages</code></th></tr></thead></table></div>';
  await openMarkup(page, `${table}<div class="h-prose">${table}<h4><code>readPages</code></h4></div>`);
  const names = await page.locator("code").evaluateAll((elements) => elements.map((element) => element.innerText));
  expect(names).toEqual(["readPages", "readPages", "readPages"]);
});
