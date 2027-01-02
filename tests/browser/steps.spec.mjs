// The numbered steps and the script that moves the fill. The screenshots of
// specimen.spec.mjs check the look.
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { open, openMarkup } from "./pages.mjs";

const PHONE = { width: 390, height: 844 };
const TEXTS = [
  ["Build without the call", "Replace it with a cast, and change nothing else."],
  ["Run both builds ten times", "Keep the lowest time of each one. ".repeat(6)],
  ["Compare the two", "Look at the front end first."],
];
/** A list of steps. `marks` holds the attributes of each step. */
const steps = (marks = [], { kind = "", attributes = "" } = {}) =>
  `<ol class="h-steps${kind}"${attributes}>${TEXTS.map(([name, text], i) => `<li ${marks[i] ?? ""}><h3>${name}</h3><p>${text}</p></li>`).join("")}</ol>`;
const CURRENT = 'aria-current="step"';
const ACROSS = { kind: " h-steps-across" };

const boxesOf = async (locator) => Promise.all((await locator.all()).map((element) => element.boundingBox()));
/** Styles of an element, or of its pseudo-element. */
const stylesOf = (locator, names, pseudo) =>
  locator.evaluate((element, [keys, which]) => keys.map((key) => getComputedStyle(element, which)[key]), [names, pseudo]);

/**
 * The box of a pseudo-element with an absolute position in each item of a list. The
 * browser has no API for it.
 */
const pseudoBoxes = (page, pseudo) =>
  page.locator("li").evaluateAll(
    (items, which) =>
      items.map((item) => {
        const style = getComputedStyle(item, which);
        if (style.content === "none") return null;
        const { left, top } = item.getBoundingClientRect();
        const [x, y] = [left + parseFloat(style.left), top + parseFloat(style.top)];
        const sizeOf = (side, borders) => parseFloat(style[side]) + (style.boxSizing === "border-box" ? 0 : borders.reduce((sum, name) => sum + parseFloat(style[name]), 0));
        return { x, y, right: x + sizeOf("width", ["borderLeftWidth", "borderRightWidth"]), bottom: y + sizeOf("height", ["borderTopWidth", "borderBottomWidth"]) };
      }),
    pseudo,
  );

