// The page frame: the wash, the header bar, and the contents rail.
import { expect, test } from "@playwright/test";
import { framePage, open, openMarkup } from "./pages.mjs";

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
// The rail shows from a window width of 1412 px.
const NARROWEST_RAIL = { width: 1412, height: 900 };
const WIDEST_LIST = { width: 1411, height: 900 };

test.use({ colorScheme: "light", viewport: DESKTOP });

// Each page has a screenshot on both sides of its breakpoint, and one at the
// width of a phone and of a desktop.
const FRAMES = {
  header: { height: 120, widths: [390, 640, 641, 1440] },
  contents: { height: 900, widths: [390, 1411, 1412, 1440] },
  note: { height: 700, widths: [390, 1411, 1412, 1440] },
  scene: { height: 900, widths: [390, 699, 700, 1440] },
};

for (const [name, { height, widths }] of Object.entries(FRAMES)) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`${name} ${colorScheme}`, () => {
      test.use({ colorScheme });

      for (const width of widths) {
        test(`the page equals its screenshot at ${width} px`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          await open(page, framePage(name));
          await expect(page).toHaveScreenshot(`frame-${name}-${colorScheme}-${width}.png`);
        });
      }
    });
  }
}

/** Opens a page with the class `h-page` on its body. */
async function openPage(page, html) {
  await openMarkup(page, html);
  await page.evaluate(() => document.body.classList.add("h-page"));
}

test("the wash also shows when the root element has a background", async ({ page }) => {
  await openPage(page, '<div style="height: 2000px"></div>');
  const washed = await page.screenshot();
  await page.addStyleTag({ content: "html { background: rgb(1, 2, 3); }" });
  const washedOnRoot = await page.screenshot();
  await page.addStyleTag({ content: ".h-page::before { visibility: hidden; }" });
  const bare = await page.screenshot();
  expect(washedOnRoot.equals(washed)).toBe(true);
  expect(bare.equals(washed)).toBe(false);
});

test("the theme toggle stays at the right end of the header", async ({ page }) => {
  await page.setViewportSize(PHONE);
  const toggle = '<button class="h-theme-toggle" type="button"><span class="h-theme-square"></span></button>';
  const title = `<span class="h-header-title">${"A long title ".repeat(10)}</span>`;
  const plainHeader = `<header class="h-header">${toggle}</header>`;
  const titledHeader = `<header class="h-header">${title}${toggle}</header>`;
  await openPage(page, plainHeader + titledHeader);
  const headers = await page.locator(".h-header").evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      const square = element.querySelector(".h-theme-square").getBoundingClientRect();
      return { height: box.height, space: box.right - square.right, width: square.width };
    }),
  );
  expect(headers).toEqual([
    { height: 56, space: 20, width: 20 },
    { height: 56, space: 20, width: 20 },
  ]);
});

