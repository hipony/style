// The theme of the page. The script sets the attribute data-theme on <html> to
// the stored choice. A click on an .h-theme-toggle switches the theme and stores
// the new choice. Without a choice, the attribute is absent and the page follows
// the system.
//
// The script also runs as a plain script in <head>, because it has no import and
// no export. There, it applies the choice before the first paint. The function
// around it keeps its names out of the global scope.
(() => {
  const KEY = "theme";
  const root = document.documentElement;
  const isTheme = (value) => value === "light" || value === "dark";

  // The access to a blocked storage throws. The toggle works without it.
  const applyStored = () => {
    try {
      const stored = localStorage.getItem(KEY);
      if (isTheme(stored)) root.dataset.theme = stored;
    } catch {}
  };
  applyStored();

  // The Back button can restore a page without a new run of its scripts. The
  // reader can have made another choice since then.
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) applyStored();
  });

  const shownTheme = () => {
    if (isTheme(root.dataset.theme)) return root.dataset.theme;
    return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  };

  // The listener is on the document, so a toggle can enter the page later.
  document.addEventListener("click", ({ target }) => {
    if (!(target instanceof Element) || !target.closest(".h-theme-toggle")) return;
    const theme = shownTheme() === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    try {
      localStorage.setItem(KEY, theme);
    } catch {}
  });
})();