test.describe("steps", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  // Guards: two markers in one line, and a number that ignores the list.
  test("the numbers come from the list, and the prose adds no marker", async ({ page }) => {
    /** The picture of the number square of a step. */
    const numberOf = async (i) => {
      const { x, y } = await page.locator("li").nth(i).boundingBox();
      return page.screenshot({ clip: { x: x + 16, y: y + 11, width: 28, height: 28 } });
    };
    await openMarkup(page, `<div class="h-prose">${steps()}</div>`);
    const [one, two] = [await numberOf(0), await numberOf(1)];
    expect(one.equals(two)).toBe(false);
    await openMarkup(page, `<div class="h-prose">${steps([], { attributes: ' start="2"' })}</div>`);
    expect((await numberOf(0)).equals(two)).toBe(true);
    expect(await stylesOf(page.locator("li").first(), ["listStyleType"])).toEqual(["none"]);
  });

  // Guards: a gap in the line for a step with a long text, and a line below the last step.
  test("the line joins each number with the next one and ends at the last one", async ({ page }) => {
    for (const options of [{}, ACROSS]) {
      await openMarkup(page, `<div class="h-prose">${steps([], options)}</div>`);
      const [squares, lines] = [await pseudoBoxes(page, "::before"), await pseudoBoxes(page, "::after")];
      const [start, end] = options === ACROSS ? ["right", "x"] : ["bottom", "y"];
      const first = options === ACROSS ? "x" : "y";
      for (const i of [0, 1]) {
        expect(Math.abs(lines[i][first] - squares[i][start])).toBeLessThan(1);
        expect(Math.abs(lines[i][start] - squares[i + 1][end])).toBeLessThan(1);
      }
      expect(lines[2]).toBeNull();
    }
  });

  // Guards: a fill with a padding of its own.
  test("no step moves when another one becomes the current one", async ({ page }) => {
    for (const options of [{}, ACROSS]) {
      const placesOf = async (marks) => {
        await openMarkup(page, steps(marks, options));
        return [await boxesOf(page.locator("li, h3, p")), await pseudoBoxes(page, "::before")];
      };
      const plain = await placesOf([]);
      expect(await placesOf([CURRENT])).toEqual(plain);
      expect(await placesOf(["", CURRENT])).toEqual(plain);
    }
  });

  // Guards: a rule for the attribute without its value, and gray numbers in a plain list.
  test("only the current step has a fill, and only the numbers before it are gray", async ({ page }) => {
    const lookOf = async (marks) => {
      await openMarkup(page, steps(marks));
      const items = await page.locator("li").all();
      return Promise.all(items.map(async (item) => [...(await stylesOf(item, ["backgroundColor"])), ...(await stylesOf(item, ["color"], "::before"))]));
    };
    const plain = await lookOf([]);
    expect(new Set(plain.map(String)).size).toBe(1);
    expect(plain[0][0]).toBe("rgba(0, 0, 0, 0)");
    expect(await lookOf(["", 'aria-current="false"'])).toEqual(plain);
    const [before, current, after] = await lookOf(["", CURRENT]);
    expect(before[1]).not.toBe(plain[0][1]);
    expect(current[0]).not.toBe(plain[0][0]);
    expect(after).toEqual(plain[2]);
  });

  // Guards: pale text on the strong fill of the dark theme, in one of the two ways to select it.
  test("the current step has the colors of a flat callout in each theme", async ({ page }) => {
    for (const [colorScheme, theme] of [["light", ""], ["dark", ""], ["light", "dark"], ["dark", "light"]]) {
      await page.emulateMedia({ colorScheme });
      await openMarkup(page, `<div class="h-prose">${steps([CURRENT])}<div class="h-callout h-callout-flat"><span class="h-callout-label">Note</span><p>Text</p></div></div>`);
      if (theme) await page.evaluate((name) => (document.documentElement.dataset.theme = name), theme);
      const colors = (selector) => stylesOf(page.locator(selector).first(), ["color"]);
      const fill = (selector) => stylesOf(page.locator(selector).first(), ["backgroundColor"]);
      expect(await fill("li")).toEqual(await fill(".h-callout"));
      for (const part of ["li h3", "li p"]) expect(await colors(part)).toEqual(await colors(".h-callout p"));
    }
  });

  // Guards: three narrow columns on a phone.
  test("on a phone, the steps across stand below each other", async ({ page }) => {
    await openMarkup(page, steps([CURRENT], ACROSS));
    expect(new Set((await boxesOf(page.locator("li"))).map(({ y }) => y)).size).toBe(1);
    await page.setViewportSize(PHONE);
    const across = await boxesOf(page.locator("li, h3, p"));
    await openMarkup(page, steps([CURRENT]));
    expect(across).toEqual(await boxesOf(page.locator("li, h3, p")));
  });

  // Guards: a mark that print drops with the backgrounds.
  test("print keeps the fill of the current step", async ({ page }) => {
    await openMarkup(page, steps([CURRENT]));
    await page.emulateMedia({ media: "print" });
    expect(await stylesOf(page.locator("li").first(), ["printColorAdjust"])).toEqual(["exact"]);
    expect(await stylesOf(page.locator("li").first(), ["backgroundColor"])).not.toEqual(["rgba(0, 0, 0, 0)"]);
  });
});

test.describe("forced colors, steps", () => {
  test.use({ contextOptions: { forcedColors: "active", reducedMotion: "reduce" } });

  // Guards: a mark that is only a dropped fill, and a line that vanishes.
  test("the number of the current step has another fill, and the line shows", async ({ page }) => {
    await openMarkup(page, steps([CURRENT]));
    const fillOf = (i) => stylesOf(page.locator("li").nth(i), ["backgroundColor"], "::before");
    expect(await fillOf(0)).not.toEqual(await fillOf(1));
    expect(await stylesOf(page.locator("li").nth(1), ["borderLeftWidth"], "::after")).toEqual(["1px"]);
  });
});

const SCRIPT = fileURLToPath(new URL("../../dist/steps.js", import.meta.url));

