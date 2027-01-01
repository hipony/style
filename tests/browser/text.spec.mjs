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
    return {
      column: boxOf(wide.parentElement),
      wide: boxOf(wide),
      plainColumn: boxOf(plain.parentElement),
      plain: boxOf(plain),
    };
  });
  expect(boxes.column.width).toBe(672);
  expect(boxes.wide).toEqual({ center: boxes.column.center, width: 960 });
  expect(boxes.plainColumn.width).toBe(672);
  expect(boxes.plain).toEqual(boxes.plainColumn);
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
    expect(printed).toEqual({ blocks: 21, cutOff: 0, markers: 8, shownMarkers: 8 });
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

  test("the callout keeps its frame and a readable label, and a line separates the table rows", async ({ page }) => {
    await open(page);
    const styles = await page.evaluate(() => {
      const canvasText = document.body.appendChild(document.createElement("div"));
      canvasText.style.cssText = "forced-color-adjust: none; color: CanvasText";
      const text = getComputedStyle(canvasText).color;
      const styleOf = (selector, pseudo) => getComputedStyle(document.querySelector(`[data-example] ${selector}`), pseudo);
      const callout = styleOf(".h-callout");
      const left = styleOf(".h-callout", "::before");
      const right = styleOf(".h-callout", "::after");
      const label = styleOf(".h-callout-label");
      const rows = [...document.querySelectorAll("[data-example] .h-table-box tbody tr")].map((row) => getComputedStyle(row));
      return {
        frame: ["top", "right", "bottom", "left"].map((side) => callout.getPropertyValue(`border-${side}-width`)),
        pieces: [left, right].map(({ height, backgroundColor }) => backgroundColor === text && height),
        label: label.color === text,
        rows: rows.length > 1 && rows.every((row) => row.borderTopWidth === "1px" && row.borderTopColor === text),
      };
    });
    expect(styles).toEqual({ frame: ["0px", "1px", "1px", "1px"], pieces: ["1px", "1px"], label: true, rows: true });
  });

  // Guards: a top line that vanishes, because the browser drops the background
  // that the page sets.
  test("a callout with a line color of the page keeps its top line", async ({ page }) => {
    const callout = '<div class="h-callout"><span class="h-callout-label">Note</span><p>Text</p></div>';
    await openMarkup(page, `<div style="--h-callout-line: rgb(1, 2, 3)">${callout}</div><i style="forced-color-adjust: none; color: CanvasText"></i>`);
    const text = await page.locator("i").evaluate((element) => getComputedStyle(element).color);
    const pieces = await page
      .locator(".h-callout")
      .evaluate((element) => ["::before", "::after"].map((pseudo) => getComputedStyle(element, pseudo).backgroundColor));
    expect(pieces).toEqual([text, text]);
  });

  test("a section rule outside the prose has the system text color", async ({ page }) => {
    await openMarkup(page, '<hr class="h-rule"><p style="forced-color-adjust: none; color: CanvasText">Text</p>');
    const text = await page.locator("p").evaluate((element) => getComputedStyle(element).color);
    const mark = await page.locator("hr").evaluate((element) => getComputedStyle(element, "::before").color);
    expect(mark).toBe(text);
  });
});

test("each heading below the second level is smaller than the one above it, and a gray marks the last two", async ({ page }) => {
  const colors = ["text", "text-soft", "text-second"].map((name) => `<i style="color: var(--h-${name})"></i>`).join("");
  await openMarkup(page, `<div class="h-prose"><h2>2</h2><h3>3</h3><h4>4</h4><h5>5</h5><h6>6</h6></div>${colors}`);
  const valuesOf = (selector, name) =>
    page.locator(selector).evaluateAll((elements, key) => elements.map((element) => getComputedStyle(element)[key]), name);
  const [text, soft, second] = await valuesOf("i", "color");
  expect(await valuesOf(".h-prose > *", "fontSize")).toEqual(["30px", "25px", "23px", "21px", "19px"]);
  expect(await valuesOf(".h-prose > *", "color")).toEqual([text, text, text, soft, second]);
});

