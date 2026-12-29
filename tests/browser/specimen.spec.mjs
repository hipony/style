import { readFile, writeFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { open, SPECIMEN } from "./pages.mjs";

const VARIANTS = {
  light: { colorScheme: "light", viewport: { width: 1440, height: 900 } },
  dark: { colorScheme: "dark", viewport: { width: 1440, height: 900 } },
  phone: { colorScheme: "light", viewport: { width: 390, height: 844 } },
  forced: { colorScheme: "light", viewport: { width: 1440, height: 900 }, contextOptions: { forcedColors: "active" } },
};

// This style hides the fixed layers in the screenshot of a section. A fixed
// layer stands at one place of a screenshot of the full page. With the layer,
// the screenshot of a section would depend on the place of the section. The
// style also hides the narrow contents list of the phone, which the screenshots
// of the page frame show.
const WITHOUT_FIXED_LAYERS = ".h-page::before, .h-contents { display: none; }";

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

/** The id of each section, with a box of its height and the code width. */
const sectionClips = (page) =>
  page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.width = "var(--h-code-width)";
    const width = Math.round(probe.getBoundingClientRect().width);
    probe.remove();
    const x = Math.round((document.documentElement.clientWidth - width) / 2);
    return [...document.querySelectorAll("[data-specimen]")].map((section) => {
      const box = section.getBoundingClientRect();
      const y = Math.floor(box.top + scrollY);
      return { id: section.id, clip: { x, y, width, height: Math.ceil(box.bottom + scrollY) - y } };
    });
  });

for (const [variant, options] of Object.entries(VARIANTS)) {
  test.describe(variant, () => {
    test.use(options);

    test("each section equals its screenshot", async ({ page }) => {
      await open(page);
      await page.addStyleTag({ content: WITHOUT_FIXED_LAYERS });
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
    const heading = styleOf(".h-prose h2", "my-heading");
    return {
      link: styleOf(".h-prose a", "my-link").textDecorationColor,
      heading: [heading.fontSize, heading.marginTop],
      mark: styleOf(".h-prose ul > li", "my-item", "::before").backgroundColor,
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
      const mark = getComputedStyle(document.querySelector(".h-prose > ul > li"), "::before");
      const nestedMark = getComputedStyle(document.querySelector(".h-prose li ul > li"), "::before");
      const quote = getComputedStyle(document.querySelector(".h-prose > blockquote"));
      const rule = getComputedStyle(document.querySelector(".h-prose > hr"), "::before");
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
