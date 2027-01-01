// The behavior of the figures. The screenshots of specimen.spec.mjs check
// their look.
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { openMarkup } from "./pages.mjs";

const FORCED = { forcedColors: "active", reducedMotion: "no-preference" };

test.use({
  colorScheme: "light",
  viewport: { width: 1440, height: 900 },
  contextOptions: { reducedMotion: "no-preference" },
});

const SIGIL = `
  <div class="h-sigil" aria-hidden="true">
    <i class="h-sigil-frame"></i>
    <div class="h-sigil-heart"><i class="h-sigil-diamond"></i><i class="h-sigil-hand"></i><i class="h-sigil-core"></i></div>
  </div>`;
const GLOW = '<div class="h-glow" aria-hidden="true"></div>';

const SPINNER = '<div class="h-spinner" role="status" aria-label="Loading"><span></span></div>';

const SIGIL_PARTS = [".h-sigil-frame", ".h-sigil-heart", ".h-sigil-diamond", ".h-sigil-hand", ".h-sigil-core"];

/** The computed values of `properties` for the first element of each selector. */
const stylesOf = (page, selectors, properties) =>
  page.evaluate(
    ([selectors, properties]) =>
      Object.fromEntries(
        selectors.map((selector) => {
          const style = getComputedStyle(document.querySelector(selector));
          return [selector, properties.map((property) => style[property])];
        }),
      ),
    [selectors, properties],
  );

/** The computed value of the system color `name`. */
const systemColor = (page, name) =>
  page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement("p"));
    probe.style.cssText = `forced-color-adjust: none; color: ${name}`;
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

/** The computed value of the color token `name`, also in forced colors. */
const tokenColor = (page, name) => systemColor(page, `var(${name})`);

/** The full color of the series `n`, in the form that the browser gives to a mixed color. */
const seriesColor = (page, n) => systemColor(page, `color-mix(in srgb, var(--h-cs-${n}), var(--h-cs-${n}))`);

/** The color of the pixel at each [x, y] in the box of `selector`, as [red, green, blue]. */
async function pixelsOf(page, selector, points) {
  const box = await page.locator(selector).boundingBox();
  const image = await page.screenshot({ clip: box });
  return page.evaluate(
    async ([source, points]) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d");
      canvas.drawImage(image, 0, 0);
      return points.map(([x, y]) => [...canvas.getImageData(x, y, 1, 1).data].slice(0, 3));
    },
    [`data:image/png;base64,${image.toString("base64")}`, points],
  );
}

/** The part, the state, the repeats, and the delay of each animation of the page, sorted by the part. */
const loopsOf = (page) =>
  page.evaluate(() =>
    document
      .getAnimations()
      .filter((animation) => animation instanceof CSSAnimation)
      .map(({ effect, playState }) => {
        const { delay, iterations } = effect.getTiming();
        const part = (effect.target.className || effect.target.localName) + (effect.pseudoElement ?? "");
        return { part, playState, endless: iterations === Infinity, delay };
      })
      .sort((a, b) => (a.part < b.part ? -1 : 1)),
  );

for (const width of [200, 800]) {
  test(`the parts of a sigil of ${width} px keep their share and its center`, async ({ page }) => {
    await openMarkup(page, `<div style="width: ${width}px">${SIGIL}</div>`);
    const { sigil, parts } = await page.evaluate((selectors) => {
      // The box of a turned square is larger, but its center stays.
      const measure = (selector) => {
        const element = document.querySelector(selector);
        const box = element.getBoundingClientRect();
        return {
          size: [element.offsetWidth, element.offsetHeight],
          center: [box.x + box.width / 2, box.y + box.height / 2],
        };
      };
      return { sigil: measure(".h-sigil"), parts: selectors.map(measure) };
    }, SIGIL_PARTS);
    expect(sigil.size).toEqual([width, width]);
    const shares = parts.map(({ size }) => size.map((length) => length / width));
    expect(shares).toEqual([0.58, 1, 0.28, 0.28, 0.09].map((share) => [share, share]));
    for (const { center } of parts) {
      expect(center[0]).toBeCloseTo(sigil.center[0], 1);
      expect(center[1]).toBeCloseTo(sigil.center[1], 1);
    }
  });
}

for (const [name, figure, height] of [
  ["sigil", SIGIL, 300],
  ["glow", GLOW, 200],
  ["spinner", SPINNER, 300],
  ["square", '<div class="h-square"></div>', 300],
]) {
  test(`the ${name} keeps its ratio in a flex row that is taller`, async ({ page }) => {
    await openMarkup(page, `<div class="row" style="display: flex; width: 300px; height: 600px">${figure}</div>`);
    const size = await page.locator(".row > *").evaluate(({ offsetWidth, offsetHeight }) => [offsetWidth, offsetHeight]);
    expect(size).toEqual([300, height]);
  });
}

test("the hand and the core turn with --h-sigil-turn", async ({ page }) => {
  await openMarkup(page, SIGIL);
  const turned = [".h-sigil-hand", ".h-sigil-core"];
  expect(await stylesOf(page, turned, ["rotate"])).toEqual({ ".h-sigil-hand": ["0deg"], ".h-sigil-core": ["0deg"] });
  await page.evaluate(() => document.body.style.setProperty("--h-sigil-turn", "1"));
  await expect
    .poll(() => stylesOf(page, turned, ["rotate"]))
    .toEqual({ ".h-sigil-hand": ["90deg"], ".h-sigil-core": ["-90deg"] });
});

test("the loops of the sigil leave transform, scale, and opacity to the consumer", async ({ page }) => {
  await openMarkup(page, SIGIL);
  const loops = await loopsOf(page);
  expect(loops.length).toBe(2);
  const styles = await stylesOf(page, SIGIL_PARTS, ["transform", "scale", "opacity"]);
  expect(styles).toEqual(Object.fromEntries(SIGIL_PARTS.map((part) => [part, ["none", "none", "1"]])));
});