test.describe("a pinned toggle", () => {
  const TITLE = `<span class="h-header-title">${"A long title ".repeat(20)}</span>`;
  const TOGGLE = '<button class="h-theme-toggle" type="button"><span class="h-theme-square"></span></button>';
  const header = (classes) => `<header class="h-header ${classes}">${TITLE}${TOGGLE}</header><div style="height: 3000px"></div>`;
  const boxesOf = (page) =>
    page.evaluate(() =>
      [".h-header", ".h-header-title", ".h-theme-toggle"].map((part) => document.querySelector(part).getBoundingClientRect().toJSON()),
    );

  // Guards: a toggle that jumps on the first scroll, and a title that runs under the toggle.
  for (const width of [390, 640, 641, 1440]) {
    test(`it has the place of a toggle that is not pinned, ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openPage(page, header(""));
      const plain = await boxesOf(page);
      await openPage(page, header("h-header-pinned"));
      expect(await boxesOf(page)).toEqual(plain);
      // A larger square stays in the middle of the bar too.
      await openPage(page, `<div style="--h-theme-square-size: 30px">${header("")}</div>`);
      const large = await boxesOf(page);
      await openPage(page, `<div style="--h-theme-square-size: 30px">${header("h-header-pinned")}</div>`);
      expect(await boxesOf(page)).toEqual(large);
    });
  }

  test("it stays in the window after a scroll, and a toggle without the class scrolls away", async ({ page }) => {
    for (const [classes, top] of [["h-header-pinned", 18], ["", 18 - 1000]]) {
      await openPage(page, header(classes));
      await page.evaluate(() => scrollTo(0, 1000));
      const [bar, , toggle] = await boxesOf(page);
      expect(bar.top, classes).toBe(-1000);
      expect(toggle.top, classes).toBe(top);
    }
  });

  test("it does not print", async ({ page }) => {
    await openPage(page, header("h-header-pinned"));
    await page.emulateMedia({ media: "print" });
    await expect(page.locator(".h-theme-toggle")).toBeHidden();
  });
});

const rail = (page) => page.locator("nav.h-contents");

test("the rail stands left of a wide pane and below the header", async ({ page }) => {
  await open(page, framePage("contents"));
  const boxOf = (selector) => page.locator(selector).first().boundingBox();
  const contents = await boxOf("nav.h-contents");
  const header = await boxOf(".h-header");
  const pane = await boxOf("pre.h-wide");
  expect(contents.x).toBeGreaterThanOrEqual(0);
  expect(contents.x + contents.width).toBeLessThan(pane.x);
  expect(contents.y).toBeGreaterThan(header.y + header.height);
});

/** A contents list with a current entry and one more entry. */
const contentsList = (names) => `
  <nav class="${names}" aria-label="Contents">
    <p class="h-contents-label" aria-hidden="true">Contents</p>
    <ol><li><a href="#a" aria-current="location">One</a></li><li><a href="#b">Two</a></li></ol>
  </nav>`;
const RAIL_ONLY = contentsList("h-contents");
const BOXED = contentsList("h-contents h-contents-box");

test("without the variant, the list does not show at 1411 px and in print", async ({ page }) => {
  await openPage(page, RAIL_ONLY);
  await expect(rail(page)).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(rail(page)).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await page.setViewportSize(WIDEST_LIST);
  await expect(rail(page)).toBeHidden();
});

// Guards: a narrow list that covers the text, or that has a space around it
// which a page must undo.
for (const viewport of [PHONE, WIDEST_LIST]) {
  test(`with the variant, the list stands in the text flow at ${viewport.width} px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await openPage(page, `<main style="width: 300px">${BOXED}<p style="margin: 0">Text</p></main>`);
    const list = await rail(page).boundingBox();
    const text = await page.locator("main > p").boundingBox();
    expect(list).toMatchObject({ x: 0, y: 0, width: 300 });
    expect(list.height).toBeGreaterThan(0);
    expect(text.y).toBe(list.height);
  });
}

// Guards: a frame that stands past the width of the page by its two borders.
test("the width of the narrow list includes its frame", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await openPage(page, BOXED);
  await page.addStyleTag({ content: ".h-contents { width: 300px; }" });
  const list = await rail(page).boundingBox();
  expect(list.width).toBe(300);
});

test("the variant does not change the rail at its smallest window width", async ({ page }) => {
  await page.setViewportSize(NARROWEST_RAIL);
  await openPage(page, RAIL_ONLY);
  await expect(rail(page)).toBeVisible();
  const plain = await page.screenshot();
  await openPage(page, BOXED);
  const boxed = await page.screenshot();
  expect(boxed.equals(plain)).toBe(true);
});

// Guards: a list that the frame rule brings back in print.
test("the list with the variant does not print", async ({ page }) => {
  await openPage(page, BOXED);
  await page.emulateMedia({ media: "print" });
  await expect(rail(page)).toBeHidden();
  await page.setViewportSize(PHONE);
  await expect(rail(page)).toBeHidden();
});

