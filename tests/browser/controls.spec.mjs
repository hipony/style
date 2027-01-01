// The behavior of the button layer. The screenshots of specimen.spec.mjs check its look.
import { expect, test } from "@playwright/test";
import { openMarkup } from "./pages.mjs";

const stylesOf = (locator, ...names) =>
  locator.evaluate((element, keys) => keys.map((key) => getComputedStyle(element)[key]), names);

// Guards: a button in the text that takes the underline or the color of a link.
test("a link and a button with the same classes have the same look in the prose", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const classes of ["h-button", "h-button h-button-primary", "h-button h-button-small"]) {
    await openMarkup(page, `<div class="h-prose"><p><a class="${classes}" href="#">Go home</a> <button class="${classes}">Go home</button></p></div>`);
    const lookOf = async (selector) => {
      const { width, height } = await page.locator(selector).boundingBox();
      return { width: Math.round(width), height: Math.round(height), styles: await stylesOf(page.locator(selector), "color", "backgroundColor", "borderTopColor", "textDecorationLine") };
    };
    const link = await lookOf("a");
    expect(link).toEqual(await lookOf("button"));
    expect(link.styles.at(-1)).toBe("none");
  }
});

// Guards: a hover rule that does not check the state, and a link button that
// gets its underline back.
test("the pointer changes an active button and no disabled one", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const kind of ["", " h-button-primary"]) {
    const button = (id, state = "") => `<button id="${id}" class="h-button${kind}"${state}>Save</button>`;
    await openMarkup(page, `<div class="h-prose">${button("active")}${button("disabled", " disabled")}<a class="h-button${kind}" href="#">Home</a></div>`);
    const fillOf = async (selector) => {
      const locator = page.locator(selector);
      const before = await stylesOf(locator, "backgroundColor");
      await locator.hover({ force: true });
      return { before, after: await stylesOf(locator, "backgroundColor") };
    };
    const active = await fillOf("#active");
    expect(active.after).not.toEqual(active.before);
    const disabled = await fillOf("#disabled");
    expect(disabled.after).toEqual(disabled.before);
    await page.locator("a").hover();
    expect(await stylesOf(page.locator("a"), "textDecorationLine")).toEqual(["none"]);
  }
});

// Guards: the key of the prose, whose fill and text color do not fit the primary button.
test("a key in a button has the color of the button and no fill", async ({ page }) => {
  await openMarkup(page, '<div class="h-prose"><button class="h-button h-button-primary">Close <kbd>Esc</kbd></button></div>');
  const [color] = await stylesOf(page.locator("button"), "color");
  expect(await stylesOf(page.locator("kbd"), "color", "borderBottomColor", "borderBottomWidth", "backgroundColor")).toEqual([
    color,
    color,
    "1px",
    "rgba(0, 0, 0, 0)",
  ]);
});

test.describe("forced colors", () => {
  test.use({ contextOptions: { forcedColors: "active" } });

  // Guards: a primary button that is only text, because the browser drops its fill.
  test("a primary button has a visible border", async ({ page }) => {
    await openMarkup(page, '<button class="h-button h-button-primary">Save</button>');
    const [width, border, fill] = await stylesOf(page.locator("button"), "borderTopWidth", "borderTopColor", "backgroundColor");
    expect(width).toBe("1px");
    expect(border).not.toBe(fill);
  });
});