test("each loop moves without an end, and --h-clock shifts it", async ({ page }) => {
  await openMarkup(page, SIGIL + GLOW + SPINNER);
  const parts = ["h-glow", "h-sigil-frame", "h-sigil-heart", "h-spinner::after", "h-spinner::before", "span"];
  const loops = (delay) => parts.map((part) => ({ part, playState: "running", endless: true, delay }));
  expect(await loopsOf(page)).toEqual(loops(0));
  await page.evaluate(() => document.body.style.setProperty("--h-clock", "-30s"));
  expect(await loopsOf(page)).toEqual(loops(-30_000));
});

/** The computed values of `properties` for the two diamonds and the center square of the spinner. */
const spinnerStyles = (page, properties) =>
  page.evaluate((properties) => {
    const spinner = document.querySelector(".h-spinner");
    const styles = [
      getComputedStyle(spinner, "::before"),
      getComputedStyle(spinner, "::after"),
      getComputedStyle(spinner.querySelector("span")),
    ];
    return styles.map((style) => properties.map((property) => style[property]));
  }, properties);

test("the parts of the spinner follow a width that a consumer sets", async ({ page }) => {
  await openMarkup(page, SPINNER.replace("h-spinner", "h-spinner mine"));
  const sizes = () => spinnerStyles(page, ["width", "height", "left", "top"]);
  expect(await sizes()).toEqual([
    ["180px", "180px", "60px", "60px"],
    ["180px", "180px", "60px", "60px"],
    ["60px", "60px", "120px", "120px"],
  ]);
  await page.addStyleTag({ content: ".mine { width: 100px; }" });
  expect(await sizes()).toEqual([
    ["60px", "60px", "20px", "20px"],
    ["60px", "60px", "20px", "20px"],
    ["20px", "20px", "40px", "40px"],
  ]);
});

/** The blend modes of the two diamonds for the system theme and for each stored choice. */
async function blendModes(page) {
  await openMarkup(page, SPINNER);
  const modes = {};
  for (const theme of ["system", "light", "dark"]) {
    await page.evaluate((theme) => {
      if (theme !== "system") document.documentElement.dataset.theme = theme;
    }, theme);
    const [before, after] = await spinnerStyles(page, ["mixBlendMode"]);
    modes[theme] = [...before, ...after];
  }
  return modes;
}

const MULTIPLY = ["multiply", "multiply"];
const SCREEN = ["screen", "screen"];
const NORMAL = ["normal", "normal"];

for (const [colorScheme, system] of Object.entries({ light: MULTIPLY, dark: SCREEN })) {
  test.describe(`${colorScheme} system`, () => {
    test.use({ colorScheme });

    test("the diamonds of the spinner blend by the theme of the page", async ({ page }) => {
      expect(await blendModes(page)).toEqual({ system, light: MULTIPLY, dark: SCREEN });
    });
  });
}

test.describe("forced colors", () => {
  test.use({ contextOptions: FORCED });

  for (const colorScheme of ["light", "dark"]) {
    test.describe(`${colorScheme} system`, () => {
      test.use({ colorScheme });

      test("the diamonds of the spinner do not blend", async ({ page }) => {
        expect(await blendModes(page)).toEqual({ system: NORMAL, light: NORMAL, dark: NORMAL });
      });
    });
  }

  test("each part of the spinner has a border of the text color", async ({ page }) => {
    await openMarkup(page, SPINNER);
    const text = await systemColor(page, "CanvasText");
    const styles = await spinnerStyles(page, ["borderTopStyle", "borderTopWidth", "borderTopColor"]);
    expect(styles).toEqual([
      ["solid", "2px", text],
      ["solid", "2px", text],
      ["solid", "2px", text],
    ]);
  });

  test("each line of the sigil keeps the alpha of its light token", async ({ page }) => {
    const { themes } = JSON.parse(await readFile(new URL("../../dist/tokens.json", import.meta.url), "utf8"));
    const alphaOf = (token) => Number((parseInt(themes.light[token].slice(7), 16) / 255).toFixed(2));
    const ink = alphaOf("--h-sigil-ink");
    const hand = alphaOf("--h-sigil-hand");
    await openMarkup(page, SIGIL);
    const lines = SIGIL_PARTS.filter((part) => part !== ".h-sigil-heart");
    const styles = await stylesOf(page, lines, ["borderTopColor"]);
    const alphas = Object.values(styles).map(([color]) => Number(/[,/] ?([\d.]+)\)$/.exec(color)?.[1]));
    expect(alphas).toEqual([ink, ink / 2, hand, ink]);
  });
});

/** A positioned box of 300 px, as the layer of a page that holds the scene. */
const scene = (html, style = "") => `<div class="scene" style="position: relative; height: 300px; ${style}">${html}</div>`;

const GRAIN = scene('<div class="h-grain"></div>');

for (const colorScheme of ["light", "dark"]) {
  test.describe(`${colorScheme} system`, () => {
    test.use({ colorScheme });

    test("the grain shows in the light theme on a screen only", async ({ page }) => {
      await openMarkup(page, GRAIN);
      const grain = page.locator(".h-grain");
      const shown = { system: await grain.isVisible() };
      for (const theme of ["light", "dark"]) {
        await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
        shown[theme] = await grain.isVisible();
      }
      expect(shown).toEqual({ system: colorScheme === "light", light: true, dark: false });
      await page.emulateMedia({ media: "print" });
      await page.evaluate(() => (document.documentElement.dataset.theme = "light"));
      await expect(grain).toBeHidden();
    });
  });
}

test("a page requests the tile of the grain only with a grain element", async ({ page }) => {
  // set up: a host that serves dist/ and one page
  const requested = [];
  let body = "";
  await page.route("http://site.test/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    requested.push(pathname);
    if (pathname === "/") {
      const html = `<!doctype html><link rel="stylesheet" href="/lib/hipony.css"><body>${body}`;
      return route.fulfill({ contentType: "text/html", body: html });
    }
    const file = new URL(`../../dist/${pathname.replace("/lib/", "")}`, import.meta.url);
    const content = await readFile(file).catch(() => null);
    return content ? route.fulfill({ path: file.pathname }) : route.fulfill({ status: 404 });
  });

  // act and check
  await page.goto("http://site.test/", { waitUntil: "networkidle" });
  expect(requested).toContain("/lib/hipony.css");
  expect(requested).not.toContain("/lib/grain.webp");
  body = GRAIN;
  const tile = page.waitForResponse("http://site.test/lib/grain.webp");
  await page.goto("http://site.test/");
  expect((await tile).status()).toBe(200);
});

