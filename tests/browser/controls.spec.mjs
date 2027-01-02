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

const field = (control, { label = "Title", keys = "", error = "" } = {}) =>
  `<div class="h-field"><label for="c">${label}</label><div class="h-input">${control.replace(" ", ' id="c" ')}${keys}</div>${error}</div>`;
const SEARCH = '<input type="search" placeholder="Word, tag or date">';
const SELECT = "<select ><option>C++23</option><option>C++20</option></select>";

test.describe("field", () => {
  // Guards: a row whose controls do not line up.
  test("a field and a button have the same height and stand on one line", async ({ page }) => {
    for (const control of ["<input >", SEARCH, SELECT]) {
      await openMarkup(page, `<div style="display: flex; align-items: end">${field(control)}<button class="h-button">Add</button></div>`);
      const [frame, button] = [await page.locator(".h-input").boundingBox(), await page.locator("button").boundingBox()];
      expect([frame.y, frame.height]).toEqual([button.y, button.height]);
    }
  });

  // Guards: a dead zone in the frame, which looks like a part of the control.
  test("each place of the frame belongs to the control", async ({ page }) => {
    for (const [control, keys] of [["<input >", ""], [SEARCH, "<kbd>Ctrl</kbd><kbd>K</kbd>"], [SELECT, ""]]) {
      await openMarkup(page, field(control, { keys }));
      const hits = await page.locator(".h-input").evaluate((frame) => {
        const { left, right, top, bottom } = frame.getBoundingClientRect();
        const middle = (top + bottom) / 2;
        const points = [[left + 0.5, top + 0.5], [right - 1, bottom - 1], [left + 16, middle], [right - 17, middle], [right - 2, middle], [(left + right) / 2, middle]];
        return points.map(([x, y]) => document.elementFromPoint(x, y)?.id);
      });
      expect(hits).toEqual(Array(6).fill("c"));
    }
  });

  // Guards: a long text that runs behind the key, and a click on the key that does nothing.
  test("a click on the key sets the focus, and the text ends before the key", async ({ page }) => {
    await openMarkup(page, field(SEARCH, { keys: "<kbd>Ctrl</kbd><kbd>K</kbd>" }));
    const key = await page.locator("kbd").first().boundingBox();
    const end = await page.locator("input").evaluate((input) => input.getBoundingClientRect().right - parseFloat(getComputedStyle(input).paddingRight));
    expect(end).toBeLessThan(key.x);
    await page.mouse.click(key.x + key.width / 2, key.y + key.height / 2);
    await expect(page.locator("input")).toBeFocused();
  });

  // Guards: a second style of keys in the library.
  test("a key in a field has the look of a key in the prose", async ({ page }) => {
    await openMarkup(page, `<p class="h-prose"><kbd>K</kbd></p>${field(SEARCH, { keys: "<kbd>K</kbd>" })}`);
    const lookOf = (locator) =>
      stylesOf(locator, "width", "height", "padding", "borderTopWidth", "borderBottomWidth", "borderTopColor", "backgroundColor", "font", "textAlign", "color");
    expect(await lookOf(page.locator("kbd").last())).toEqual(await lookOf(page.locator("kbd").first()));
  });

  // Guards: a rule for the attribute without its value, and an error that hides the focus.
  test("only a wrong value changes the color of the frame, and the focus shows on it", async ({ page }) => {
    const frameOf = async (state) => {
      await openMarkup(page, field(`<input ${state}>`));
      const look = () => stylesOf(page.locator(".h-input"), "outlineColor", "outlineWidth");
      const rest = await look();
      await page.locator("input").focus();
      return { rest, focus: await look() };
    };
    const [plain, right, wrong] = [await frameOf(""), await frameOf('aria-invalid="false"'), await frameOf('aria-invalid="true"')];
    expect(right).toEqual(plain);
    expect(wrong.rest[0]).not.toBe(plain.rest[0]);
    expect(wrong.focus).toEqual(plain.focus);
    expect([plain.rest[1], plain.focus[1]]).toEqual(["1px", "2px"]);
  });

  // Guards: a diamond in each field.
  test("only a search field has a diamond", async ({ page }) => {
    const markOf = async (control) => {
      await openMarkup(page, field(control));
      return page.locator(".h-input").evaluate((frame) => getComputedStyle(frame, "::before").content);
    };
    expect([await markOf(SEARCH), await markOf("<input >"), await markOf(SELECT)]).toEqual(['""', "none", "none"]);
  });

  // Guards: a field that looks active and takes no text.
  test("a disabled field is faint", async ({ page }) => {
    await openMarkup(page, field("<input disabled>"));
    expect(await stylesOf(page.locator(".h-input"), "opacity")).toEqual(["0.45"]);
  });

  // Guards: a long choice or a narrow column that makes a phone page scroll.
  test("a field fits in a narrow column", async ({ page }) => {
    for (const [control, keys] of [[SEARCH, "<kbd>Ctrl</kbd><kbd>K</kbd>"], [`<select ><option>${"long ".repeat(30)}</option></select>`, ""]]) {
      await openMarkup(page, `<div style="width: 200px">${field(control, { keys })}</div>`);
      expect((await page.locator(".h-input").boundingBox()).width).toBe(200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  });
});

test.describe("forced colors, field", () => {
  test.use({ contextOptions: { forcedColors: "active" } });

  // Guards: a focus that is only a color, and the mark of an error that vanishes.
  test("the frame, the focus, the arrow, and the mark of an error show", async ({ page }) => {
    await openMarkup(page, field(SELECT, { error: '<p class="h-field-error">Use a month from 01 to 12.</p>' }));
    const text = (await stylesOf(page.locator("p"), "color"))[0];
    const pseudo = (selector, name) => page.locator(selector).evaluate((element, which) => getComputedStyle(element, which).borderBottomColor, name);
    expect([await pseudo(".h-input", "::after"), await pseudo("p", "::before")]).toEqual([text, text]);
    expect(await stylesOf(page.locator(".h-input"), "outlineStyle", "outlineWidth")).toEqual(["solid", "1px"]);
    await page.locator("select").focus();
    expect(await stylesOf(page.locator(".h-input"), "outlineStyle", "outlineWidth")).toEqual(["solid", "2px"]);
  });
});

const check = (type, text, state = "") => `<label class="h-check"><input type="${type}" ${state}> ${text}</label>`;
/** The form of the mark in a control. The mark is a border, so its height is twice the border. */
const markOf = (locator) =>
  locator.evaluate((input) => {
    const { content, scale, borderTopWidth } = getComputedStyle(input, "::after");
    return content === "none" ? "none" : scale === "0" ? "empty" : borderTopWidth === "1px" ? "line" : "square";
  });

test.describe("checkbox and radio", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  // Guards: the line of a partial choice on a radio group with no choice, which also matches :indeterminate.
  test("a choice shows a mark, a partial choice shows a line, and no choice shows nothing", async ({ page }) => {
    await openMarkup(page, check("checkbox", "a", "checked") + check("checkbox", "b") + check("checkbox", "c") + check("radio", "d", 'name="x" checked') + check("radio", "e", 'name="x"') + check("radio", "f", 'name="y"'));
    await page.locator("input").nth(2).evaluate((input) => (input.indeterminate = true));
    const marks = [];
    for (const input of await page.locator("input").all()) marks.push(await markOf(input));
    expect(marks).toEqual(["square", "empty", "line", "square", "empty", "empty"]);
  });

  // Guards: a control that is only a drawing.
  test("the space key, an arrow key, and a click on the text change the choice, and the focus shows", async ({ page }) => {
    await openMarkup(page, check("checkbox", "Show the drafts") + check("radio", "Newest first", 'name="x" checked') + check("radio", "Oldest first", 'name="x"'));
    const [box, first, second] = await page.locator("input").all();
    await page.keyboard.press("Tab");
    expect(await stylesOf(box, "outlineStyle", "outlineWidth")).toEqual(["solid", "1px"]);
    await page.keyboard.press("Space");
    await expect(box).toBeChecked();
    await page.getByText("Show the drafts").click({ position: { x: 100, y: 10 } });
    await expect(box).not.toBeChecked();
    await first.focus();
    await page.keyboard.press("ArrowDown");
    await expect(second).toBeChecked();
    expect([await markOf(first), await markOf(second)]).toEqual(["empty", "square"]);
  });

  // Guards: a control in the middle of a long text, and a second line under the control.
  test("the control stands at the first line of its text", async ({ page }) => {
    for (const type of ["checkbox", "radio"]) {
      await openMarkup(page, `<div style="width: 220px">${check(type, "Show the drafts and the articles of the archive")}</div>`);
      const { control, lines } = await page.evaluate(() => {
        const { top, bottom, right } = document.querySelector("input").getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(document.querySelector("label").lastChild);
        const rects = [...range.getClientRects()].map((rect) => ({ left: rect.left, middle: (rect.top + rect.bottom) / 2 }));
        return { control: { middle: (top + bottom) / 2, right }, lines: rects };
      });
      expect(lines.length).toBeGreaterThan(1);
      expect(Math.abs(control.middle - lines[0].middle)).toBeLessThan(2);
      expect(lines[1].left).toBe(lines[0].left);
      expect(lines[1].left).toBeGreaterThan(control.right);
    }
  });

  // Guards: a mark inside the text that breaks it into columns.
  test("a text with a mark in it stays one text", async ({ page }) => {
    await openMarkup(page, `${check("checkbox", "Show the <b>drafts</b> too")}${check("checkbox", "<span>Show the <b>drafts</b> too</span>")}`);
    const [plain, wrapped] = [await page.locator("label").first().boundingBox(), await page.locator("label").last().boundingBox()];
    expect(plain.width).toBe(wrapped.width);
  });

  // Guards: a control that looks active and takes no click.
  test("a disabled control is faint with its text", async ({ page }) => {
    await openMarkup(page, check("checkbox", "Not available", "disabled"));
    expect(await stylesOf(page.locator("label"), "opacity", "cursor")).toEqual(["0.45", "default"]);
  });
});

test.describe("forced colors, choices", () => {
  test.use({ contextOptions: { forcedColors: "active", reducedMotion: "reduce" } });

  // Guards: a mark that is only a background, which forced colors drop.
  test("the mark of a checkbox is a border in the color of the text", async ({ page }) => {
    await openMarkup(page, check("checkbox", "a", "checked"));
    const mark = await page.locator("input").evaluate((input) => {
      const { borderTopWidth, borderTopColor } = getComputedStyle(input, "::after");
      return [borderTopWidth, borderTopColor];
    });
    expect(mark).toEqual(["4px", ...(await stylesOf(page.locator("label"), "color"))]);
  });
});

const GROUP = `<div class="h-button-group" role="group" aria-label="Period">${["Day", "Week", "Month"]
  .map((name) => `<button type="button" aria-pressed="${name === "Week"}">${name}</button>`)
  .join("")}</div>`;

test.describe("button group", () => {
  // Guards: a double line between two buttons, and a pressed edge or a focus ring under its neighbor.
  test("neighbors share one line, and the pressed and the focused button stand on top", async ({ page }) => {
    await openMarkup(page, GROUP);
    const boxes = await Promise.all((await page.locator("button").all()).map((button) => button.boundingBox()));
    expect(boxes[1].x).toBe(boxes[0].x + boxes[0].width - 1);
    expect(boxes[2].x).toBe(boxes[1].x + boxes[1].width - 1);
    expect(boxes[0].height).toBe(34);
    const topAt = (x) => page.evaluate(([left, y]) => document.elementFromPoint(left, y).textContent, [x, boxes[0].y + 17]);
    expect([await topAt(boxes[1].x + 0.5), await topAt(boxes[2].x + 0.5)]).toEqual(["Week", "Week"]);
    await page.locator("button").last().focus();
    expect(await topAt(boxes[2].x + 0.5)).toBe("Month");
  });

  // Guards: a group that scrolls a phone page sideways.
  test("the buttons wrap in a narrow box, and the rows share one line", async ({ page }) => {
    await openMarkup(page, `<div style="width: 130px">${GROUP}</div>`);
    const [group, day, , month] = await Promise.all(["div[role]", "button:nth-child(1)", "button:nth-child(2)", "button:nth-child(3)"].map((selector) => page.locator(selector).boundingBox()));
    expect(month.y).toBe(day.y + day.height - 1);
    expect(month.x).toBe(day.x);
    expect(group.width).toBe(130);
    expect(day.y - group.y + day.x - group.x).toBe(0);
  });

  // Guards: a rule for the attribute without its value.
  test("only the pressed button has the fill of the primary button", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openMarkup(page, `${GROUP}<button class="h-button h-button-primary">Save</button>`);
    const look = (locator) => stylesOf(locator, "color", "backgroundColor", "borderTopColor", "printColorAdjust");
    expect(await look(page.getByText("Week"))).toEqual(await look(page.getByText("Save")));
    expect((await look(page.getByText("Day")))[1]).toBe("rgba(0, 0, 0, 0)");
  });
});

test.describe("forced colors, button group", () => {
  test.use({ contextOptions: { forcedColors: "active", reducedMotion: "reduce" } });

  // Guards: a pressed state that only a dropped background shows.
  test("the pressed button has another fill", async ({ page }) => {
    await openMarkup(page, GROUP);
    const fillOf = (name) => stylesOf(page.getByText(name), "backgroundColor");
    expect(await fillOf("Week")).not.toEqual(await fillOf("Day"));
  });
});