// Guards: a top line that runs under the band, and a label with no band.
test("the label of a callout stands on the band, with the page in a gap on both sides", async ({ page }) => {
  // set up: a callout whose line and band have plain colors
  await openMarkup(
    page,
    `<style>body { margin: 0; background: rgb(255, 255, 255); } :root { --h-callout-line: rgb(0, 0, 255); --h-mark-band: rgb(255, 0, 0); }</style>
    <div class="h-callout" style="margin: 20px"><span class="h-callout-label">I</span><p>Text</p></div>`,
  );

  // act: read the color runs in the row of the top line. The other colors are the text on the band.
  const { x, y, width } = await page.locator(".h-callout").boundingBox();
  const shot = await page.screenshot({ clip: { x, y, width, height: 1 } });
  const runs = await page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(image.width, 1).getContext("2d");
    canvas.drawImage(image, 0, 0);
    const { data: pixels } = canvas.getImageData(0, 0, image.width, 1);
    const names = { "0,0,255": "line", "255,0,0": "band", "255,255,255": "page" };
    const row = Array.from({ length: image.width }, (_, i) => names[pixels.slice(i * 4, i * 4 + 3).join()] ?? "band");
    return row.filter((name, i) => name !== row[i - 1]);
  }, shot.toString("base64"));

  // check
  expect(runs).toEqual(["line", "page", "band", "page", "line"]);
});

