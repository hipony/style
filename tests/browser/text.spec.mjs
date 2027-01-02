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

test.describe("section label", () => {
  /** The left and the right edge of the first letter and of the last one, and the box of the label. */
  const placeOf = (locator) =>
    locator.evaluate((element) => {
      const range = document.createRange();
      const text = element.firstChild;
      const boxAt = (start) => {
        range.setStart(text, start);
        range.setEnd(text, start + 1);
        return range.getBoundingClientRect();
      };
      const { fontSize, letterSpacing } = getComputedStyle(element);
      const { left, right } = element.getBoundingClientRect();
      // The space after the last letter belongs to its box.
      const end = boxAt(text.data.trimEnd().length - 1).right - parseFloat(letterSpacing);
      return { left, right, start: boxAt(0).left, end, size: parseFloat(fontSize) };
    });

  // Guards: a name that the space after its last letter moves from the center.
  test("the name stands at the left, and in the center with the second class", async ({ page }) => {
    await openMarkup(page, '<p class="h-section-label">Part two</p><p class="h-section-label h-section-label-center">Part two</p>');
    const [left, center] = [await placeOf(page.locator("p").first()), await placeOf(page.locator("p").last())];
    expect(left.start).toBeCloseTo(left.left, 0);
    expect(left.end).toBeLessThan(left.right / 2);
    expect(Math.abs(center.start - center.left - (center.right - center.end))).toBeLessThan(1);
  });

  // Guards: the size, the margins, and the bold band of the prose on a label.
  test("a heading in the prose and a paragraph outside it have the same look", async ({ page }) => {
    const label = (name) => `<${name} class="h-section-label">Waiting <b>2</b></${name}>`;
    await openMarkup(page, `<div class="h-prose">${label("h2")}</div>${label("p")}`);
    const lookOf = (locator) =>
      locator.evaluate((element) =>
        [element, element.querySelector("b")].map((part) => {
          const { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, margin, color, backgroundImage } = getComputedStyle(part);
          return { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, margin, color, backgroundImage };
        }),
      );
    expect(await lookOf(page.locator("h2"))).toEqual(await lookOf(page.locator("p")));
  });

  // Guards: a length in px, which would stay small on a slide.
  test("the font size of a page scales the whole label", async ({ page }) => {
    const label = (style) => `<p class="h-section-label" style="width: max-content; ${style}">Waiting <b>2</b></p>`;
    await openMarkup(page, `${label("")}${label("font-size: 28px")}`);
    const [normal, large] = [await page.locator("p").first().boundingBox(), await page.locator("p").last().boundingBox()];
    expect(large.width / normal.width).toBeCloseTo(2, 1);
    expect(large.height / normal.height).toBeCloseTo(2, 1);
  });

  // Guards: a long name that scrolls the page of a phone sideways.
  test("a long name wraps on a phone", async ({ page }) => {
    await page.setViewportSize(PHONE.viewport);
    await openMarkup(page, '<h2 class="h-section-label">The entries that wait for an answer of the author <b>12</b></h2>');
    const { scroll, height } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth - innerWidth,
      height: document.querySelector("h2").getBoundingClientRect().height,
    }));
    expect(scroll).toBe(0);
    expect(height).toBeGreaterThan(30);
  });
});

const figure = (name, number, flat = "") =>
  `<div class="h-callout${flat}"><span class="h-callout-label">${name}</span><p class="h-stat">${number}<small>%</small></p><p class="h-stat-note">The same tests</p></div>`;
const FIGURES = `<div class="h-stat-row">${figure("2015, one laptop", "+16")}${figure("2026, Clang", "+9", " h-callout-flat")}${figure("2026, GCC", "+15")}</div>`;

