import { readFile, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { open, SPECIMEN } from "./pages.mjs";

const VARIANTS = {
  light: { colorScheme: "light", viewport: { width: 1440, height: 900 } },
  dark: { colorScheme: "dark", viewport: { width: 1440, height: 900 } },
  phone: { colorScheme: "light", viewport: { width: 390, height: 844 } },
  forced: { colorScheme: "light", viewport: { width: 1440, height: 900 }, contextOptions: { forcedColors: "active" } },
};

// This style hides the fixed layers in the screenshot of a section: the scene and
// the pinned toggle. Each stands at one place of a screenshot of the full page, so the screenshot of a
// section would depend on the place of the section. The style also hides the
// contents list, which can stand beside a section, and the frames, whose pages
// have screenshots of their own.
const ONLY_SECTIONS = ".h-page::before, .h-header-pinned > .h-theme-toggle, .h-contents { display: none; } iframe { visibility: hidden; }";

/**
 * Moves each section down to a whole pixel. The height of a section can have a
 * fraction of a pixel. That fraction moves the sections below it, and Firefox
 * then draws their edges and their text in another way. So without this step, a
 * change in one section changes the screenshots of all later sections.
 */
const alignSections = (page) =>
  page.evaluate(() => {
    for (const section of document.querySelectorAll("[data-specimen]")) {
      const top = section.getBoundingClientRect().top + scrollY;
      const margin = parseFloat(getComputedStyle(section).marginTop);
      section.style.marginTop = `${margin + Math.ceil(top) - top}px`;
    }
  });

/** The id of each section, with a box around the section and its plates. */
const sectionClips = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("[data-specimen]")].map((section) => {
      const boxes = [section, ...section.querySelectorAll(".plate")].map((element) => element.getBoundingClientRect());
      const x = Math.floor(Math.min(...boxes.map(({ left }) => left)));
      // The browser stores a length in steps of a part of a pixel, so an aligned
      // section can stand a little above its whole pixel.
      const y = Math.round(boxes[0].top + scrollY);
      const width = Math.ceil(Math.max(...boxes.map(({ right }) => right))) - x;
      return { id: section.id, clip: { x, y, width, height: Math.ceil(boxes[0].bottom + scrollY) - y } };
    }),
  );

for (const [variant, options] of Object.entries(VARIANTS)) {
  test.describe(variant, () => {
    test.use(options);

    test("each section equals its screenshot", async ({ page }) => {
      await open(page);
      await page.addStyleTag({ content: ONLY_SECTIONS });
      await alignSections(page);
      const sections = await sectionClips(page);
      expect(sections.length).toBeGreaterThan(0);
      for (const { id, clip } of sections) {
        await expect.soft(page).toHaveScreenshot(`${id}-${variant}.png`, { clip, fullPage: true });
      }
    });
  });
}

test("one class of a consumer overrides a link, a heading, and a list mark", async ({ page }) => {
  // set up: a page with three rules of a consumer
  await open(page);
  await page.addStyleTag({
    content: `
      .my-link { text-decoration-color: rgb(1, 2, 3); }
      .my-heading { font-size: 50px; margin-top: 7px; }
      .my-item::before { background: rgb(4, 5, 6); }`,
  });

  // act: add the classes and read the styles
  const styles = await page.evaluate(() => {
    const styleOf = (selector, name, pseudo) => {
      const element = document.querySelector(selector);
      element.classList.add(name);
      return getComputedStyle(element, pseudo);
    };
    const heading = styleOf("[data-example] .h-prose h2", "my-heading");
    return {
      link: styleOf("[data-example] .h-prose a", "my-link").textDecorationColor,
      heading: [heading.fontSize, heading.marginTop],
      mark: styleOf("[data-example] .h-prose ul > li", "my-item", "::before").backgroundColor,
    };
  });

  // check
  expect(styles).toEqual({ link: "rgb(1, 2, 3)", heading: ["50px", "7px"], mark: "rgb(4, 5, 6)" });
});

test("the page marks the entry of its address as the current one", async ({ page }) => {
  await open(page, new URL("#code", SPECIMEN));
  const current = page.locator(".h-contents a[aria-current]");
  await expect(current).toHaveText(["Code"]);
});

// Guards: a component with no tile or no entry in the contents list, and a copy
// of an example that repeats an id.
test("each component has a contents entry and, outside the combinations, a tile", async ({ page }) => {
  await open(page);
  const { sections, tiled, entries, tiles, repeated } = await page.evaluate(() => {
    const idsOf = (selector) => [...document.querySelectorAll(selector)].map(({ id }) => id);
    const hashesOf = (selector) => [...document.querySelectorAll(selector)].map(({ hash }) => hash.slice(1));
    const ids = idsOf("[id]");
    return {
      sections: idsOf("[data-specimen]"),
      tiled: idsOf("[data-tiles] [data-specimen]"),
      entries: hashesOf(".h-contents a"),
      tiles: hashesOf(".tile"),
      repeated: ids.filter((id, index) => ids.indexOf(id) !== index),
    };
  });
  expect(entries).toEqual(sections);
  expect(tiles).toEqual(tiled);
  expect(tiles.length).toBeGreaterThan(0);
  expect(repeated).toEqual([]);
});