test("the line color of a page reaches the whole frame of a callout and not its label", async ({ page }) => {
  // set up: a callout with the line color on itself, one with it on an ancestor, and one without it
  const callout = (style) =>
    `<div class="h-callout" style="${style}"><span class="h-callout-label">Note</span><p>Text</p></div>`;
  const LINE = "--h-callout-line: rgb(1, 2, 3)";
  await openMarkup(page, `${callout(LINE)}<div style="${LINE}">${callout("")}</div>${callout("")}<i style="color: var(--h-text-second)"></i>`);

  // act
  const second = await page.locator("i").evaluate((element) => getComputedStyle(element).color);
  const [own, inherited, plain] = await page.locator(".h-callout").evaluateAll((elements) =>
    elements.map((element) => {
      const box = getComputedStyle(element);
      const label = element.querySelector(".h-callout-label");
      return {
        sides: [box.borderRightColor, box.borderBottomColor, box.borderLeftColor],
        pieces: ["::before", "::after"].map((pseudo) => getComputedStyle(element, pseudo).backgroundColor),
        label: [getComputedStyle(label).color, getComputedStyle(label, "::before").backgroundColor],
      };
    }),
  );

  // check
  const line = "rgb(1, 2, 3)";
  expect(own).toEqual({ sides: [line, line, line], pieces: [line, line], label: plain.label });
  expect(inherited).toEqual(own);
  expect(plain).toMatchObject({ sides: [second, second, second], pieces: [second, second] });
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

test("a page without collapsing margins can remove the block space from each top margin", async ({ page }) => {
  // set up: each element with a top margin, in the default form and with the option
  const blocks = `
    <h1>1</h1><h2>2</h2><h3>3</h3><h4>4</h4><h5>5</h5><h6>6</h6><hr>
    <div class="h-callout"><span class="h-callout-label">Note</span><p>Text</p></div>`;
  await openMarkup(
    page,
    `<div class="h-prose">${blocks}</div><div style="--h-block-above: 0px"><div class="h-prose">${blocks}</div></div>`,
  );

  // act: read the top and the bottom margin of each element
  const [collapsing, isolated] = await page.evaluate(() =>
    [...document.querySelectorAll(".h-prose")].map((prose) =>
      [...prose.children].map((element) => {
        const { marginTop, marginBottom } = getComputedStyle(element);
        return [marginTop, marginBottom];
      }),
    ),
  );

  // check
  expect(isolated).toEqual([
    ["32px", "16px"],
    ["32px", "16px"],
    ["20px", "12px"],
    ["11px", "6px"],
    ["7px", "4px"],
    ["3px", "4px"],
    ["21px", "21px"],
    ["28px", "24px"],
  ]);
  expect(collapsing).toEqual([
    ["53px", "16px"],
    ["53px", "16px"],
    ["41px", "12px"],
    ["32px", "6px"],
    ["28px", "4px"],
    ["24px", "4px"],
    ["42px", "21px"],
    ["49px", "24px"],
  ]);
});

test("a page can set the color of the bold band, and a heading and a header cell keep no band", async ({ page }) => {
  await openMarkup(
    page,
    `<style>strong { --h-band: rgb(1, 2, 3); }</style>
    <div class="h-prose">
      <p><strong>Text</strong></p><h2><strong>Heading</strong></h2>
      <div class="h-table-box"><table><thead><tr><th><strong>Cell</strong></th></tr></thead></table></div>
    </div>`,
  );
  const bands = await page
    .locator("strong")
    .evaluateAll((elements) => elements.map((element) => getComputedStyle(element).backgroundImage));
  expect(bands).toEqual([expect.stringMatching(/^linear-gradient\(.*rgb\(1, 2, 3\) 55%\)$/), "none", "none"]);
});

test("a section rule outside the prose shows the asterisks and not the line of the browser", async ({ page }) => {
  await openMarkup(page, '<hr class="h-rule">');
  const styles = await page.locator("hr").evaluate((element) => {
    const rule = getComputedStyle(element);
    const mark = getComputedStyle(element, "::before");
    return {
      margins: [rule.marginTop, rule.marginBottom],
      border: rule.borderTopWidth,
      font: rule.fontFamily.split(",")[0],
      mark: mark.content,
      color: mark.color,
    };
  });
  expect(styles).toEqual({
    margins: ["21px", "21px"],
    border: "0px",
    font: "Crimson Pro",
    mark: '"*\u2003*\u2003*" / ""',
    color: lightColor("text-second"),
  });
});

test("the class h-rule changes nothing for a section rule in the prose", async ({ page }) => {
  await openMarkup(page, '<div class="h-prose"><p>One</p><hr><p>Two</p><hr class="h-rule"><p>Three</p></div>');
  const [plain, named] = await page.locator("hr").evaluateAll((rules) =>
    rules.map((rule) => {
      const { margin, border, font, textAlign } = getComputedStyle(rule);
      return { margin, border, font, textAlign, height: rule.getBoundingClientRect().height };
    }),
  );
  expect(named).toEqual(plain);
});

test("a section rule in the prose takes the font of the page", async ({ page }) => {
  await openMarkup(page, '<style>.mine { font-family: monospace; }</style><div class="h-prose mine"><hr><hr class="h-rule"></div>');
  const fonts = await page.locator("hr").evaluateAll((rules) => rules.map((rule) => getComputedStyle(rule).fontFamily));
  expect(fonts).toEqual(["monospace", "monospace"]);
});

/** A table in its box, with the class `name`, a header cell, and a body cell. */
const boxOfTable = (name) =>
  `<div class="h-table-box"><table class="${name}"><tr><th>Font</th></tr><tr><td>Arapey</td></tr></table></div>`;

test("a dense table has tight cells and smaller text, and a plain table keeps its sizes", async ({ page }) => {
  await openMarkup(page, boxOfTable("h-table-dense") + boxOfTable("plain"));
  const [dense, plain] = await page.locator("table").evaluateAll((tables) =>
    tables.map((table) => {
      const { padding, fontSize, lineHeight } = getComputedStyle(table.querySelector("td"));
      return { header: getComputedStyle(table.querySelector("th")).padding, padding, fontSize, lineHeight };
    }),
  );
  expect(dense).toEqual({ header: "4.8px 8px", padding: "4.8px 8px", fontSize: "16px", lineHeight: "20.8px" });
  expect(plain).toEqual({ header: "7.2px 12px", padding: "7.2px 12px", fontSize: "18px", lineHeight: "26.1px" });
});

/** The color of the middle of the top edge of each cell in the second row, as red, green, and blue. */
async function cellColors(page) {
  const boxes = await page.locator("tr:nth-child(2) > td").evaluateAll((cells) =>
    cells.map((cell) => {
      const { x, y, width } = cell.getBoundingClientRect();
      return { x: Math.round(x + width / 2), y: Math.ceil(y) + 1, width: 1, height: 1 };
    }),
  );
  const colors = [];
  for (const clip of boxes) {
    const shot = (await page.screenshot({ clip })).toString("base64");
    colors.push(
      await page.evaluate(async (data) => {
        const canvas = new OffscreenCanvas(1, 1).getContext("2d");
        canvas.drawImage(await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), 0, 0);
        return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)].join();
      }, shot),
    );
  }
  return colors;
}