/** Opens `html` with the script. Returns the script errors. */
async function openWithScript(page, html) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await openMarkup(page, html);
  await page.addScriptTag({ path: SCRIPT });
  return errors;
}

/** Moves the mark of the first list to the step at `index`, and to no step for -1. */
const mark = (page, index) =>
  page.evaluate((i) => {
    for (const [j, step] of [...document.querySelector("ol").children].entries()) {
      if (i === j) step.setAttribute("aria-current", "step");
      else step.removeAttribute("aria-current");
    }
  }, index);

/** The box of the pane now, in the list, or null with no pane. */
const paneOf = (page) =>
  page.evaluate(() => {
    const { content, translate, width, height } = getComputedStyle(document.querySelector("ol"), "::before");
    if (content === "none") return null;
    const [x, y = 0] = translate === "none" ? [0] : translate.split(" ").map(parseFloat);
    return { x, y, width: parseFloat(width), height: parseFloat(height) };
  });

/** The distance between the pane and a step: the largest one of the four sides. */
const gapTo = async (page, index) => {
  const pane = await paneOf(page);
  if (!pane) return Infinity;
  const step = await page.evaluate((i) => {
    const list = document.querySelector("ol");
    const [outer, inner] = [list.getBoundingClientRect(), list.children[i].getBoundingClientRect()];
    return { x: inner.x - outer.x, y: inner.y - outer.y, width: inner.width, height: inner.height };
  }, index);
  return Math.max(...Object.keys(step).map((key) => Math.abs(step[key] - pane[key])));
};

/** The place of the pane in the next frames after `act`, as a list of boxes. */
const trackPane = async (page, act) => {
  await act();
  const boxes = [];
  for (let i = 0; i < 6; i += 1) {
    boxes.push(await paneOf(page));
    await page.evaluate(() => new Promise((done) => setTimeout(done, 30)));
  }
  return boxes;
};
const isMoving = (boxes) => new Set(boxes.map((box) => JSON.stringify(box))).size > 1;