// Guards: a line of the frame that runs through the label, or that ends before it.
test("the frame of the narrow list has a gap for its label", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await openPage(page, BOXED);
  const frame = await rail(page).evaluate((nav) => {
    const { borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth } = getComputedStyle(nav);
    const piece = (pseudo) => parseFloat(getComputedStyle(nav, pseudo).width);
    return {
      borders: [borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth],
      width: nav.getBoundingClientRect().width,
      topLine: [piece("::before"), nav.querySelector("p").getBoundingClientRect().width, piece("::after")],
    };
  });
  expect(frame.borders).toEqual(["0px", "1px", "1px", "1px"]);
  expect(frame.topLine[0]).toBe(15);
  expect(frame.topLine[0] + frame.topLine[1] + frame.topLine[2]).toBeCloseTo(frame.width, 1);
});

// Guards: a change of one of the two copies of the frame, and a line color for
// callouts that also reaches the contents list.
test("the narrow list has the frame of a callout, without its line color", async ({ page }) => {
  // set up: a page that sets the line color of its callouts
  const LINE = "rgb(1, 2, 3)";
  const callout = '<div class="h-callout"><span class="h-callout-label">Note</span><p>Text</p></div>';
  await page.setViewportSize(PHONE);
  await openPage(page, `${BOXED}${callout}<b style="color: var(--h-text-second)"></b>`);
  await page.addStyleTag({ content: `:root { --h-callout-line: ${LINE}; }` });

  // act
  const { second, list, note } = await page.evaluate(() => {
    const pick = (style, names) => Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name)]));
    const PIECE = ["height", "margin-top", "margin-left", "margin-right", "translate", "align-self", "grid-row-start", "grid-column-start"];
    const frameOf = (selector) => {
      const box = document.querySelector(selector);
      const style = getComputedStyle(box);
      const pieces = ["::before", "::after"].map((pseudo) => getComputedStyle(box, pseudo));
      return {
        geometry: {
          box: pick(style, ["border-top-width", "border-right-width", "border-bottom-width", "border-left-width"]),
          firstColumn: style.gridTemplateColumns.split(" ")[0],
          pieces: pieces.map((piece) => pick(piece, PIECE)),
          label: pick(getComputedStyle(box.firstElementChild), ["height", "margin-top", "line-height", "grid-row-start", "grid-column-start"]),
        },
        colors: [style.borderLeftColor, ...pieces.map((piece) => piece.backgroundColor)],
      };
    };
    return {
      second: getComputedStyle(document.querySelector("b")).color,
      list: frameOf(".h-contents-box"),
      note: frameOf(".h-callout"),
    };
  });

  // check
  expect(list.geometry).toEqual(note.geometry);
  expect(note.colors).toEqual([LINE, LINE, LINE]);
  expect(list.colors).toEqual([second, second, second]);
});

// Guards: the quiet color of the rail in a list that the reader reads once.
test("an entry has the text color in the narrow list and the second color in the rail", async ({ page }) => {
  await openPage(page, `${BOXED}<i style="color: var(--h-text)"></i><b style="color: var(--h-text-second)"></b>`);
  const colorOf = (selector) => page.locator(selector).evaluate((element) => getComputedStyle(element).color);
  const entry = "nav.h-contents a:not([aria-current])";
  const text = await colorOf("i");
  const second = await colorOf("b");
  const inRail = await colorOf(entry);
  await page.setViewportSize(PHONE);
  const inNarrowList = await colorOf(entry);
  expect(inRail).toBe(second);
  expect(inNarrowList).toBe(text);
});

// Guards: a halo in a page with no scene, and a halo behind the label.
test("the entries take the halo of the page", async ({ page }) => {
  await openPage(page, BOXED);
  const shadowOf = (selector) => page.locator(selector).first().evaluate((element) => getComputedStyle(element).textShadow);
  const HALO = "rgb(1, 2, 3) 0px 0px 2px";
  expect(await shadowOf("nav a")).toBe("none");
  await page.addStyleTag({ content: ":root { --h-halo: 0 0 2px rgb(1, 2, 3); }" });
  expect(await shadowOf("nav a")).toBe(HALO);
  expect(await shadowOf("nav p")).toBe("none");
  await page.setViewportSize(PHONE);
  expect(await shadowOf("nav a")).toBe(HALO);
  expect(await shadowOf("nav p")).toBe("none");
});