const MARKED_ROW = `
  <tr><td>Text</td></tr>
  <tr>
    <td>Text</td>
    <td class="h-cell-mark">Text</td>
    <td class="h-cell-mark h-tag-jade">Text</td>
    <td class="h-cell-mark h-tag-jade" style="--h-cell-strength: 50%">Text</td>
  </tr>`;
// Plain colors: the row is white with 20 % black, the accent is red, and jade is blue.
const MARK_COLORS = `<style>
  body { background: rgb(255, 255, 255); }
  :root { --h-row-tint: rgb(0 0 0 / 20%); --h-accent-mark: rgb(255, 0, 0); --h-tag-jade: rgb(0, 0, 255); }
</style>`;

for (const form of ["", "h-table-dense"]) {
  // Guards: a tint that ignores its class or its strength, and a row tint that
  // covers the cell.
  test(`a marked cell lays its color over the tint of the row ${form}`, async ({ page }) => {
    await openMarkup(page, `${MARK_COLORS}<div class="h-table-box"><table class="${form}"><tbody>${MARKED_ROW}</tbody></table></div>`);
    expect(await cellColors(page)).toEqual(["204,204,204", "213,167,167", "167,167,213", "102,102,230"]);
  });
}

test("the tint of a marked cell prints by default, and forced colors drop it", async ({ page }) => {
  await openMarkup(page, `${MARK_COLORS}<div class="h-table-box"><table><tbody>${MARKED_ROW}</tbody></table></div>`);
  const adjust = await page.locator(".h-cell-mark").first().evaluate((cell) => getComputedStyle(cell).printColorAdjust);
  expect(adjust).toBe("exact");
  await page.emulateMedia({ forcedColors: "active" });
  expect(new Set(await cellColors(page)).size).toBe(1);
});

test("the text of a dense table starts at the edge of the column, and its box stays inside a list item", async ({ page }) => {
  // set up: a dense and a plain table in the column and in each block without a pane
  const tables = boxOfTable("h-table-dense") + boxOfTable("plain");
  await openMarkup(
    page,
    `<div class="h-prose" style="width: 672px; margin: 0 auto">${tables}
      <ul><li>${tables}</li></ul><blockquote>${tables}</blockquote><div class="h-callout">${tables}</div></div>`,
  );
  const margins = () =>
    page.locator(".h-table-box").evaluateAll((boxes) => boxes.map((box) => Number.parseFloat(getComputedStyle(box).marginLeft)));

  // check: a callout sets the side margin of each of its blocks to 20px
  const inside = [0, 0, 0, 0, 20, 20];
  await page.setViewportSize({ width: 720, height: 900 });
  expect(await margins()).toEqual([-8, -12, ...inside]);
  await page.setViewportSize({ width: 719, height: 900 });
  expect(await margins()).toEqual([0, 0, ...inside]);
});

test("small text in a cell of a dense table is a second line, and hidden text does not show", async ({ page }) => {
  await openMarkup(
    page,
    `<div class="h-table-box"><table class="h-table-dense"><tbody><tr>
      <td>1,204 px<small>more</small><small hidden>gone</small></td>
    </tr></tbody></table></div>`,
  );
  const [shown, hidden] = await page.locator("small").evaluateAll((elements) =>
    elements.map((element) => {
      const { display, fontSize, color } = getComputedStyle(element);
      return { display, fontSize, color };
    }),
  );
  expect(shown).toEqual({ display: "block", fontSize: "14px", color: lightColor("text-second") });
  expect(hidden.display).toBe("none");
});