/** The width of the square, and the shift, the turn, the time, and the delay of its drift. */
const driftOf = (page, selector = ".h-square") =>
  page.locator(selector).evaluate((square) => {
    const [drift] = square.getAnimations();
    const { delay, duration } = drift.effect.getComputedTiming();
    drift.pause();
    drift.currentTime = delay + duration;
    const { a, b, e, f } = new DOMMatrix(getComputedStyle(square).transform);
    return { width: square.offsetWidth, x: e, y: f, turn: (Math.atan2(b, a) * 180) / Math.PI, duration, delay };
  });

for (const width of [60, 300]) {
  test(`a square of ${width} px drifts by a share of its width`, async ({ page }) => {
    await openMarkup(page, `<div style="width: ${width}px"><div class="h-square"></div></div>`);
    const drift = await driftOf(page);
    expect(drift).toMatchObject({ width, duration: 130_000, delay: 0 });
    expect(drift.x / width).toBeCloseTo(-0.1667, 3);
    expect(drift.y / width).toBeCloseTo(0.1364, 3);
    expect(drift.turn).toBeCloseTo(-24, 3);
  });
}

test("the input properties of an ancestor set the line, the opacity, and the drift of a square", async ({ page }) => {
  const inputs = `
    --h-square-line: 2px; --h-square-opacity: 0.24;
    --h-square-x: calc(100% * 30 / 300.3); --h-square-y: calc(100% * -22 / 300.3);
    --h-square-turn: 18deg; --h-square-time: 150s; --h-square-delay: -40s; --h-clock: -30s;`;
  await openMarkup(page, `<div style="width: 300px; ${inputs}"><div class="h-square"></div></div>`);
  const styles = await stylesOf(page, [".h-square"], ["borderTopWidth", "opacity"]);
  expect(styles).toEqual({ ".h-square": ["2px", "0.24"] });
  const drift = await driftOf(page);
  expect(drift).toMatchObject({ duration: 150_000, delay: -70_000 });
  expect(drift.x).toBeCloseTo((300 * 30) / 300.3, 2);
  expect(drift.y).toBeCloseTo((300 * -22) / 300.3, 2);
  expect(drift.turn).toBeCloseTo(18, 3);
});

const SQUARES = '<div class="h-square"></div><div class="h-square h-square-solid"></div>';
const fillsOf = async (page) => {
  const styles = await stylesOf(page, [".h-square", ".h-square-solid"], ["backgroundColor"]);
  return Object.values(styles).flat();
};
const NO_FILL = /^(?:transparent|rgba\(.*, 0\))$/;

test("only a solid square has a fill, of the text color", async ({ page }) => {
  await openMarkup(page, SQUARES);
  const [outline, solid] = await fillsOf(page);
  const text = await tokenColor(page, "--h-text");
  expect(outline).toMatch(NO_FILL);
  expect(solid).toBe(text);
});

const VEIL = '<div class="h-veil"></div>';
const VEIL_INPUTS = "--h-veil-start: 0px; --h-veil-end: 200px; --h-veil-fade-start: 0px; --h-veil-top: 50px;";

/** The strength of an opaque veil on a black scene at each [x, y], from 0 to 1 in steps of 0.1. */
async function veilStrength(page, points) {
  await page.addStyleTag({ content: ".scene { background: black; } .h-veil { opacity: 1; }" });
  const pixels = await pixelsOf(page, ".scene", points);
  return pixels.map(([red]) => Math.round((red / 255) * 10) / 10);
}

const fillOfVeil = (page) =>
  page.locator(".h-veil").evaluate((veil) => {
    const { backgroundColor, backgroundImage } = getComputedStyle(veil);
    return { color: backgroundColor, image: backgroundImage };
  });

test("the veil is a band with soft edges in the center of its container", async ({ page }) => {
  await openMarkup(page, scene(VEIL, "width: 1200px"));
  // The band of 42rem and 160 px goes from 184 to 1016.
  const strength = await veilStrength(page, [[182, 0], [224, 0], [265, 0], [600, 299], [934, 0], [975, 0], [1017, 0]]);
  expect(strength).toEqual([0, 0.5, 1, 1, 1, 0.5, 0]);
});

test("the input properties set the edges of the veil", async ({ page }) => {
  await openMarkup(page, scene(VEIL, `width: 1200px; ${VEIL_INPUTS} --h-veil-fade-end: 60px;`));
  const strength = await veilStrength(page, [[0, 49], [0, 51], [938, 51], [969, 51], [1001, 51]]);
  expect(strength).toEqual([0, 1, 1, 0.5, 0]);
});

test.describe("a window of 700 px", () => {
  test.use({ viewport: { width: 700, height: 844 } });

  test("the veil is a band that does not make the page scroll", async ({ page }) => {
    await openMarkup(page, scene(VEIL, "position: absolute; inset: 0 0 auto"));
    const pageScroll = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(pageScroll).toBe(0);
    // The band starts 66 px left of the window, so 14 px of its soft edge show.
    const strength = await veilStrength(page, [[0, 0], [15, 0], [684, 0], [699, 0]]);
    expect(strength).toEqual([0.8, 1, 1, 0.8]);
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 699, height: 844 } });

  for (const [name, inputs] of [
    ["with no input property", ""],
    ["with input properties", VEIL_INPUTS],
  ]) {
    test(`the veil covers the full width with no soft edge ${name}`, async ({ page }) => {
      await openMarkup(page, scene(VEIL, inputs));
      const strength = await veilStrength(page, [[0, 51], [340, 51], [682, 51]]);
      expect(strength).toEqual([1, 1, 1]);
    });
  }
});

test("the grain and the veil let the pointer through", async ({ page }) => {
  await openMarkup(page, scene('<a href="#x">link</a><div class="h-grain"></div><div class="h-veil"></div>'));
  const target = await page.evaluate(() => {
    const { x, y } = document.querySelector("a").getBoundingClientRect();
    return document.elementFromPoint(x + 2, y + 2).localName;
  });
  expect(target).toBe("a");
});

