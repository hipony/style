// The rules that keep a component easy to override, and that find a typo
// which the browser would drop.

// `:where(...)` with up to four levels of parentheses in it. The rule below does
// not see an element name after a deeper one.
const nested = (level) => (level === 0 ? "[^()]*" : `(?:[^()]|\\(${nested(level - 1)}\\))*`);
const WHERE = `:where\\(${nested(4)}\\)`;

// An element name outside :where(). `selector-max-specificity` cannot find
// it, because one class plus one element weighs as much as one class plus one
// pseudo-element.
const ELEMENT_OUTSIDE_WHERE = new RegExp(`^(?:${WHERE}|(?!:where\\()[\\s\\S])*?(?:^|[\\s>+~(,])[a-z]`, "i");

// The exclusion of the blocks that keep the style of the browser. CSS cannot
// share a selector, so each rule holds a copy. This finds a copy that differs.
const OTHER_EXCLUSION =
  /^\.h-prose [\s\S]*:not\((?!\.h-prose :is\(li, blockquote, \.h-callout\) \*\))(?:[^()]|\([^()]*\))* \*\)/;

export default {
  rules: {
    "selector-max-specificity": "0,1,1",
    "selector-disallowed-list": [[ELEMENT_OUTSIDE_WHERE, OTHER_EXCLUSION], { splitList: true, ignore: ["keyframe-selectors"] }],
    "property-no-unknown": true,
    "declaration-property-value-no-unknown": true,
    "declaration-block-no-duplicate-properties": true,
  },
  overrides: [
    {
      // T3 Code writes this markup, so the rules must match its elements and
      // outweigh its own style. The build declares the custom properties.
      files: ["src/t3code/*.css"],
      rules: { "selector-max-specificity": null, "selector-disallowed-list": null, "property-disallowed-list": ["/^--/"] },
    },
  ],
};
