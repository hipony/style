// The highlight of a chart column by chart.js.
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { openMarkup } from "./pages.mjs";

const SCRIPT = fileURLToPath(new URL("../../dist/chart.js", import.meta.url));
const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
const PAGES = [24, 31, 18, 36];
const NOTES = [12, 20, 27, 15];

test.use({
  colorScheme: "light",
  viewport: { width: 1000, height: 700 },
  contextOptions: { reducedMotion: "reduce" },
});

const TABLE = `
  <table class="h-chart-data" id="data">
    <thead><tr><th>Season</th><th>Pages</th><th>Notes</th></tr></thead>
    <tbody>${SEASONS.map((season, i) => `<tr><th>${season}</th><td>${PAGES[i]}</td><td>${NOTES[i]}</td></tr>`).join("")}</tbody>
  </table>`;

/** A chart with four columns of 160 px, a bar and a marker in each, and a line across them. */
const chart = ({ id = "chart", classes = "h-chart-interactive", table = TABLE, style = "" } = {}) => `
  <figure id="${id}" class="h-chart ${classes}" tabindex="0" role="group" style="${style}">
    <div class="h-chart-frame">
      <div class="h-chart-legend" aria-hidden="true">
        <div class="h-chart-legend-title">Winter</div>
        <div class="h-chart-legend-row"><svg class="h-chart-legend-key" width="16" height="16"></svg><span class="h-chart-legend-name">Pages</span><span class="h-chart-legend-value">36</span></div>
        <div class="h-chart-legend-row"><svg class="h-chart-legend-key" width="16" height="16"></svg><span class="h-chart-legend-name">Notes</span><span class="h-chart-legend-value">15</span></div>
      </div>
      <div class="h-chart-strip">
        <svg class="h-chart-axis" aria-hidden="true" width="32" height="100"></svg>
        <svg class="h-chart-plot" width="640" height="100">
          <rect class="h-chart-band" width="160" height="80"></rect>
          <path class="h-chart-line h-cs-2" d="M80 20L560 40"></path>
          ${SEASONS.map(
            (season, i) => `
              <rect class="h-chart-mark h-cs-1" data-i="${i}" x="${i * 160 + 60}" y="40" width="40" height="40"></rect>
              <circle class="h-chart-mark h-chart-pt h-cs-2" data-i="${i}" cx="${i * 160 + 80}" cy="20" r="3.5"></circle>
              <text data-i="${i}" x="${i * 160 + 80}" y="90" text-anchor="middle">${season}</text>`,
          ).join("")}
        </svg>
      </div>
    </div>
    <figcaption>The caption</figcaption>
    ${table}
    <p class="h-chart-live" aria-live="polite"></p>
  </figure>`;

const OUTSIDE = `<p id="outside" style="margin: 40px 0">A text outside</p><button>A button</button>`;

async function openChart(page, html = chart() + OUTSIDE) {
  await openMarkup(page, html);
  await page.addScriptTag({ path: SCRIPT });
}

/** What the reader sees of a chart: the left edge of the band, the columns that are not pale, and the legend. */
const shown = (page, id = "chart") =>
  page.evaluate((id) => {
    const figure = document.getElementById(id);
    const plot = figure.querySelector(".h-chart-plot");
    const band = plot.querySelector(".h-chart-band");
    const probe = document.body.appendChild(document.createElement("p"));
    probe.style.color = "color-mix(in srgb, var(--h-cs-1), var(--h-cs-1))";
    const full = getComputedStyle(probe).color;
    probe.remove();
    return {
      band:
        getComputedStyle(band).visibility === "visible"
          ? Math.round(band.getBoundingClientRect().left - plot.getBoundingClientRect().left)
          : null,
      full: [...plot.querySelectorAll("rect[data-i]")]
        .filter((mark) => getComputedStyle(mark).fill === full)
        .map((mark) => Number(mark.dataset.i)),
      legend: [...figure.querySelectorAll(".h-chart-legend-title, .h-chart-legend-value")].map((part) => part.textContent),
    };
  }, id);

const REST = { band: null, full: [0, 1, 2, 3], legend: ["Winter", "36", "15"] };
const column = (i) => ({ band: i * 160, full: [i], legend: [SEASONS[i], `${PAGES[i]}`, `${NOTES[i]}`] });

/** The middle of the column `i` in the window. */
async function pointOf(page, i, id = "chart") {
  const box = await page.locator(`#${id} .h-chart-plot`).boundingBox();
  return [box.x + i * 160 + 80, box.y + 50];
}