test.describe("key figure", () => {
  const boxesOf = async (locator) => Promise.all((await locator.all()).map((element) => element.boundingBox()));

  // Guards: two figures and one alone in the text column, and a number that is cut off on a phone.
  test("three figures stand in one line of the text column, and below each other on a phone", async ({ page }) => {
    await openMarkup(page, `<div class="h-prose" style="width: 42rem">${FIGURES}</div>`);
    const wide = await boxesOf(page.locator(".h-callout"));
    expect(new Set(wide.map(({ y }) => y)).size).toBe(1);
    expect(new Set(wide.map(({ width }) => Math.round(width))).size).toBe(1);

    await page.setViewportSize(PHONE.viewport);
    await openMarkup(page, `<div class="h-prose">${FIGURES}</div>`);
    const narrow = await boxesOf(page.locator(".h-callout"));
    expect(new Set(narrow.map(({ x }) => x)).size).toBe(1);
    expect(new Set(narrow.map(({ y }) => y)).size).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });

  // Guards: a flat figure that is lower than its neighbors, a label above the row that is
  // cut off, and the margins of a callout in the grid.
  test("the figures of a row line up, and the row holds their labels", async ({ page }) => {
    for (const box of ["div", 'div class="h-prose"']) {
      await openMarkup(page, `<${box} style="width: 42rem">${FIGURES}</div>`);
      const row = await page.locator(".h-stat-row").boundingBox();
      const figures = await boxesOf(page.locator(".h-callout"));
      const labels = await boxesOf(page.locator(".h-callout-label"));
      const numbers = await boxesOf(page.locator(".h-stat"));
      expect(new Set(figures.map(({ height }) => height)).size).toBe(1);
      expect(new Set(numbers.map(({ y }) => y)).size).toBe(1);
      // The band of a label stands 3px above its text.
      for (const label of labels) expect(label.y - 3).toBeGreaterThanOrEqual(row.y);
      expect(figures[0].y - row.y).toBeLessThan(12);
      expect(row.y + row.height).toBe(figures[0].y + figures[0].height);
    }
  });

  // Guards: a number with a fixed size, which stays small on a slide, and a row that
  // takes the size of the text around it.
  test("the font size of the row changes the number and the note, and not the label", async ({ page }) => {
    const sizesAt = async (size) => {
      await openMarkup(page, FIGURES.replace(">", ` style="font-size: ${size}px">`));
      const sizeOf = (selector) => page.locator(selector).first().evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
      return [await sizeOf(".h-stat"), await sizeOf(".h-stat-note"), await sizeOf(".h-callout-label")];
    };
    expect(await sizesAt(32)).toEqual([128, 34, 12]);
    await openMarkup(page, `<div style="font-size: 40px">${FIGURES}</div>`);
    expect(await page.locator(".h-stat").first().evaluate((element) => getComputedStyle(element).fontSize)).toBe("64px");
  });

  // Guards: gray text on the fill.
  test("the note of a flat figure has the text color of the callout", async ({ page }) => {
    for (const theme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: theme });
      await openMarkup(page, FIGURES);
      const colorOf = (selector) => page.locator(selector).evaluate((element) => getComputedStyle(element).color);
      expect(await colorOf(".h-callout-flat .h-stat-note")).toBe(await colorOf(".h-callout-flat"));
    }
  });
});

const older = '<a rel="prev" href="#a"><span class="h-pager-label">Older</span> Reading the assembly of a tuple</a>';
const newer = '<a rel="next" href="#b"><span class="h-pager-label">Newer</span> Notes on a slow build</a>';
const pager = (...links) => `<div class="h-prose"><nav class="h-pager" aria-label="Articles">${links.join("")}</nav></div>`;
/** The fill, the rotation, and the border of the diamond of an element. */
const diamondOf = (locator, pseudo) =>
  locator.evaluate((element, which) => {
    const { backgroundColor, rotate, borderTopWidth, transitionDuration } = getComputedStyle(element, which);
    return { backgroundColor, rotate, borderTopWidth, transitionDuration };
  }, pseudo);