test("no loop of a figure runs in print", async ({ page }) => {
  await openMarkup(page, SIGIL + GLOW + SPINNER + SQUARES);
  await page.emulateMedia({ media: "print" });
  expect(await loopsOf(page)).toEqual([]);
});

test.describe("the scene in forced colors", () => {
  test.use({ contextOptions: FORCED });

  test("a solid square keeps its fill, and an outline has none", async ({ page }) => {
    await openMarkup(page, SQUARES);
    const [outline, solid] = await fillsOf(page);
    expect(outline).toMatch(NO_FILL);
    expect(solid).toBe(await systemColor(page, "CanvasText"));
  });

  test("the veil keeps its band, in the color of the system page", async ({ page }) => {
    await openMarkup(page, scene(VEIL));
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    const canvas = await systemColor(page, "Canvas");
    const { image } = await fillOfVeil(page);
    expect(image).toContain(`, ${canvas} `);
    expect(image).not.toContain(await tokenColor(page, "--h-background"));
  });

  test("the veil has the color of the system page on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openMarkup(page, scene(VEIL));
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    const canvas = await systemColor(page, "Canvas");
    expect(await fillOfVeil(page)).toEqual({ color: canvas, image: "none" });
  });
});

const OPENING_PARTS = [".h-sigil", ".h-sigil-frame", ".h-sigil-diamond", ".h-sigil-hand", ".h-glow"];
const opening = (attributes) => `<div ${attributes}>${SIGIL}${GLOW}</div>`;

/** Returns the scale, the opacity, and the turn of the transform of each part that opens. `share` is
    the fraction of the opening that has run. The loops stand at their start. */
const posesOf = (page, share) =>
  page.evaluate(
    ([selectors, share]) => {
      for (const animation of document.getAnimations()) {
        if (!(animation instanceof CSSAnimation)) continue;
        const { duration, iterations } = animation.effect.getComputedTiming();
        animation.pause();
        animation.currentTime = iterations === Infinity ? 0 : duration * share;
      }
      const round = (value) => Math.round(value * 1000) / 1000 + 0;
      return Object.fromEntries(
        selectors.map((selector) => {
          const { scale, opacity, transform } = getComputedStyle(document.querySelector(selector));
          const { a, b } = new DOMMatrix(transform);
          const turn = round((Math.atan2(b, a) * 180) / Math.PI);
          return [selector, { scale: scale === "none" ? 1 : round(parseFloat(scale)), opacity: round(opacity), turn }];
        }),
      );
    },
    [OPENING_PARTS, share],
  );

for (const [name, attributes] of Object.entries({
  "with no clock": 'class="h-opening"',
  "with a clock": 'class="h-opening" style="--h-clock: -50000s"',
})) {
  test(`the opening starts folded ${name}`, async ({ page }) => {
    await openMarkup(page, opening(attributes));
    const poses = await posesOf(page, 0);
    expect(poses).toMatchObject({
      ".h-sigil": { scale: 0.37, opacity: 1 },
      ".h-sigil-frame": { opacity: 0, turn: 45 },
      ".h-sigil-diamond": { turn: -90 },
      ".h-sigil-hand": { turn: 45 },
      ".h-glow": { scale: 0.35 },
    });
  });
}

test("the opening ends at the look without the class", async ({ page }) => {
  await openMarkup(page, opening('class="page"'));
  await page.addStyleTag({ content: ".mine { opacity: 0.5; }" });
  await page.evaluate(() => document.querySelector(".h-sigil-frame").classList.add("mine"));
  const rest = await posesOf(page, 0);
  expect(rest[".h-sigil"].opacity).toBe(0.33);
  expect(rest[".h-sigil-frame"].opacity).toBe(0.5);
  await page.evaluate(() => document.querySelector(".page").classList.add("h-opening"));
  expect(await posesOf(page, 0)).not.toEqual(rest);
  expect(await posesOf(page, 0.99999)).toEqual(rest);
  expect(await posesOf(page, 1)).toEqual(rest);
});

test("the loops keep running when the class of the opening comes and goes", async ({ page }) => {
  await openMarkup(page, opening('class="page"'));
  const states = await page.evaluate(() => {
    const animations = () => document.getAnimations().filter((animation) => animation instanceof CSSAnimation);
    const page = document.querySelector(".page");
    const loops = animations();
    const kept = () => loops.filter((loop) => loop.playState === "running" && animations().includes(loop)).length;
    // The opening repeats the declaration of each loop, and the two must be equal.
    const timing = () => loops.map(({ effect }) => [effect.getTiming(), effect.getKeyframes()]);
    const before = JSON.stringify(timing());
    page.classList.add("h-opening");
    const during = { all: animations().length, kept: kept(), equal: JSON.stringify(timing()) === before };
    page.classList.remove("h-opening");
    return { during, after: { all: animations().length, kept: kept() } };
  });
  expect(states).toEqual({ during: { all: 8, kept: 3, equal: true }, after: { all: 3, kept: 3 } });
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the class of the opening changes nothing", async ({ page }) => {
    await openMarkup(page, opening('class="page"'));
    const rest = await posesOf(page, 0);
    await page.evaluate(() => document.querySelector(".page").classList.add("h-opening"));
    expect(await loopsOf(page)).toEqual([]);
    expect(await posesOf(page, 0)).toEqual(rest);
  });
});

/** A chart with a value axis of 32 px and a plot of 640 px. */
const chart = (classes = "") => `
  <figure class="h-chart ${classes}">
    <div class="h-chart-frame">
      <div class="h-chart-legend" aria-hidden="true">
        <div class="h-chart-legend-row"><svg class="h-chart-legend-key" width="16" height="16"></svg><span class="h-chart-legend-name">Pages</span></div>
      </div>
      <div class="h-chart-strip">
        <svg class="h-chart-axis" aria-hidden="true" width="32" height="100"><text x="28" y="50">10</text></svg>
        <svg class="h-chart-plot" role="img" aria-labelledby="caption" width="640" height="100">
          <rect class="h-chart-mark h-cs-1" x="20" y="20" width="20" height="60"></rect>
          <path class="h-chart-line h-cs-2" d="M50 50L90 60"></path>
          <line class="h-chart-base" x1="0" y1="80.5" x2="640" y2="80.5"></line>
        </svg>
      </div>
    </div>
    <figcaption id="caption">The caption</figcaption>
  </figure>`;