const hover = async (page, i, id) => page.mouse.move(...(await pointOf(page, i, id)));
const liveOf = (page) => page.locator(".h-chart-live").textContent();
const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
};

test("the pointer over a column marks it and shows its values", async ({ page }) => {
  await openChart(page);
  expect(await shown(page)).toEqual(REST);
  for (const i of [0, 2, 3]) {
    await hover(page, i);
    expect(await shown(page)).toEqual(column(i));
  }
  // The first and the last pixel of a column.
  const [middle, y] = await pointOf(page, 1);
  await page.mouse.move(middle - 79, y);
  expect(await shown(page)).toEqual(column(1));
  await page.mouse.move(middle + 79, y);
  expect(await shown(page)).toEqual(column(1));
});

// Guards: a column that the script counts in px of the plot and not of the window.
test("the pointer finds its column in a chart that the page scales", async ({ page }) => {
  await openChart(page, `<div style="transform: scale(0.5); transform-origin: 0 0">${chart()}</div>`);
  const box = await page.locator(".h-chart-plot").boundingBox();
  await page.mouse.move(box.x + 2.5 * 80, box.y + 20);
  expect((await shown(page)).full).toEqual([2]);
});

test("a marker of the column grows, and the label of the column takes the text color", async ({ page }) => {
  await openChart(page);
  await hover(page, 1);
  const look = await page.evaluate(() => {
    const color = (name) => {
      const probe = document.body.appendChild(document.createElement("p"));
      probe.style.color = `var(${name})`;
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    };
    const plot = document.querySelector(".h-chart-plot");
    return {
      widths: [...plot.querySelectorAll("circle")].map((marker) => Math.round(marker.getBoundingClientRect().width)),
      labels: [...plot.querySelectorAll("text")].map((label) =>
        ["--h-text", "--h-text-second"].find((name) => color(name) === getComputedStyle(label).fill),
      ),
    };
  });
  expect(look.widths[1]).toBeGreaterThan(look.widths[0]);
  expect(new Set([look.widths[0], look.widths[2], look.widths[3]]).size).toBe(1);
  expect(look.labels).toEqual(["--h-text-second", "--h-text", "--h-text-second", "--h-text-second"]);
});

test("a pointer that leaves the chart returns it to rest", async ({ page }) => {
  await openChart(page);
  await hover(page, 1);
  await page.locator("#outside").hover();
  expect(await shown(page)).toEqual(REST);
});

test("the loss of the focus returns the chart to rest", async ({ page }) => {
  await openChart(page);
  await page.locator("#chart").focus();
  await page.keyboard.press("Home");
  expect(await shown(page)).toEqual(column(0));
  await page.keyboard.press("Tab");
  expect(await shown(page)).toEqual(REST);
});

// Guards: a pointer on the text of the page that clears the column of the keys.
test("a pointer that moves outside the chart keeps the column of a key", async ({ page }) => {
  await openChart(page);
  await page.locator("#outside").hover();
  await page.locator("#chart").focus();
  await page.keyboard.press("Home");
  await page.locator("button").hover();
  expect(await shown(page)).toEqual(column(0));
});

test("the keys move by a column, stop at the ends, and write the live line", async ({ page }) => {
  await openChart(page);
  await page.locator("#chart").focus();
  const steps = [
    ["ArrowLeft", 2],
    ["ArrowLeft", 1],
    ["ArrowRight", 2],
    ["End", 3],
    ["ArrowRight", 3],
    ["Home", 0],
    ["ArrowLeft", 0],
  ];
  for (const [key, i] of steps) {
    await page.keyboard.press(key);
    expect(await shown(page), key).toEqual(column(i));
    expect(await liveOf(page), key).toBe(`${SEASONS[i]}. Pages: ${PAGES[i]}, Notes: ${NOTES[i]}`);
  }
});

test("a key with Ctrl, Alt, or Meta, and a key on a control in the chart, stay with the page", async ({ page }) => {
  await openChart(page, chart({ table: `${TABLE}<input id="field" value="text">` }));
  const passes = (selector, init) =>
    page.locator(selector).evaluate(
      (element, init) => element.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true, ...init })),
      init,
    );
  for (const modifier of ["ctrlKey", "altKey", "metaKey"]) expect(await passes("#chart", { [modifier]: true }), modifier).toBe(true);
  expect(await passes("#field", {})).toBe(true);
  expect(await shown(page)).toEqual(REST);
  expect(await passes("#chart", {})).toBe(false);
});