test("entries longer than the window scroll inside the rail", async ({ page }) => {
  const entries = '<li><a href="#a">An entry</a></li>'.repeat(60);
  await openPage(page, `<nav class="h-contents"><p class="h-contents-label">Contents</p><ol>${entries}</ol></nav>`);
  const last = page.locator(".h-contents a").last();
  await expect(last).not.toBeInViewport();
  await rail(page).hover();
  await page.mouse.wheel(0, 5000);
  await expect(last).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const box = await rail(page).boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(DESKTOP.height);
});

test("a long word in an entry breaks inside the rail", async ({ page }) => {
  const entries = '<li class="h-contents-sub"><a href="#a">IntersectionObserverEntry</a></li>';
  await openPage(page, `<nav class="h-contents"><ol>${entries}</ol></nav>`);
  const overflow = await rail(page).evaluate((nav) => nav.scrollWidth - nav.clientWidth);
  expect(overflow).toBe(0);
});

/** The fill and the turn of the mark of the entry that `locator` finds. */
const markOf = (locator) =>
  locator.evaluate((entry) => {
    const { backgroundColor, rotate } = getComputedStyle(entry, "::before");
    return { filled: backgroundColor === getComputedStyle(entry).color, rotate };
  });

const REST = { filled: false, rotate: "45deg" };
const TURNED = { filled: true, rotate: "0deg" };

test.describe("the marks of the entries", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the mark turns on hover and on keyboard focus", async ({ page }) => {
    await open(page, framePage("contents"));
    const entries = page.locator("nav.h-contents a:not([aria-current])");
    expect(await markOf(entries.nth(0))).toEqual(REST);
    await entries.nth(0).hover();
    expect(await markOf(entries.nth(0))).toEqual(TURNED);
    await page.mouse.move(DESKTOP.width / 2, 5);
    expect(await markOf(entries.nth(0))).toEqual(REST);
    await page.locator(".h-header > .h-theme-toggle").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    expect(await markOf(page.locator("nav.h-contents a:focus-visible"))).toEqual(TURNED);
  });
});

test.describe("touch screen", () => {
  test.use({ hasTouch: true });

  test("the hover state after a tap does not turn the mark", async ({ page }) => {
    await open(page, framePage("contents"));
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true);
    const entry = page.locator("nav.h-contents a:not([aria-current])").first();
    await entry.hover();
    expect(await markOf(entry)).toEqual(REST);
  });
});

test.describe("forced colors", () => {
  test.use({ contextOptions: { forcedColors: "active" } });

  test("the theme square and the mark of the current entry stay visible", async ({ page }) => {
    await open(page, framePage("contents"));
    const visible = await page.evaluate(() => {
      const system = document.body.appendChild(document.createElement("div"));
      system.style.cssText = "forced-color-adjust: none; color: CanvasText";
      const text = getComputedStyle(system).color;
      const colorOf = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo).backgroundColor;
      return {
        square: colorOf(".h-theme-square") === text,
        mark: colorOf('nav.h-contents a[aria-current="location"]', "::before") === text,
      };
    });
    expect(visible).toEqual({ square: true, mark: true });
  });

  // Guards: an open frame, because the browser drops the background of its top line.
  test("the narrow list keeps its top line and the mark of the current entry", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openPage(page, `${BOXED}<i style="forced-color-adjust: none; color: CanvasText"></i>`);
    const colors = await page.evaluate(() => {
      const fillOf = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo).backgroundColor;
      return {
        text: getComputedStyle(document.querySelector("i")).color,
        drawn: [fillOf("nav", "::before"), fillOf("nav", "::after"), fillOf("nav a[aria-current]", "::before")],
      };
    });
    expect(colors.drawn).toEqual([colors.text, colors.text, colors.text]);
  });
});