const column = (html) => `<main class="h-prose" style="max-width: var(--h-measure); margin-inline: auto">${html}</main>`;

/** Returns the boxes of the page column, the chart, and the parts of the chart. */
const chartBoxes = (page) =>
  page.evaluate(() => {
    const boxOf = (selector) => document.querySelector(selector).getBoundingClientRect().toJSON();
    return {
      column: boxOf("main"),
      figure: boxOf(".h-chart"),
      legend: boxOf(".h-chart-legend"),
      strip: boxOf(".h-chart-strip"),
      axis: boxOf(".h-chart-axis"),
      plot: boxOf(".h-chart-plot"),
    };
  });

test("each series class sets the color of a bar, a line, a cross, and a ring", async ({ page }) => {
  for (const series of [1, 2, 3, 4, 5, 6]) {
    await openMarkup(
      page,
      `<svg class="h-chart-plot">
        <rect class="h-chart-mark h-cs-${series}"></rect>
        <path class="h-chart-line h-cs-${series}"></path>
        <path class="h-chart-mark h-chart-pt h-chart-pt-cross h-cs-${series}"></path>
        <circle class="h-chart-mark h-chart-pt h-chart-pt-ring h-cs-${series}"></circle>
      </svg>`,
    );
    const color = await seriesColor(page, series);
    const shapes = ["rect", ".h-chart-line", ".h-chart-pt-cross", ".h-chart-pt-ring"];
    expect(await stylesOf(page, shapes, ["fill", "stroke"])).toEqual({
      rect: [color, "none"],
      ".h-chart-line": ["none", color],
      ".h-chart-pt-cross": ["none", color],
      ".h-chart-pt-ring": ["none", color],
    });
  }
});

/** A mark of each shape at the strength of its ancestor, and a bar at its own strength. */
const pale = (strength) => `
  <svg class="h-chart-plot" style="--h-chart-strength: ${strength}">
    <rect class="h-chart-mark h-cs-1"></rect>
    <path class="h-chart-line h-cs-2"></path>
    <circle class="h-chart-mark h-chart-pt h-cs-3"></circle>
    <path class="h-chart-mark h-chart-pt h-chart-pt-cross h-cs-5"></path>
    <circle class="h-chart-mark h-chart-pt h-chart-pt-ring h-cs-6"></circle>
  </svg>
  <svg class="h-chart-plot">
    <rect id="own" class="h-chart-mark h-cs-1" style="--h-chart-strength: ${strength}"></rect>
    <rect id="full" class="h-chart-mark h-cs-1"></rect>
  </svg>`;

/** Checks the marks of `pale` against the series colors at `percent` over the color `ground`. */
async function expectPale(page, percent, ground) {
  const mixed = (n) => systemColor(page, `color-mix(in srgb, var(--h-cs-${n}) ${percent}, ${ground})`);
  const bar = await mixed(1);
  const line = await mixed(2);
  const marker = await mixed(3);
  const cross = await mixed(5);
  const ring = await mixed(6);
  const edge = await systemColor(page, ground);
  const full = await seriesColor(page, 1);
  const shapes = ["rect", ".h-chart-line", ".h-cs-3", ".h-chart-pt-cross", ".h-chart-pt-ring", "#own", "#full"];
  expect(await stylesOf(page, shapes, ["fill", "stroke"])).toEqual({
    rect: [bar, "none"],
    ".h-chart-line": ["none", line],
    ".h-cs-3": [marker, edge],
    ".h-chart-pt-cross": ["none", cross],
    ".h-chart-pt-ring": ["none", ring],
    "#own": [bar, "none"],
    "#full": [full, "none"],
  });
}

for (const theme of ["light", "dark"]) {
  test(`--h-chart-strength mixes each shape with the color of the frame, ${theme}`, async ({ page }) => {
    await openMarkup(page, pale("52%"));
    await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
    await expectPale(page, "52%", "var(--h-window)");
  });
}

test("--h-chart-strength takes a product", async ({ page }) => {
  await openMarkup(page, pale("calc(52% * 0.5)"));
  await expectPale(page, "26%", "var(--h-window)");
});

test("a wide chart has the code width, the center of the column, and the legend at the right", async ({ page }) => {
  await openMarkup(page, column(chart("h-wide")));
  const { column: text, figure, legend, strip } = await chartBoxes(page);
  expect(figure.width).toBe(960);
  expect(figure.x + figure.width / 2).toBeCloseTo(text.x + text.width / 2, 1);
  expect(legend.left - strip.right).toBe(24);
  expect(legend.top).toBe(strip.top);
});

test("a chart without h-wide stays in the column and has the legend above the strip", async ({ page }) => {
  await openMarkup(page, column(chart()));
  const { column: text, figure, legend, strip } = await chartBoxes(page);
  expect([figure.left, figure.right]).toEqual([text.left, text.right]);
  expect(strip.top - legend.bottom).toBe(10);
  expect(legend.left).toBe(strip.left);
});

test("the legend moves to the right of the strip at a figure width of 930 px", async ({ page }) => {
  await openMarkup(page, `<main style="width: 929px">${chart()}</main>`);
  const narrow = await chartBoxes(page);
  await page.locator("main").evaluate((main) => (main.style.width = "930px"));
  const wide = await chartBoxes(page);
  expect(narrow.legend.left).toBe(narrow.strip.left);
  expect(wide.legend.left - wide.strip.right).toBe(24);
  expect(wide.strip.width).toBe(672);
});

test("the class h-chart-beside keeps the legend at the right in a figure of 840 px", async ({ page }) => {
  await openMarkup(page, `<main style="width: 840px">${chart()}</main>`);
  const plain = await chartBoxes(page);
  expect(plain.legend.bottom).toBeLessThan(plain.strip.top);
  await page.locator(".h-chart").evaluate((figure) => figure.classList.add("h-chart-beside"));
  const { legend, strip } = await chartBoxes(page);
  expect(legend.left - strip.right).toBe(24);
  expect(legend.top).toBe(strip.top);
  expect([strip.width, legend.width]).toEqual([582, 200]);
});