test.describe("touch", () => {
  test.use({ hasTouch: true });

  test("a tap selects a column, and a tap outside returns the chart to rest", async ({ page }) => {
    await openChart(page);
    await page.touchscreen.tap(...(await pointOf(page, 1)));
    expect(await shown(page)).toEqual(column(1));
    await page.locator("#outside").tap();
    expect(await shown(page)).toEqual(REST);
  });

  test("a pan of the strip selects no column", async ({ page }) => {
    await openChart(page);
    const [x, y] = await pointOf(page, 1);
    await page.evaluate(
      ([x, y]) => {
        const at = (type, clientX) =>
          document
            .elementFromPoint(clientX, y)
            .dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch", clientX, clientY: y }));
        at("pointerdown", x);
        at("pointermove", x + 20);
        at("pointermove", x + 200);
      },
      [x, y],
    );
    expect(await shown(page)).toEqual(REST);
  });
});

test.describe("a narrow strip", () => {
  test.use({ viewport: { width: 390, height: 700 } });

  test("a key scrolls its column into view, clear of the value axis", async ({ page }) => {
    await openChart(page);
    await page.locator("#chart").focus();
    for (const key of ["End", "Home", "ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft"]) {
      await page.keyboard.press(key);
      const { band, axis, strip } = await page.evaluate(() => {
        const boxOf = (name) => document.querySelector(name).getBoundingClientRect().toJSON();
        return { band: boxOf(".h-chart-band"), axis: boxOf(".h-chart-axis"), strip: boxOf(".h-chart-strip") };
      });
      expect(band.left, key).toBeGreaterThanOrEqual(axis.right - 1);
      expect(band.right, key).toBeLessThanOrEqual(strip.right + 1);
    }
  });

  test("a hidden table that is wider than the window does not widen the page", async ({ page }) => {
    await openChart(page, chart({ table: TABLE.replace("Notes", "A series with a long name ".repeat(5)) }));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});

test("a chart that enters the page after the script has the highlight", async ({ page }) => {
  await openChart(page, "");
  await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), chart());
  await hover(page, 1);
  expect(await shown(page)).toEqual(column(1));
});

test("a chart without the class has no highlight", async ({ page }) => {
  await openChart(page, chart({ classes: "" }));
  await hover(page, 1);
  await page.locator("#chart").focus();
  await page.keyboard.press("Home");
  expect(await shown(page)).toEqual(REST);
});

test("a chart that loses the class loses the band and the dim at once, and the values at the next event", async ({ page }) => {
  await openChart(page);
  await hover(page, 1);
  await page.evaluate(() => document.querySelector("#chart").classList.remove("h-chart-interactive"));
  expect(await shown(page)).toMatchObject({ band: null, full: REST.full });
  await hover(page, 2);
  expect(await shown(page)).toEqual(REST);
});

test("only one chart has a column", async ({ page }) => {
  await openChart(page, chart() + chart({ id: "other" }));
  await page.locator("#chart").focus();
  await page.keyboard.press("Home");
  await hover(page, 2, "other");
  expect(await shown(page)).toEqual(REST);
  expect(await shown(page, "other")).toEqual(column(2));
});

test("a chart without a table or without a row does not change, and throws no error", async ({ page }) => {
  const errors = errorsOf(page);
  await openChart(page, chart({ table: "" }) + chart({ id: "empty", table: `<table class="h-chart-data"></table>` }));
  for (const id of ["chart", "empty"]) {
    await hover(page, 1, id);
    await page.locator(`#${id}`).focus();
    await page.keyboard.press("Home");
    expect(await shown(page, id)).toEqual(REST);
  }
  expect(errors).toEqual([]);
});

// Guards: an error for a page that writes only a part of the markup.
test("a chart without the band, the live line, and the legend values marks its column", async ({ page }) => {
  const errors = errorsOf(page);
  await openChart(page);
  await page.evaluate(() => {
    for (const part of document.querySelectorAll(".h-chart-band, .h-chart-live, .h-chart-legend-title, .h-chart-legend-value")) part.remove();
  });
  await page.locator("#chart").focus();
  await page.keyboard.press("Home");
  expect(await page.evaluate(() => [...document.querySelectorAll("rect.h-chart-dim")].map((mark) => mark.dataset.i))).toEqual(["1", "2", "3"]);
  expect(errors).toEqual([]);
});

