// The specimen page shows this page in a frame and sends its theme to it.
addEventListener("message", ({ data }) => {
  if (data?.theme === "light" || data?.theme === "dark") document.documentElement.dataset.theme = data.theme;
});