test("a letter list looks the same inside and outside the prose", async ({ page }) => {
  const list = '<ol class="h-letters"><li>One</li><li>Two</li></ol>';
  await openMarkup(page, `${list}<div class="h-prose">${list}</div><div class="h-prose"><ol><li>One</li></ol></div>`);
  const styles = await page.locator("ol").evaluateAll((lists) =>
    lists.map((element) => {
      const entry = getComputedStyle(element.firstElementChild);
      const { fontFamily, fontWeight, fontSize, color } = getComputedStyle(element.firstElementChild, "::marker");
      return {
        list: { type: entry.listStyleType, indent: getComputedStyle(element).paddingLeft, margins: entry.marginBlock },
        mark: { font: fontFamily.split(",")[0], fontWeight, fontSize, color },
      };
    }),
  );
  const mark = { font: "IBM Plex Sans Condensed", fontWeight: "500", fontSize: "15px", color: lightColor("text-second") };
  const letters = { list: { type: "h-letter", indent: "24px", margins: "8px" }, mark };
  const numbers = {
    list: { type: "decimal", indent: "40px", margins: "0px" },
    mark: { ...mark, font: "Crimson Pro", fontWeight: "400", fontSize: "21px" },
  };
  expect(styles).toEqual([letters, letters, numbers]);
});

test("a letter list marks its entries with letters, and a nested list keeps its own marks", async ({ page }) => {
  // set up: a letter list with a nested list of each kind
  await openMarkup(
    page,
    `<div class="h-prose"><div class="h-callout"><span class="h-callout-label">Alternatives</span>
      <ol class="h-letters"><li>One<ol><li>Number</li></ol><ul><li>Diamond</li></ul></li><li>Two</li></ol></div></div>`,
  );

  // act: read the styles of an entry and of the nested lists
  const styles = await page.evaluate(() => {
    const letters = document.querySelector(".h-letters");
    const entry = getComputedStyle(letters.firstElementChild);
    const styleOf = (selector, pseudo) => getComputedStyle(letters.querySelector(selector), pseudo);
    return {
      type: entry.listStyleType,
      margins: [entry.marginTop, entry.marginBottom],
      indent: getComputedStyle(letters).paddingLeft,
      nested: [styleOf("ol ol > li").listStyleType, styleOf("ul > li").listStyleType],
      nestedIndent: styleOf("ol").paddingLeft,
      nestedMark: styleOf("ol ol > li", "::marker").fontWeight,
      diamond: styleOf("ul > li", "::before").content,
    };
  });

  // check
  expect(styles).toEqual({
    type: "h-letter",
    margins: ["8px", "8px"],
    indent: "24px",
    nested: ["decimal", "none"],
    nestedIndent: "40px",
    nestedMark: "400",
    diamond: '""',
  });
});

const DETAILS = "<details><summary>Title</summary><p>Text</p></details>";
const triangle = (locator) =>
  locator.evaluate((element) => {
    const { width, backgroundColor, rotate } = getComputedStyle(element, "::before");
    return { width: parseFloat(width), backgroundColor, rotate };
  });

// Guards: an open and a closed part that look the same, a text under the
// triangle, and the marker of the browser beside the triangle.
test("a triangle before the title of a details element turns when the text opens", async ({ page }) => {
  // set up: a closed and an open part
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openMarkup(page, `<div class="h-prose">${DETAILS}${DETAILS.replace("<details", "<details open")}</div>`);

  // act
  const [closed, opened] = [0, 1].map((index) => page.locator("summary").nth(index));
  const marker = await closed.evaluate((element) => getComputedStyle(element).listStyleType);
  const lefts = await page.locator("details").nth(1).evaluate((part) =>
    [...part.children].map((child) => {
      const text = document.createRange();
      text.selectNodeContents(child);
      return text.getBoundingClientRect().left;
    }),
  );

  // check
  expect((await triangle(closed)).width).toBeGreaterThan(5);
  expect((await triangle(closed)).rotate).toBe("none");
  expect((await triangle(opened)).rotate).toBe("90deg");
  expect(marker).toBe("none");
  expect(lefts[0]).toBe(lefts[1]);
});

