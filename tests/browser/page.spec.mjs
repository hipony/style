// The page frame: the wash, the header bar, and the contents rail.
import { expect, test } from "@playwright/test";
import { open, openMarkup } from "./pages.mjs";

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

test.use({ colorScheme: "light", viewport: DESKTOP });

for (const colorScheme of ["light", "dark"]) {
  for (const [size, viewport] of Object.entries({ desktop: DESKTOP, phone: PHONE })) {
    test.describe(`${colorScheme} ${size}`, () => {
      test.use({ colorScheme, viewport });

      test("the top of the page equals its screenshot", async ({ page }) => {
        await open(page);
        await expect(page).toHaveScreenshot(`frame-${colorScheme}-${size}.png`);
      });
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

const rail = (page) => page.locator("nav.h-contents");

test("the rail stands left of a wide pane and below the header", async ({ page }) => {
  await open(page);
  const boxOf = (selector) => page.locator(selector).first().boundingBox();
  const contents = await boxOf("nav.h-contents");
  const header = await boxOf(".h-header");
  const pane = await boxOf("[data-example] pre.h-wide");
  expect(contents.x).toBeGreaterThanOrEqual(0);
  expect(contents.x + contents.width).toBeLessThan(pane.x);
  expect(contents.y).toBeGreaterThan(header.y + header.height);
});

test("the rail does not show at 1400 px and in print", async ({ page }) => {
  await open(page);
  await expect(rail(page)).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(rail(page)).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  await page.setViewportSize({ width: 1400, height: 900 });
  await expect(rail(page)).toBeHidden();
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
    await open(page);
    const entries = page.locator("nav.h-contents a:not([aria-current])");
    expect(await markOf(entries.nth(0))).toEqual(REST);
    await entries.nth(0).hover();
    expect(await markOf(entries.nth(0))).toEqual(TURNED);
    await page.mouse.move(DESKTOP.width / 2, 5);
    expect(await markOf(entries.nth(0))).toEqual(REST);
    await page.locator(".h-theme-toggle").focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    expect(await markOf(page.locator("nav.h-contents a:focus-visible"))).toEqual(TURNED);
  });
});

test.describe("touch screen", () => {
  test.use({ hasTouch: true });

  test("the hover state after a tap does not turn the mark", async ({ page }) => {
    await open(page);
    expect(await page.evaluate(() => matchMedia("(hover: none)").matches)).toBe(true);
    const entry = page.locator("nav.h-contents a:not([aria-current])").first();
    await entry.hover();
    expect(await markOf(entry)).toEqual(REST);
  });
});

test.describe("forced colors", () => {
  test.use({ contextOptions: { forcedColors: "active" } });

  test("the theme square and the mark of the current entry stay visible", async ({ page }) => {
    await open(page);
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
});