test.describe("quiet link and pager", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  // Guards: the underline and the color that the prose gives to a link.
  test("the links have no underline in the prose", async ({ page }) => {
    await openMarkup(page, `<p class="h-prose"><a class="h-quiet-link" href="#a">All articles</a></p><a class="h-quiet-link" href="#a">All articles</a>${pager(older)}`);
    const lookOf = (locator) => locator.evaluate((element) => [getComputedStyle(element).color, getComputedStyle(element).textDecorationLine]);
    const [inside, outside, link] = [page.locator(".h-quiet-link").first(), page.locator(".h-quiet-link").last(), page.locator(".h-pager a")];
    expect(await lookOf(inside)).toEqual(await lookOf(outside));
    expect((await lookOf(inside))[1]).toBe("none");
    expect((await lookOf(link))[1]).toBe("none");
    await inside.hover();
    expect((await lookOf(inside))[1]).toBe("none");
  });

  // Guards: a newer link alone on the side of the older one, and an order of the markup
  // that moves a link to a second row.
  test("rel selects the side of a link in the pager", async ({ page }) => {
    const placeOf = async (...links) => {
      await openMarkup(page, pager(...links));
      const nav = await page.locator("nav").boundingBox();
      const middle = nav.x + nav.width / 2;
      const boxes = await Promise.all((await page.locator("nav a").all()).map((link) => link.boundingBox()));
      return boxes.map(({ x, width }) => (x + width <= middle ? "left" : x >= middle ? "right" : "both")).concat(new Set(boxes.map(({ y }) => y)).size);
    };
    expect(await placeOf(older, newer)).toEqual(["left", "right", 1]);
    expect(await placeOf(newer, older)).toEqual(["right", "left", 1]);
    expect(await placeOf(newer)).toEqual(["right", 1]);
    expect(await placeOf(older)).toEqual(["left", 1]);
  });

  // Guards: a sign for the pointer only, and a turn of the diamond under reduced motion.
  test("the diamond fills and turns at once for the pointer and for the keyboard", async ({ page }) => {
    await openMarkup(page, `<a class="h-quiet-link" href="#a">All</a> <a class="h-quiet-link h-quiet-link-back" href="#a">Back</a>${pager(older, newer)}`);
    const signs = [[".h-quiet-link", "::after"], [".h-quiet-link-back", "::before"], ["[rel=prev]", "::before"], ["[rel=next]", "::after"]];
    for (const [selector, pseudo] of signs) {
      const link = page.locator(selector).first();
      const holder = selector.startsWith("[") ? link.locator("span") : link;
      const rest = await diamondOf(holder, pseudo);
      expect(rest).toEqual({ backgroundColor: "rgba(0, 0, 0, 0)", rotate: "45deg", borderTopWidth: "1px", transitionDuration: "0s" });
      await link.hover();
      const pointed = await diamondOf(holder, pseudo);
      expect(pointed.rotate).toBe("0deg");
      expect(pointed.backgroundColor).not.toBe(rest.backgroundColor);
      await page.mouse.move(0, 500);
      await link.focus();
      expect(await diamondOf(holder, pseudo)).toEqual(pointed);
      await link.blur();
    }
    expect(await page.locator(".h-quiet-link-back").evaluate((element) => getComputedStyle(element, "::after").content)).toBe("none");
  });

  // Guards: two narrow columns with one word in a line.
  test("on a phone, the links of the pager stand below each other, and a long title wraps", async ({ page }) => {
    await page.setViewportSize(PHONE.viewport);
    await openMarkup(page, pager(older.replace("tuple", "tuple with many and very long names"), newer.replace("slow", "slow".repeat(20))));
    const [nav, first, second] = await Promise.all(["nav", "[rel=prev]", "[rel=next]"].map((selector) => page.locator(selector).boundingBox()));
    expect([first.width, second.width]).toEqual([nav.width, nav.width]);
    expect(second.y).toBeGreaterThanOrEqual(first.y + first.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe("forced colors, quiet link", () => {
  test.use({ contextOptions: { forcedColors: "active", reducedMotion: "reduce" } });

  // Guards: a diamond that vanishes, or that looks the same in both states.
  test("the diamond shows, and it has a fill on focus", async ({ page }) => {
    await openMarkup(page, '<a class="h-quiet-link" href="#a">All</a>');
    const link = page.locator("a");
    const rest = await diamondOf(link, "::after");
    await link.focus();
    const focused = await diamondOf(link, "::after");
    expect([rest.borderTopWidth, focused.borderTopWidth]).toEqual(["1px", "1px"]);
    expect(focused.backgroundColor).not.toBe(rest.backgroundColor);
    expect(focused.backgroundColor).toBe(await link.evaluate((element) => getComputedStyle(element).color));
  });
});