// Guards: a space at the end of an open part that adds to the space below it.
test("the text below a details element starts one block space after it", async ({ page }) => {
  await openMarkup(page, `<div class="h-prose">${DETAILS.replace("<details", "<details open")}<p id="next">Next</p></div>`);
  const gap = await page.evaluate(() => {
    const bottom = document.querySelector("details p").getBoundingClientRect().bottom;
    return document.querySelector("#next").getBoundingClientRect().top - bottom;
  });
  expect(gap).toBeCloseTo(21, 0);
});

// Guards: a text below its term, a pair in a <div> that takes one cell of the grid,
// and a second text in the column of the terms.
test("a definition list has two columns, with and without groups", async ({ page }) => {
  // set up: the same list in both forms, the second term with two texts
  const pairs = ["<dt>Font</dt><dd>Arapey</dd>", "<dt>Sizes</dt><dd>30 px</dd><dd>25 px</dd>"];
  const groups = pairs.map((pair) => `<div>${pair}</div>`).join("");
  await openMarkup(page, `<div class="h-prose"><dl>${pairs.join("")}</dl><dl>${groups}</dl></div>`);

  // act: the place of each term and each text in its list
  const [plain, grouped] = await page.locator("dl").evaluateAll((lists) =>
    lists.map((list) => {
      const box = list.getBoundingClientRect();
      return [...list.querySelectorAll("dt, dd")].map((element) => {
        const { left, top } = element.getBoundingClientRect();
        return { left: left - box.left, top: Math.round(top - box.top) };
      });
    }),
  );

  // check
  expect(grouped).toEqual(plain);
  const [term, text, secondTerm, secondText, thirdText] = plain;
  expect(Math.abs(text.top - term.top)).toBeLessThan(16);
  expect([term.left, secondTerm.left]).toEqual([0, 0]);
  expect(text.left).toBeGreaterThan(24);
  expect([secondText.left, thirdText.left]).toEqual([text.left, text.left]);
  expect(thirdText.top).toBeGreaterThan(secondText.top);
});

// Guards: a long term that pushes the texts out of the page of a phone.
test("a long term of a definition list wraps", async ({ page }) => {
  const terms = ["The number of compilers in the comparison", "compiler".repeat(8)];
  const pairs = terms.map((term) => `<dt>${term}</dt><dd>Four of them, each in its newest version</dd>`).join("");
  await openMarkup(page, `<div class="h-prose" style="width: 358px"><dl>${pairs}</dl></div>`);
  const list = await page.locator("dl").evaluate((element) => ({
    overflow: element.scrollWidth - element.clientWidth,
    terms: [...element.querySelectorAll("dt")].map((term) => term.getBoundingClientRect().width),
  }));
  expect(list.overflow).toBe(0);
  for (const width of list.terms) expect(width).toBeLessThanOrEqual(192);
});

// Guards: a rule for a block that also changes the blocks of an item, a quote, or
// a callout, and a key that loses its look there.
test("only a key has its look in a list item, a quote, and a callout", async ({ page }) => {
  const content = `${DETAILS}<dl><dt>Term</dt><dd>Text</dd></dl><kbd>K</kbd>`;
  await openMarkup(
    page,
    `<div class="h-prose"><ul><li>${content}</li></ul><blockquote>${content}</blockquote><div class="h-callout">${content}</div></div>`,
  );
  const valuesOf = (selector, name) =>
    page.locator(selector).evaluateAll((elements, key) => elements.map((element) => getComputedStyle(element)[key]), name);
  expect(await valuesOf("dl", "display")).toEqual(["block", "block", "block"]);
  expect(await valuesOf("dt", "textTransform")).toEqual(["none", "none", "none"]);
  expect(await valuesOf("summary", "display")).toEqual(["list-item", "list-item", "list-item"]);
  expect(await valuesOf("summary", "listStyleType")).toEqual(Array(3).fill("disclosure-closed"));
  expect(await valuesOf("kbd", "borderBottomWidth")).toEqual(["3px", "3px", "3px"]);
});