test("the class h-chart-beside keeps the legend in the frame of a figure of 390 px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMarkup(page, `<style>body { margin: 0; }</style><main>${chart("h-chart-beside")}</main>`);
  const { figure, legend, strip } = await chartBoxes(page);
  expect(legend.left - strip.right).toBe(24);
  expect(legend.right).toBe(figure.right - 17);
  const scrolls = (selector) =>
    page.locator(selector).evaluate((element) => element.scrollWidth > element.clientWidth);
  expect(await scrolls(".h-chart-strip")).toBe(true);
  expect(await scrolls("html")).toBe(false);
});

test("the class h-chart-beside changes nothing in a wide figure", async ({ page }) => {
  await openMarkup(page, `<main style="width: 930px">${chart()}</main>`);
  const plain = await chartBoxes(page);
  await page.locator(".h-chart").evaluate((figure) => figure.classList.add("h-chart-beside"));
  expect(await chartBoxes(page)).toEqual(plain);
});

const REFERENCE = `
  <svg class="h-chart-plot">
    <line class="h-chart-ref-gap" x1="0" y1="20.5" x2="80" y2="20.5"></line>
    <line class="h-chart-ref" x1="0" y1="20.5" x2="80" y2="20.5"></line>
  </svg>`;
const REFERENCE_LINES = [".h-chart-ref", ".h-chart-ref-gap"];

for (const theme of ["light", "dark"]) {
  test(`a reference line has the text color, and a gap of the frame color around it, ${theme}`, async ({ page }) => {
    await openMarkup(page, REFERENCE);
    await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
    expect(await stylesOf(page, REFERENCE_LINES, ["stroke", "strokeWidth"])).toEqual({
      ".h-chart-ref": [await tokenColor(page, "--h-text"), "3px"],
      ".h-chart-ref-gap": [await tokenColor(page, "--h-window"), "5px"],
    });
  });
}

test("the gap of a reference line grows with the width of the line", async ({ page }) => {
  await openMarkup(page, `<div style="--h-chart-ref-width: 6px">${REFERENCE}</div>`);
  expect(await stylesOf(page, REFERENCE_LINES, ["strokeWidth"])).toEqual({ ".h-chart-ref": ["6px"], ".h-chart-ref-gap": ["8px"] });
});

test("--h-chart-text sets the text of the drawing and of the legend, and not of the caption", async ({ page }) => {
  await openMarkup(page, chart());
  const parts = ["text", ".h-chart-legend", "figcaption"];
  expect(await stylesOf(page, parts, ["fontSize", "lineHeight"])).toMatchObject({
    text: ["12px", expect.anything()],
    ".h-chart-legend": ["13px", "20px"],
    figcaption: ["17px", "25.5px"],
  });
  await page.locator(".h-chart").evaluate((figure) => figure.style.setProperty("--h-chart-text", "18px"));
  expect(await stylesOf(page, parts, ["fontSize", "lineHeight"])).toMatchObject({
    text: ["18px", expect.anything()],
    ".h-chart-legend": ["19px", "26px"],
    figcaption: ["17px", "25.5px"],
  });
});

test("the value axis stays under a header of the page", async ({ page }) => {
  const header = '<header style="position: fixed; inset: 0 0 auto; height: 100px; z-index: 1"></header>';
  await openMarkup(page, header + chart());
  const front = await page.evaluate(() => {
    const { x, y } = document.querySelector(".h-chart-axis").getBoundingClientRect();
    return document.elementFromPoint(x + 5, y + 5).localName;
  });
  expect(front).toBe("header");
});

test("a chart outside the prose has no side margin", async ({ page }) => {
  await openMarkup(page, `<main>${chart()}</main>`);
  const { column: outer, figure } = await chartBoxes(page);
  expect([figure.left, figure.right]).toEqual([outer.left, outer.right]);
});

test.describe("a chart on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the plot scrolls under the value axis, and the page does not scroll", async ({ page }) => {
    // set up: a plot with an opacity, which paints above an axis that has no z-index
    await openMarkup(page, column(chart("h-wide")));
    await page.addStyleTag({ content: ".h-chart-plot { opacity: 0.99; }" });
    const pageScroll = await page.evaluate(() => {
      const { scrollWidth, clientWidth } = document.documentElement;
      return scrollWidth - clientWidth;
    });
    expect(pageScroll).toBe(0);

    // act: scroll the strip
    await page.evaluate(() => (document.querySelector(".h-chart-strip").scrollLeft = 200));

    // check: the axis keeps its place
    const { strip, axis, plot } = await chartBoxes(page);
    expect(axis.left).toBe(strip.left);
    expect(plot.left).toBe(strip.left + 32 - 200);

    // check: the axis hides the plot, so the values can be read
    const { ".h-chart-axis": [fill] } = await stylesOf(page, [".h-chart-axis"], ["backgroundColor"]);
    const window = await tokenColor(page, "--h-window");
    const front = await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y).closest("svg").classList.value,
      [axis.left + 5, axis.top + 5],
    );
    expect(fill).toBe(window);
    expect(front).toBe("h-chart-axis");
  });
});

test("a chart in print has no fill, a border of the text color, and its series colors", async ({ page }) => {
  await openMarkup(page, chart());
  await page.emulateMedia({ media: "print" });
  const text = await tokenColor(page, "--h-text");
  const styles = await stylesOf(page, [".h-chart-frame", ".h-chart-axis"], ["backgroundColor", "borderTopColor"]);
  expect(styles[".h-chart-frame"]).toEqual([expect.stringMatching(NO_FILL), text]);
  expect(styles[".h-chart-axis"][0]).toMatch(NO_FILL);
  const marks = await stylesOf(page, ["rect", "path"], ["fill", "stroke"]);
  const first = await seriesColor(page, 1);
  const second = await seriesColor(page, 2);
  expect(marks).toEqual({ rect: [first, "none"], path: ["none", second] });
});

