// The moving fill of the steps. The page marks a step of an .h-steps with
// aria-current="step". This script writes the place of that step to the list, and
// steps.css draws the fill there, as one pane that moves to the next step.
//
// The script exists because CSS alone, with anchor positioning, moves the pane with no
// motion in Firefox.
//
// The file is a plain script with no import and no export, because Firefox blocks
// a module on a page that opens from the disk. The function around it keeps its
// names out of the global scope.
(() => {
  /**
   * Puts the pane of `list` on its current step, or removes it. The pane moves only
   * when `moves` is set and a pane is there already.
   */
  const place = (list, moves) => {
    const step = [...list.children].find((item) => item.getAttribute("aria-current") === "step");
    // A list in a hidden part of the page has no size. It gets its pane when it shows.
    if (!step?.offsetWidth) {
      delete list.dataset.stepsPane;
      return;
    }
    // A transform on the page, for example the scale of a deck, does not change these values.
    const places = { x: step.offsetLeft, y: step.offsetTop, width: step.offsetWidth, height: step.offsetHeight };
    const changes = Object.entries(places)
      .map(([name, value]) => [`--h-steps-${name}`, `${value}px`])
      .filter(([name, value]) => list.style.getPropertyValue(name) !== value);
    const isShown = "stepsPane" in list.dataset;
    // A pane on its way to this place goes on.
    if (isShown && changes.length === 0) return;
    for (const [name, value] of changes) list.style.setProperty(name, value);
    list.dataset.stepsPane = moves && isShown ? "moving" : "still";
  };

  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) place(target, false);
  });
  const watch = (list) => {
    place(list, false);
    sizes.observe(list);
  };

  const marks = new MutationObserver((records) => {
    // A change of the mark has two records, one for each step.
    const marked = new Set();
    for (const { type, target, addedNodes } of records) {
      if (type === "attributes") {
        if (target.parentElement?.matches(".h-steps")) marked.add(target.parentElement);
        continue;
      }
      if (target instanceof Element && target.matches(".h-steps")) place(target, false);
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(".h-steps")) watch(node);
        node.querySelectorAll(".h-steps").forEach(watch);
      }
    }
    for (const list of marked) place(list, true);
  });

  // The page can read its own markup before this point, without the attributes of the script.
  const start = () => {
    document.querySelectorAll(".h-steps").forEach(watch);
    marks.observe(document, { attributeFilter: ["aria-current"], childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