test.describe("footnotes", () => {
  const WIDE = { width: 1412, height: 900 };
  const LONG = "A remark that needs many lines in the narrow column of the margin. ".repeat(4);
  const mark = (n) => `<sup class="h-note-ref"><a href="#n${n}">${n}</a></sup>`;
  const note = (n, text) => `<aside class="h-note" id="n${n}"><a class="h-note-number" href="#">${n}</a> ${text}</aside>`;
  const text = (notes) => `
    <main class="h-prose" style="max-width: 42rem; margin: 0 auto">
      <p id="first">${"A paragraph with several lines. ".repeat(8)}${mark(1)}</p>${notes ? note(1, LONG) : ""}
      <p id="second">A short paragraph.${mark(2)}</p>${notes ? note(2, "Short.") : ""}
      <div style="height: 400px"></div>
      <h2 id="heading">A heading</h2>
      <p id="third">A third paragraph.${mark(3)}</p>${notes ? note(3, "Before a heading.") : ""}
      <h2 id="last">Another heading</h2>
      <pre class="h-wide" id="pane">code</pre>
    </main>`;
  const boxesOf = (page, ids) =>
    page.evaluate(
      (names) =>
        names.map((id) => {
          const { left, right, top, bottom } = document.getElementById(id).getBoundingClientRect();
          return { left, right, top, bottom };
        }),
      ids,
    );
  const BLOCKS = ["first", "second", "heading", "third", "last", "pane"];

  // Guards: a note that a wide pane covers, one that the window cuts off, and a
  // note that starts far from its paragraph.
  test("in a wide window, a note stands past the code width, beside the last line of its block", async ({ page }) => {
    await page.setViewportSize(WIDE);
    await openMarkup(page, `<style>body { margin: 0 }</style>${text(true)}`);
    const [first, third, pane, n1, n3] = await boxesOf(page, ["first", "third", "pane", "n1", "n3"]);
    for (const [box, block] of [[n1, first], [n3, third]]) {
      expect(box.right - box.left).toBeCloseTo(192, 0);
      expect(box.left - pane.right).toBeCloseTo(24, 0);
      expect(box.top).toBeGreaterThan(block.bottom - 36);
      expect(box.top).toBeLessThan(block.bottom - 20);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(WIDE.width);
  });

  // Guards: a float that moves the text beside it or the blocks below it.
  test("in a wide window, the notes do not move the text", async ({ page }) => {
    await page.setViewportSize(WIDE);
    await openMarkup(page, text(false));
    const plain = await boxesOf(page, BLOCKS);
    await openMarkup(page, text(true));
    expect(await boxesOf(page, BLOCKS)).toEqual(plain);
  });

  // Guards: a note that covers another one.
  test("the second of two close notes starts below the first one", async ({ page }) => {
    await page.setViewportSize(WIDE);
    await openMarkup(page, text(true));
    const [second, n1, n2] = await boxesOf(page, ["second", "n1", "n2"]);
    expect(n1.bottom).toBeGreaterThan(second.bottom);
    expect(n2.top - n1.bottom).toBeCloseTo(12, 0);
  });

  // Guards: a note in the margin of a window or a sheet with no space for it.
  for (const [name, width, media] of [["one pixel narrower", 1411, "screen"], ["in print", 1440, "print"]]) {
    test(`${name}, a note stands below its block with its number in a column`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ media });
      await openMarkup(page, text(true));
      const [first, second, n1] = await boxesOf(page, ["first", "second", "n1"]);
      expect([n1.left, n1.right]).toEqual([first.left, first.right]);
      expect(n1.top).toBeGreaterThanOrEqual(first.bottom);
      expect(second.top).toBeGreaterThan(n1.bottom);
      const lefts = await page.locator("#n1").evaluate((element) => {
        const words = document.createRange();
        words.selectNodeContents(element.lastChild);
        return [...words.getClientRects()].map(({ left }) => Math.round(left - element.getBoundingClientRect().left));
      });
      expect(new Set(lefts)).toEqual(new Set([20]));
    });
  }

  // Guards: a mark that makes its line higher than the other lines.
  test("a mark does not change the height of its line", async ({ page }) => {
    await openMarkup(page, `<div class="h-prose"><p id="plain">Text</p><p id="marked">Text${mark(1)}</p></div>`);
    const [plain, marked] = await boxesOf(page, ["plain", "marked"]);
    expect(marked.bottom - marked.top).toBe(plain.bottom - plain.top);
  });
});