test.describe("a chart in forced colors", () => {
  test.use({ contextOptions: FORCED });

  test("a mark keeps its series color, and the text and the base line have the system color", async ({ page }) => {
    await openMarkup(page, chart());
    const system = await systemColor(page, "CanvasText");
    const marks = await stylesOf(page, ["rect", "path"], ["fill", "stroke"]);
    const first = await seriesColor(page, 1);
    const second = await seriesColor(page, 2);
    expect(marks).toEqual({ rect: [first, "none"], path: ["none", second] });
    const styles = await stylesOf(page, ["text", ".h-chart-base"], ["fill", "stroke"]);
    expect(styles.text[0]).toBe(system);
    expect(styles[".h-chart-base"][1]).toBe(system);
  });

  test("a reference line has the system text color, and its gap the color of the system page", async ({ page }) => {
    await openMarkup(page, REFERENCE);
    expect(await stylesOf(page, REFERENCE_LINES, ["stroke"])).toEqual({
      ".h-chart-ref": [await systemColor(page, "CanvasText")],
      ".h-chart-ref-gap": [await systemColor(page, "Canvas")],
    });
  });
});

test.describe("the markers of a chart in forced colors", () => {
  test.use({ contextOptions: FORCED });

  test("the edge has the color of the system page, and a hollow marker keeps its series color", async ({ page }) => {
    await openMarkup(
      page,
      `<svg class="h-chart-plot">
        <circle class="h-chart-mark h-chart-pt h-cs-1"></circle>
        <path class="h-chart-mark h-chart-pt h-chart-pt-cross h-cs-5"></path>
        <circle class="h-chart-mark h-chart-pt h-chart-pt-ring h-cs-6"></circle>
      </svg>`,
    );
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    const canvas = await systemColor(page, "Canvas");
    const fifth = await seriesColor(page, 5);
    const sixth = await seriesColor(page, 6);
    const strokes = await stylesOf(page, [".h-cs-1", ".h-chart-pt-cross", ".h-chart-pt-ring"], ["stroke"]);
    expect(strokes).toEqual({ ".h-cs-1": [canvas], ".h-chart-pt-cross": [fifth], ".h-chart-pt-ring": [sixth] });
  });

  test("a pale mark is mixed with the color of the system page", async ({ page }) => {
    await openMarkup(page, pale("52%"));
    // The palette of the system is light, so the dark theme has another frame color.
    await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    await expectPale(page, "52%", "Canvas");
  });
});

/** The color of the text and of the diamond of each chip. */
const chipColors = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".h-tag-chip")].map((chip) => [
      getComputedStyle(chip).color,
      getComputedStyle(chip, "::after").backgroundColor,
    ]),
  );

test("each tag class sets the color of the text and of the diamond", async ({ page }) => {
  const names = ["rose", "gold", "jade", "sky", "lilac", "ember"];
  await openMarkup(page, names.map((name) => `<span class="h-tag-chip h-tag-${name}">css</span>`).join(""));
  const expected = [];
  for (const name of names) expected.push(await tokenColor(page, `--h-tag-${name}`));
  expect(await chipColors(page)).toEqual(expected.map((color) => [color, color]));
});

test("a chip has the text color, or the color that its markup sets", async ({ page }) => {
  await openMarkup(
    page,
    '<span class="h-tag-chip">css</span><span class="h-tag-chip h-tag-rose" style="--h-tag: rgb(1, 2, 3)">css</span>',
  );
  const text = await tokenColor(page, "--h-text");
  const own = "rgb(1, 2, 3)";
  expect(await chipColors(page)).toEqual([[text, text], [own, own]]);
});

test("a chip on a button looks as a chip on a span", async ({ page }) => {
  await openMarkup(page, '<span class="h-tag-chip">css</span> <button class="h-tag-chip" type="button">css</button>');
  const [span, button] = await page.evaluate(() =>
    [...document.querySelectorAll(".h-tag-chip")].map((chip) => {
      const { width, height } = chip.getBoundingClientRect();
      const { font, letterSpacing, textTransform, color, borderTopWidth, backgroundColor } = getComputedStyle(chip);
      const fill = getComputedStyle(chip, "::before").backgroundColor;
      return { width, height, font, letterSpacing, textTransform, color, borderTopWidth, backgroundColor, fill };
    }),
  );
  expect(span.borderTopWidth).toBe("0px");
  expect(span.backgroundColor).toMatch(NO_FILL);
  expect(span.fill).not.toMatch(NO_FILL);
  expect(button).toEqual(span);
});

/** The look of each chip: the color of its text, its fill, and its diamond, the turn of the diamond, and the pointer. */
const chipLooks = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".h-tag-chip")].map((chip) => {
      const { color, cursor } = getComputedStyle(chip);
      const { rotate, scale, backgroundColor } = getComputedStyle(chip, "::after");
      return { color, cursor, fill: getComputedStyle(chip, "::before").backgroundColor, diamond: backgroundColor, rotate, scale };
    }),
  );

const CHIPS = `
  <span class="h-tag-chip h-tag-sky">css</span>
  <button class="h-tag-chip h-tag-sky" type="button" aria-pressed="false">css</button>
  <button class="h-tag-chip h-tag-sky" type="button" aria-pressed="true">css</button>
  <button class="h-tag-chip" type="button" aria-pressed="true">css</button>`;

test.describe("the states of a chip", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("a chip on a button reacts to the pointer, and a chip on a span does not", async ({ page }) => {
    await openMarkup(page, CHIPS);
    const [span, button] = await chipLooks(page);
    expect(button).toEqual({ ...span, cursor: "pointer" });
    expect(span.cursor).not.toBe("pointer");
    await page.locator("span.h-tag-chip").hover();
    expect((await chipLooks(page))[0]).toEqual(span);
    await page.locator("button").first().hover();
    const hovered = (await chipLooks(page))[1];
    expect(hovered).toMatchObject({ rotate: "90deg", scale: "1.5" });
    expect(hovered.fill).toBe(await systemColor(page, "color-mix(in srgb, var(--h-tag-sky) 26%, transparent)"));
  });

  test("a pressed button has a solid fill, also under the pointer and in print", async ({ page }) => {
    await openMarkup(page, CHIPS);
    const [ground, sky, text] = [await tokenColor(page, "--h-background"), await tokenColor(page, "--h-tag-sky"), await tokenColor(page, "--h-text")];
    const pressed = async (i) => {
      const { color, fill, diamond } = (await chipLooks(page))[i];
      return [color, fill, diamond];
    };
    expect(await pressed(2)).toEqual([ground, sky, ground]);
    expect(await pressed(3)).toEqual([ground, text, ground]);
    await page.locator("button").nth(1).hover();
    expect(await pressed(2)).toEqual([ground, sky, ground]);
    // Print drops a fill by default, and the pale text would then stand on white paper.
    const adjust = await page.locator("button").nth(1).evaluate((chip) => getComputedStyle(chip, "::before").printColorAdjust);
    expect(adjust).toBe("exact");
  });
});