test("each frame takes the theme of the page", async ({ page }) => {
  await open(page);
  const themes = () =>
    Promise.all(page.frames().slice(1).map((frame) => frame.evaluate(() => document.documentElement.dataset.theme)));
  const count = await page.locator("iframe").count();
  expect(count).toBeGreaterThan(0);
  await expect.poll(themes).toEqual(Array(count).fill("light"));
  await page.locator(".h-header > .h-theme-toggle").click();
  await expect.poll(themes).toEqual(Array(count).fill("dark"));
});

// Guards: a toggle that lies under a chart or another part of the page.
test("the toggle of the specimen stays in reach at the end of the page", async ({ page }) => {
  await open(page);
  const toggle = page.locator(".h-header > .h-theme-toggle");
  const first = await toggle.boundingBox();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator(".h-header-title").first()).not.toBeInViewport();
  expect(await toggle.boundingBox()).toEqual(first);
  await page.mouse.click(first.x + first.width / 2, first.y + first.height / 2);
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
});

// Guards: a button of the specimen that does nothing on a click.
test("a click on a tag button of the specimen switches its pressed state", async ({ page }) => {
  await open(page);
  const button = page.locator("#tag button").first();
  const pressed = () => button.getAttribute("aria-pressed");
  expect(await pressed()).toBe("false");
  await button.click();
  expect(await pressed()).toBe("true");
  await button.click();
  expect(await pressed()).toBe("false");
});

test("on a phone, the contents list takes the place of the tiles", async ({ page }) => {
  const shown = async () => [await page.locator(".overview").isVisible(), await page.locator(".h-contents").isVisible()];
  await page.setViewportSize(VARIANTS.phone.viewport);
  await open(page);
  expect(await shown()).toEqual([false, true]);
  await page.setViewportSize({ width: 641, height: 844 });
  expect(await shown()).toEqual([true, false]);
  await page.setViewportSize(VARIANTS.light.viewport);
  expect(await shown()).toEqual([true, true]);
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("no element has a transition or an animation", async ({ page }) => {
    await open(page);
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll("*")].flatMap((element) =>
        [undefined, "::before", "::after"]
          .filter((pseudo) => {
            const { transitionDuration, animationName } = getComputedStyle(element, pseudo);
            return /[1-9]/.test(transitionDuration) || animationName !== "none";
          })
          .map((pseudo = "") => `${element.localName}.${element.className}${pseudo}`),
      ),
    );
    expect(moving).toEqual([]);
  });
});

test.describe("forced colors", () => {
  test.use(VARIANTS.forced);

  test("the list marks, the quote frame, and the section rule stay visible", async ({ page }) => {
    await open(page);
    const styles = await page.evaluate(() => {
      const canvasText = document.body.appendChild(document.createElement("div"));
      canvasText.style.cssText = "forced-color-adjust: none; color: CanvasText";
      const text = getComputedStyle(canvasText).color;
      const mark = getComputedStyle(document.querySelector("[data-example] > .h-prose > ul > li"), "::before");
      const nestedMark = getComputedStyle(document.querySelector("[data-example] .h-prose li ul > li"), "::before");
      const quote = getComputedStyle(document.querySelector("[data-example] > .h-prose > blockquote"));
      const rule = getComputedStyle(document.querySelector("[data-example] > .h-prose > hr"), "::before");
      return {
        rule: rule.color === text,
        mark: mark.backgroundColor === text,
        nestedMark: nestedMark.borderTopColor === text && nestedMark.borderTopWidth,
        quote: quote.borderTopColor === text && quote.borderTopWidth,
      };
    });
    expect(styles).toEqual({ rule: true, mark: true, nestedMark: "1px", quote: "1px" });
  });
});

test("the specimen page shows the markup of an example and of an element of the page", async ({ page }, testInfo) => {
  // set up: a copy of the page with one section of each form
  const sections = `
    <section id="sample" data-specimen class="on-page">
      <div data-example>
        <p class="h-a">
          One &amp; <b>two</b>
        </p>
      </div>
      <div data-example-of=".on-page > span"></div><span class="h-b">x</span>
      <div data-example-of="body"></div>
    </section>`;
  const html = (await readFile(SPECIMEN, "utf8"))
    .replace("<head>", `<head><base href="${SPECIMEN.href}">`)
    .replace(/<body[\s\S]*<\/main>/, `<body class="h-c"><main>${sections}</main>`);
  const file = testInfo.outputPath("sample.html");
  await writeFile(file, html);

  // act and check
  await open(page, new URL(`file://${file}`));
  const shown = await page.locator("#sample pre").allTextContents();
  expect(shown).toEqual([
    '<p class="h-a">\n  One &amp; <b>two</b>\n</p>',
    '<span class="h-b">x</span>',
    '<body class="h-c">',
  ]);
});