// Guards: a marker that the browser drops with the background.
test.describe("forced colors, details", () => {
  test.use({ contextOptions: { forcedColors: "active" } });

  test("the triangle of a details element has the system text color", async ({ page }) => {
    await openMarkup(page, `<div class="h-prose">${DETAILS}</div><i style="forced-color-adjust: none; color: CanvasText"></i>`);
    const text = await page.locator("i").evaluate((element) => getComputedStyle(element).color);
    expect((await triangle(page.locator("summary"))).backgroundColor).toBe(text);
  });
});

const HEADED = (parts, kind = "") =>
  `<figure class="h-code${kind}"><figcaption class="h-code-header">${parts}</figcaption><pre><code>x</code></pre></figure>`;
const CODE_NAME = '<span class="h-code-name">a.js</span>';
const ANCHOR = '<a class="h-anchor" href="#a" aria-label="Link"></a>';

// Guards: an anchor that moves the name, and a target that is hard to hit.
test("the name of a code pane starts at the edge of the pane, with and without an anchor", async ({ page }) => {
  await openMarkup(page, `<div class="h-prose" style="width: 600px; margin: 0 auto">${HEADED(CODE_NAME)}${HEADED(ANCHOR + CODE_NAME)}</div>`);
  const lefts = (selector) => page.locator(selector).evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().left));
  expect(await lefts(".h-code-name")).toEqual(await lefts("pre"));
  const anchor = await page.locator(".h-anchor").boundingBox();
  expect([anchor.width, anchor.height].map(Math.round)).toEqual([32, 32]);
  expect(anchor.x + anchor.width).toBeCloseTo((await lefts("pre"))[1]);
});

// Guards: a header in the text column above a wide pane, a space between the header
// and the pane, and a second space below the pane.
test("a wide figure widens the header and the pane, and the space below a pane does not change", async ({ page }) => {
  await openMarkup(page, `<div class="h-prose" style="width: 672px; margin: 0 auto"><pre>x</pre><p>1</p>${HEADED(CODE_NAME, " h-wide")}<p>2</p></div>`);
  const boxes = await page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect();
    const [first, second] = [...document.querySelectorAll("p")].map((element) => element.getBoundingClientRect().top);
    return {
      widths: [box(".h-code-header").width, box(".h-code pre").width],
      join: box(".h-code pre").top - box(".h-code-header").bottom,
      spaces: [first - box(".h-prose > pre").bottom, second - box(".h-code pre").bottom].map(Math.round),
    };
  });
  expect(boxes.widths).toEqual([960, 960]);
  expect(boxes.join).toBe(4);
  expect(boxes.spaces[1]).toBe(boxes.spaces[0]);
});

// Guards: a rule of the button that puts the copy button beside the name.
test("the copy button stands at the right end of the header", async ({ page }) => {
  await openMarkup(page, HEADED(`${CODE_NAME}<button class="h-button h-button-small h-code-copy">Copy</button>`));
  const right = (selector) => page.locator(selector).evaluate((element) => Math.round(element.getBoundingClientRect().right));
  expect(await right(".h-code-copy")).toBe(await right(".h-code-header"));
});

// Guards: a button that does nothing on paper.
test("print keeps the name of a code pane and hides its button and its anchor", async ({ page }) => {
  await openMarkup(page, HEADED(`${ANCHOR}${CODE_NAME}<button class="h-button h-button-small h-code-copy">Copy</button>`));
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".h-code-name")).toBeVisible();
  await expect(page.locator(".h-code-copy")).toBeHidden();
  await expect(page.locator(".h-anchor")).toBeHidden();
});