test.describe("the states of a chip in forced colors", () => {
  test.use({ contextOptions: { forcedColors: "active", reducedMotion: "reduce" } });

  test("a pressed button has the colors of a selection", async ({ page }) => {
    await openMarkup(page, CHIPS);
    const highlight = await systemColor(page, "Highlight");
    const onHighlight = await systemColor(page, "HighlightText");
    const looks = await chipLooks(page);
    expect(looks[1].fill).toMatch(NO_FILL);
    expect(looks[2]).toMatchObject({ color: onHighlight, fill: highlight, diamond: onHighlight });
  });
});

test("the fill of a chip shows on a card", async ({ page }) => {
  await openMarkup(page, '<div style="background: white"><span class="h-tag-chip" style="--h-tag: black">css</span></div>');
  // A point above the diamond: 13 % black on white.
  expect(await pixelsOf(page, ".h-tag-chip", [[12, 3]])).toEqual([[222, 222, 222]]);
});

test("the diamond of a chip keeps its width when the name wraps", async ({ page }) => {
  await openMarkup(page, '<div style="width: 120px"><span class="h-tag-chip">distributed systems design</span></div>');
  const width = await page.locator(".h-tag-chip").evaluate((chip) => getComputedStyle(chip, "::after").width);
  expect(width).toBe("4px");
});

test("the diamond of a chip prints by default", async ({ page }) => {
  await openMarkup(page, '<span class="h-tag-chip">css</span>');
  await page.emulateMedia({ media: "print" });
  const adjust = await page.locator(".h-tag-chip").evaluate((chip) => getComputedStyle(chip, "::after").printColorAdjust);
  expect(adjust).toBe("exact");
});

test.describe("a chip in forced colors", () => {
  test.use({ contextOptions: FORCED });

  test("the diamond has the system text color", async ({ page }) => {
    await openMarkup(page, '<span class="h-tag-chip h-tag-rose">css</span>');
    const system = await systemColor(page, "CanvasText");
    expect((await chipColors(page))[0][1]).toBe(system);
  });
});

const caption = (text) => `<figcaption>${text}</figcaption>`;
const LONG = "A caption with many words, which needs more than one line in a column of this width. ".repeat(2);

// Guards: a short caption at the left, centered lines in a long one, and a caption of
// a chart that differs from the caption of an image.
for (const kind of ["h-figure", "h-chart"]) {
  test(`a caption of one line in ${kind} is centered, and a longer one aligns at the left`, async ({ page }) => {
    const figure = (text) => `<figure class="${kind}"><div>.</div>${caption(text)}</figure>`;
    await openMarkup(page, `<div class="h-prose" style="width: 672px">${figure("Short")}${figure(LONG)}</div>`);
    const [short, long] = await page.locator("figure").evaluateAll((figures) =>
      figures.map((element) => {
        const box = element.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(element.querySelector("figcaption"));
        const lines = [...text.getClientRects()];
        return {
          left: lines[0].left - box.left,
          right: box.right - lines[0].right,
          lefts: lines.map((line) => Math.round(line.left - box.left)),
          style: getComputedStyle(element.querySelector("figcaption")).fontStyle,
        };
      }),
    );
    expect(short.left).toBeGreaterThan(200);
    expect(short.left).toBeCloseTo(short.right, 0);
    expect(long.lefts.length).toBeGreaterThan(1);
    expect(long.lefts.every((left) => left === long.lefts[0])).toBe(true);
    expect(long.lefts[0]).toBeLessThan(10);
    expect([short.style, long.style]).toEqual(["italic", "italic"]);
  });

  test(`a title in the caption of ${kind} is upright`, async ({ page }) => {
    await openMarkup(page, `<figure class="${kind}">${caption("<em>a</em> <i>b</i> <cite>c</cite>")}</figure>`);
    const styles = await page.locator("figcaption > *").evaluateAll((titles) => titles.map((title) => getComputedStyle(title).fontStyle));
    expect(styles).toEqual(["normal", "normal", "normal"]);
  });
}

// Guards: an image that grows to the column, one that leaves it, and a wrong shape.
test("an image stands in the center, keeps its size, and shrinks to the figure", async ({ page }) => {
  const image = (width, height) => `<img width="${width}" height="${height}" alt="" src="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='${height}'/>">`;
  const figure = (content) => `<figure class="h-figure">${content}</figure>`;
  await openMarkup(page, `<div style="width: 600px">${figure(image(200, 100))}${figure(image(1200, 300))}${figure(`<a href="#">${image(1200, 300)}</a>`)}</div>`);
  const boxes = await page.locator("img").evaluateAll((images) =>
    images.map((element) => {
      const { left, width, height } = element.getBoundingClientRect();
      return { left: left - element.closest("figure").getBoundingClientRect().left, width, height };
    }),
  );
  expect(boxes).toEqual([
    { left: 200, width: 200, height: 100 },
    { left: 0, width: 600, height: 150 },
    { left: 0, width: 600, height: 150 },
  ]);
});

// Guards: a caption across the whole code width.
test("the caption of a wide figure keeps the width of the text column", async ({ page }) => {
  await openMarkup(page, `<div class="h-prose" style="width: 672px; margin: 0 auto"><figure class="h-figure h-wide">${caption(LONG.repeat(3))}</figure></div>`);
  const widths = await page.evaluate(() => ["figure", "figcaption"].map((name) => document.querySelector(name).getBoundingClientRect().width));
  expect(widths).toEqual([960, 672]);
});
