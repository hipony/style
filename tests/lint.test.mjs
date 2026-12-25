import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import stylelint from "stylelint";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** The names of the stylelint rules that report `code`. */
async function reports(code) {
  const { results } = await stylelint.lint({ code, codeFilename: `${ROOT}src/sample.css`, cwd: ROOT });
  return results.flatMap(({ warnings }) => warnings.map(({ rule }) => rule));
}

test("the source stylesheets have no lint finding", async () => {
  const { results } = await stylelint.lint({ files: "src/*.css", cwd: ROOT });
  const findings = results.flatMap(({ source, warnings }) => warnings.map(({ line, text }) => `${source}:${line}: ${text}`));
  assert.equal(results.length, 10);
  assert.deepEqual(findings, []);
});

test("the lint accepts one class with a pseudo-element", async () => {
  const names = await reports(".h-a :where(ul > li:not(.h-b :is(li, td) *), a:hover)::before { color: var(--h-text); }");
  assert.deepEqual(names, []);
});

test("the lint reports a selector that weighs more than one class", async () => {
  for (const selector of [".h-a .h-b", ".h-a:hover", ".h-a li::before"]) {
    const names = await reports(`${selector} { color: var(--h-text); }`);
    assert.ok(names.includes("selector-max-specificity"), selector);
  }
});

test("the lint reports an element name outside :where()", async () => {
  for (const selector of [".h-a a", ".h-a > a", ".h-a :is(a, b)", "a:where(.h-a)", ".h-a :where(ul) li"]) {
    const names = await reports(`${selector} { color: var(--h-text); }`);
    assert.deepEqual(names, ["selector-disallowed-list"], selector);
  }
});

test("the lint reports a copy of the exclusion with another list of containers", async () => {
  const missing = await reports(".h-prose :where(p:not(.h-prose :is(li, blockquote) *)) { top: 0; }");
  const added = await reports(".h-prose :where(p:not(.h-prose :is(li, blockquote, .h-callout, td) *)) { top: 0; }");
  const unscoped = await reports(".h-prose :where(p:not(:is(li, blockquote) *)) { top: 0; }");
  const equal = await reports(".h-prose :where(p:not(.h-prose :is(li, blockquote, .h-callout) *)) { top: 0; }");
  assert.deepEqual(missing, ["selector-disallowed-list"]);
  assert.deepEqual(added, ["selector-disallowed-list"]);
  assert.deepEqual(unscoped, ["selector-disallowed-list"]);
  assert.deepEqual(equal, []);
});

test("the lint reports a property or a value that the browser drops, and a duplicate property", async () => {
  assert.deepEqual(await reports(".h-a { colour: var(--h-text); }"), ["property-no-unknown"]);
  assert.deepEqual(await reports(".h-a { text-align: centre; }"), ["declaration-property-value-no-unknown"]);
  assert.deepEqual(await reports(".h-a { top: 0; left: 0; top: 1px; }"), ["declaration-block-no-duplicate-properties"]);
});