const FLAT = "h-callout h-callout-flat";
const remark = (classes) =>
  `<div class="${classes}"><span class="h-callout-label">Note</span><p>Text with <strong>bold</strong>, <code>code</code>, and a <a href="#">link</a></p><ol class="h-letters"><li>Item</li></ol></div>`;

// Guards: a flat box whose label or text does not line up with a framed one.
test("a flat callout has the geometry of a framed one", async ({ page }) => {
  await openMarkup(page, `<div class="h-prose" style="width: 400px">${remark("h-callout")}${remark(FLAT)}</div>`);
  const [framed, flat] = await page.locator(".h-callout").evaluateAll((callouts) =>
    callouts.map((callout) => {
      const box = callout.getBoundingClientRect();
      return [callout, ...callout.children].map((element) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return [left - box.left, top - box.top, width, height].map(Math.round);
      });
    }),
  );
  expect(flat).toEqual(framed);
});

// Guards: a rule for one of the two selectors of the dark theme only, and a text
// of the page color that stays pale on the fill.
for (const [system, theme, isDark] of [["light", null, false], ["dark", null, true], ["light", "dark", true], ["dark", "light", false]]) {
  test(`a flat callout is readable on a ${system} system with the theme ${theme ?? "of the system"}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: system });
    await openMarkup(page, `<div class="h-prose">${remark(FLAT)}</div>`);
    if (theme) await page.evaluate((name) => (document.documentElement.dataset.theme = name), theme);
    const colors = await page.evaluate(() => {
      const styleOf = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo);
      return {
        fill: styleOf(".h-callout").backgroundColor,
        text: ["p", "strong", "code", "a"].map((name) => styleOf(`.h-callout ${name}`).color),
        underline: styleOf("a").textDecorationColor,
        number: styleOf("li", "::marker").color,
        fills: [styleOf("strong").backgroundImage, styleOf("code").backgroundColor],
        label: [styleOf(".h-callout-label").color, styleOf(".h-callout-label", "::before").backgroundColor],
        outline: styleOf(".h-callout-label", "::before").outlineStyle,
      };
    });
    const { light, dark } = tokens.themes;
    const rgb = (hex) => `rgb(${hex.match(/[0-9a-f]{2}/gi).map((pair) => Number.parseInt(pair, 16)).join(", ")})`;
    const ink = rgb(isDark ? dark["--h-background"] : light["--h-text"]);
    expect(colors).toEqual({
      fill: rgb((isDark ? dark : light)["--h-accent-soft"]),
      text: [ink, ink, ink, ink],
      underline: ink,
      number: ink,
      fills: ["none", "rgba(0, 0, 0, 0)"],
      label: [rgb(isDark ? dark["--h-accent-soft"] : light["--h-background"]), ink],
      outline: isDark ? "solid" : "none",
    });
  });
}

// Guards: a pale label on white paper.
test("the fill and the label of a flat callout print by default", async ({ page }) => {
  await openMarkup(page, remark(FLAT));
  const adjusted = await page.evaluate(() => [
    getComputedStyle(document.querySelector(".h-callout")).printColorAdjust,
    getComputedStyle(document.querySelector(".h-callout-label"), "::before").printColorAdjust,
  ]);
  expect(adjusted).toEqual(["exact", "exact"]);
});

test.describe("forced colors, flat callout", () => {
  test.use({ contextOptions: { forcedColors: "active" } });

  // Guards: a box with no top line, because the rule of the flat form wins.
  test("a flat callout keeps its top line", async ({ page }) => {
    await openMarkup(page, `${remark(FLAT)}<i style="forced-color-adjust: none; color: CanvasText"></i>`);
    const text = await page.locator("i").evaluate((element) => getComputedStyle(element).color);
    const pieces = await page
      .locator(".h-callout")
      .evaluate((element) => ["::before", "::after"].map((pseudo) => getComputedStyle(element, pseudo).backgroundColor));
    expect(pieces).toEqual([text, text]);
  });
});
