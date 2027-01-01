// The copy button of a code pane. A click on an .h-code-copy writes the code of its
// .h-code to the clipboard. The button then shows the result for a short time, and
// the line .h-code-live gives it to a screen reader.
//
// The file is a plain script with no import and no export, because Firefox blocks
// a module on a page that opens from the disk. The function around it keeps its
// names out of the global scope.
(() => {
  const RESULT_TIME = 1500;

  // The buttons that show a result now: button -> { content, timer }.
  const results = new Map();

  const restore = (button) => {
    button.replaceChildren(...results.get(button).content);
    button.style.removeProperty("min-width");
    results.delete(button);
  };

  const showResult = (button, text) => {
    const earlier = results.get(button);
    if (earlier) clearTimeout(earlier.timer);
    // The button never gets narrower, so its left edge stays in place.
    else button.style.minWidth = `${button.getBoundingClientRect().width}px`;
    // During an earlier result, the button holds the text of that result.
    const content = earlier?.content ?? [...button.childNodes];
    button.textContent = text;
    results.set(button, { content, timer: setTimeout(restore, RESULT_TIME, button) });
  };

  // A page that is not secure has no clipboard, so the access throws there.
  const write = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return "Copied";
    } catch {
      return "Not copied";
    }
  };

  // The listener is on the document, so a code pane can enter the page later.
  document.addEventListener("click", async ({ target }) => {
    const button = target instanceof Element ? target.closest(".h-code-copy") : null;
    const figure = button?.closest(".h-code");
    const code = figure?.querySelector("pre");
    if (!code) return;
    // A screen reader speaks a changed text only, so the line is empty before
    // each result.
    const live = figure.querySelector(".h-code-live");
    if (live) live.textContent = "";
    const result = await write(code.textContent);
    showResult(button, result);
    if (live) live.textContent = result;
  });
})();