test.describe("steps.js", () => {
  // Guards: a pane that jumps, one that flies in when the page opens, and one with the
  // size of the old step.
  test("the pane moves to the new step and then covers it", async ({ page }) => {
    for (const options of [{}, ACROSS]) {
      const errors = await openWithScript(page, steps([CURRENT], options));
      expect(isMoving(await trackPane(page, async () => {}))).toBe(false);
      expect(await gapTo(page, 0)).toBeLessThan(1);
      // Only the pane has the fill.
      expect(await stylesOf(page.locator("li").first(), ["backgroundColor"])).toEqual(["rgba(0, 0, 0, 0)"]);

      const boxes = await trackPane(page, () => mark(page, 1));
      const side = options === ACROSS ? "x" : "y";
      expect(isMoving(boxes)).toBe(true);
      await expect.poll(() => gapTo(page, 1)).toBeLessThan(1);
      const end = (await paneOf(page))[side];
      expect(boxes.some((box) => box[side] > 0 && box[side] < end)).toBe(true);
      expect(errors).toEqual([]);
    }
  });

  // Guards: a motion for a reader who asked for none.
  test("with reduced motion, the pane is at the new step at once", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openWithScript(page, steps([CURRENT]));
    await mark(page, 2);
    expect(await gapTo(page, 2)).toBeLessThan(1);
  });

  // Guards: a pane that stays at an old place.
  test("the pane covers its step after a change of the window and of a text", async ({ page }) => {
    await openWithScript(page, steps(["", "", CURRENT], ACROSS));
    await page.setViewportSize(PHONE);
    await expect.poll(() => gapTo(page, 2)).toBeLessThan(1);
    await page.locator("p").first().evaluate((text) => (text.textContent = "A much longer text. ".repeat(20)));
    await expect.poll(() => gapTo(page, 2)).toBeLessThan(1);
    expect(isMoving(await trackPane(page, () => page.setViewportSize({ width: 420, height: 844 })))).toBe(false);
  });

  // Guards: a fill on no step, and a pane that flies in from its old place.
  test("with no mark there is no pane, and the next mark starts with no motion", async ({ page }) => {
    await openWithScript(page, steps([CURRENT]));
    await mark(page, -1);
    expect(await paneOf(page)).toBeNull();
    const boxes = await trackPane(page, () => mark(page, 2));
    expect(isMoving(boxes)).toBe(false);
    expect(await gapTo(page, 2)).toBeLessThan(1);
  });

  // Guards: a script that reads the page only once, and a pane with no size on a hidden slide.
  test("a list that enters later and a hidden list get their pane", async ({ page }) => {
    await openWithScript(page, "<main></main>");
    await page.locator("main").evaluate((main, html) => (main.innerHTML = `<section hidden>${html}</section>`), steps(["", CURRENT]));
    expect(await paneOf(page)).toBeNull();
    await page.locator("section").evaluate((section) => (section.hidden = false));
    await expect.poll(() => gapTo(page, 1)).toBeLessThan(1);
  });

  // Guards: a place from the screen, which a deck with a scale changes.
  test("the pane covers its step in a box with a scale", async ({ page }) => {
    await openWithScript(page, `<div style="scale: 0.5; transform-origin: 0 0">${steps(["", CURRENT])}</div>`);
    const { pane, step } = await page.evaluate(() => {
      const list = document.querySelector("ol");
      const { translate, height } = getComputedStyle(list, "::before");
      return { pane: [parseFloat(translate.split(" ")[1]), parseFloat(height)], step: [list.children[1].offsetTop, list.children[1].offsetHeight] };
    });
    for (const i of [0, 1]) expect(Math.abs(pane[i] - step[i])).toBeLessThan(1);
  });

  // Guards: an endless loop or an error on wrong markup, and a second step whose text
  // stands on no fill.
  test("with two marked steps, the pane covers the first one, and the second keeps its fill", async ({ page }) => {
    const errors = await openWithScript(page, steps(["", CURRENT, CURRENT]));
    expect(await gapTo(page, 1)).toBeLessThan(1);
    expect(await stylesOf(page.locator("li").last(), ["backgroundColor"])).not.toEqual(["rgba(0, 0, 0, 0)"]);
    expect(errors).toEqual([]);
  });

  // Guards: a pane at the place of the screen on paper, and a pane over the line in forced colors.
  test("print and forced colors use the step and not the pane", async ({ page }) => {
    await openWithScript(page, steps([CURRENT]));
    for (const media of [{ media: "print" }, { media: "screen", forcedColors: "active" }]) {
      await page.emulateMedia(media);
      expect(await paneOf(page)).toBeNull();
    }
    await page.emulateMedia({ media: "print", forcedColors: "none" });
    expect(await stylesOf(page.locator("li").first(), ["backgroundColor"])).not.toEqual(["rgba(0, 0, 0, 0)"]);
  });

  // Guards: a button of the specimen that does nothing, and a display of the markup with
  // the attributes of the script.
  test("the buttons of the specimen move the mark, and its markup is the one to copy", async ({ page }) => {
    await open(page);
    const plate = page.locator("#steps .plate").first();
    const currentStep = plate.locator('[data-example] [aria-current="step"] h3');
    await expect(currentStep).toHaveText("Run both builds ten times");
    await plate.getByRole("button", { name: "Next" }).click();
    await expect(currentStep).toHaveText("Compare the two");
    await expect(plate.getByRole("button", { name: "Next" })).toBeDisabled();
    await plate.getByRole("button", { name: "Back" }).click();
    await expect(currentStep).toHaveText("Run both builds ten times");
    await expect(plate.locator("ol")).toHaveAttribute("data-steps-pane");
    for (const text of await page.locator("#steps pre").allTextContents()) expect(text).not.toMatch(/data-steps-pane|--h-steps/);
  });
});

const TASKS = `<li class="h-task-done">Write the benchmark <span class="h-task-text">28 Dec</span></li><li ${CURRENT}>Read the traces</li><li>Draw the chart</li>`;
const tasks = (items = TASKS, name = "ol") => `<div class="h-prose" style="width: 300px"><${name} class="h-tasks">${items}</${name}></div>`;
/** The fill and the part of the square that it covers, for each line. */
const squaresOf = async (page) =>
  Promise.all((await page.locator(".h-tasks > li").all()).map(async (item) => String(await stylesOf(item, ["backgroundColor", "backgroundClip"], "::before"))));