test("a dimmed mark has the strength of the page times the shade", async ({ page }) => {
  await openChart(page, chart({ style: "--h-chart-strength: 50%" }));
  await hover(page, 1);
  const { dimmed, selected, line, expected } = await page.evaluate(() => {
    const mixed = (n, percent) => {
      const probe = document.body.appendChild(document.createElement("p"));
      probe.style.color = `color-mix(in srgb, var(--h-cs-${n}) ${percent}%, var(--h-window))`;
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    };
    const fill = (i) => getComputedStyle(document.querySelector(`rect[data-i="${i}"]`)).fill;
    return {
      dimmed: fill(0),
      selected: fill(1),
      line: getComputedStyle(document.querySelector(".h-chart-line")).stroke,
      expected: [mixed(1, 26), mixed(1, 50), mixed(2, 50)],
    };
  });
  expect([dimmed, selected, line]).toEqual(expected);
});

/** The transition time of the band, a bar, and a marker of a chart with a column. */
const timesOf = (page) =>
  page.evaluate(() =>
    [".h-chart-band", "rect[data-i]", "circle[data-i]"].map((part) =>
      Math.max(...getComputedStyle(document.querySelector(part)).transitionDuration.split(",").map(Number.parseFloat)),
    ),
  );

test("with reduced motion, no part has a transition", async ({ page }) => {
  await openChart(page);
  await hover(page, 1);
  expect(await timesOf(page)).toEqual([0, 0, 0]);
});

test.describe("with motion", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("the band shows at the first column at once, and slides to the next one", async ({ page }) => {
    await openChart(page);
    await hover(page, 2);
    const slides = () =>
      page.evaluate(() => document.querySelector(".h-chart-band").getAnimations().map(({ transitionProperty }) => transitionProperty));
    expect(await slides()).toEqual([]);
    expect(await timesOf(page)).toEqual([0.14, 0.14, 0.14]);
    const [x, y] = await pointOf(page, 1);
    const started = page.evaluate(
      () => new Promise((resolve) => document.querySelector(".h-chart-band").addEventListener("transitionrun", ({ propertyName }) => resolve(propertyName))),
    );
    await page.mouse.move(x, y);
    expect(await started).toBe("transform");
  });
});

test("print shows the chart without the band, the dim, and the growth", async ({ page }) => {
  await openChart(page);
  const widths = () =>
    page.evaluate(() => [...document.querySelectorAll("circle[data-i]")].map((marker) => Math.round(marker.getBoundingClientRect().width)));
  const atRest = await widths();
  await hover(page, 1);
  await page.emulateMedia({ media: "print" });
  expect((await shown(page)).full).toEqual(REST.full);
  expect(await widths()).toEqual(atRest);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".h-chart-band")).display)).toBe("none");
});

test.describe("forced colors", () => {
  test.use({ contextOptions: { forcedColors: "active", reducedMotion: "reduce" } });

  test("the band is an outline of the system, and the labels keep the system color", async ({ page }) => {
    await openChart(page);
    await hover(page, 1);
    const { band, labels, expected } = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("p"));
      probe.style.cssText = "forced-color-adjust: none; color: Highlight; background: Canvas; border: 1px solid CanvasText";
      const { color, backgroundColor, borderTopColor } = getComputedStyle(probe);
      const { fill, stroke } = getComputedStyle(document.querySelector(".h-chart-band"));
      const labels = [...document.querySelectorAll("text[data-i]")].map((label) => getComputedStyle(label).fill);
      return { band: [fill, stroke], labels, expected: { band: [backgroundColor, color], text: borderTopColor } };
    });
    expect(band).toEqual(expected.band);
    expect(new Set(labels)).toEqual(new Set([expected.text]));
  });
});

// Guards: a table that is visible, or that makes the page wider than the window.
test("the table and the live line take no space", async ({ page }) => {
  await openChart(page, chart());
  const heightOf = () => page.locator("#chart").evaluate((figure) => figure.getBoundingClientRect().height);
  const height = await heightOf();
  const clips = await page.evaluate(() =>
    [".h-chart-data", ".h-chart-live"].map((part) => getComputedStyle(document.querySelector(part)).clipPath),
  );
  expect(clips).toEqual(["inset(50%)", "inset(50%)"]);
  await page.evaluate(() => {
    for (const part of document.querySelectorAll(".h-chart-data, .h-chart-live")) part.remove();
  });
  expect(await heightOf()).toBe(height);
});

test("the script leaves no name in the global scope", async ({ page }) => {
  // A name that the script declares in the global scope makes its second run
  // fail.
  const errors = errorsOf(page);
  await openMarkup(page, chart());
  const before = await page.evaluate(() => Object.getOwnPropertyNames(globalThis));
  await page.addScriptTag({ path: SCRIPT });
  await page.addScriptTag({ path: SCRIPT });
  const after = await page.evaluate(() => Object.getOwnPropertyNames(globalThis));
  expect(after.filter((name) => !before.includes(name))).toEqual([]);
  expect(errors).toEqual([]);
});