for (const forcedColors of ["none", "active"]) {
  test.describe(`state of work, forced colors ${forcedColors}`, () => {
    test.use({ contextOptions: { forcedColors } });

    // Guards: a state that a dropped background shows.
    test("the squares of the three states differ, and print keeps them", async ({ page }) => {
      await openMarkup(page, tasks());
      expect(new Set(await squaresOf(page)).size).toBe(3);
      expect(await stylesOf(page.locator("li").first(), ["printColorAdjust"], "::before")).toEqual(["exact"]);
      await openMarkup(page, '<span class="h-progress"><i class="h-task-done"></i><i></i></span>');
      const fillOf = (i) => stylesOf(page.locator("i").nth(i), ["backgroundColor"]);
      expect(await fillOf(0)).not.toEqual(await fillOf(1));
    });
  });
}

test.describe("state of work", () => {
  const long = "Run the benchmark on both compilers and on each of the old laptops";

  // Guards: a gap in the line beside a long name, and a line below the last square.
  test("the line joins the squares and ends at the last one", async ({ page }) => {
    await openMarkup(page, tasks(`<li class="h-task-done">${long} <span class="h-task-text">28 Dec</span></li><li>${long}</li><li>Draw the chart</li>`));
    const [squares, lines] = [await pseudoBoxes(page, "::before"), await pseudoBoxes(page, "::after")];
    for (const i of [0, 1]) {
      expect(Math.abs(lines[i].y - squares[i].bottom)).toBeLessThan(1);
      expect(Math.abs(lines[i].bottom - squares[i + 1].y)).toBeLessThan(1);
    }
    expect(lines[2]).toBeNull();
  });

  // Guards: a date that breaks, and a name that runs under the date.
  test("the text at the right stays on one line, and a long name wraps beside it", async ({ page }) => {
    await openMarkup(page, tasks(`<li><span>${long}</span> <span class="h-task-text">28 December</span></li>`));
    const [list, name, date] = await Promise.all([".h-tasks", "li > span:first-child", ".h-task-text"].map((selector) => page.locator(selector).boundingBox()));
    expect(date.x + date.width).toBeCloseTo(list.x + list.width, 0);
    expect(date.height).toBeLessThan(25);
    expect(name.height).toBeGreaterThan(50);
    expect(name.x + name.width).toBeLessThan(date.x);
  });

  // Guards: a row that is higher than the others.
  test("a line with a text at the right has the height of the others", async ({ page }) => {
    await openMarkup(page, tasks("<li>One</li><li>Two <span class='h-task-text'>28 Dec</span></li><li>Three</li><li>Four</li>"));
    const [first, second, third] = await boxesOf(page.locator("li"));
    expect(second.height).toBeCloseTo(first.height, 1);
    expect(third.height).toBeCloseTo(first.height, 1);
  });

  // Guards: the diamond or the number of the prose beside the square.
  test("a bullet list and a numbered list look the same", async ({ page }) => {
    const lookOf = async (name) => {
      await openMarkup(page, tasks(TASKS, name));
      const item = page.locator("li").first();
      return [await pseudoBoxes(page, "::before"), await stylesOf(item, ["listStyleType", "paddingLeft", "color"]), await stylesOf(item, ["transform", "backgroundColor"], "::before")];
    };
    const bullets = await lookOf("ul");
    expect(bullets).toEqual(await lookOf("ol"));
    expect(bullets[1][0]).toBe("none");
  });

  // Guards: squares above or below the count beside them.
  test("the squares in one line stand on the line of their text", async ({ page }) => {
    for (const size of [13, 24]) {
      await openMarkup(page, `<p style="font: ${size}px var(--h-font-label)"><span class="h-progress"><i class="h-task-done"></i><i></i></span><span id="count">1 of 2</span></p>`);
      const [square, count] = [await page.locator("i").first().boundingBox(), await page.locator("#count").boundingBox()];
      expect(square.width).toBe(9);
      expect(Math.abs(square.y + square.height / 2 - (count.y + count.height / 2))).toBeLessThan(size / 8);
    }
  });
});
