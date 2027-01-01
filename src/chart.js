// The highlight of a chart column. The pointer, a tap, or a key selects a column
// of an .h-chart with the class h-chart-interactive. The legend then shows the
// values of this column, which come from the table .h-chart-data of the chart.
//
// The file is a plain script with no import and no export, because Firefox blocks
// a module on a page that opens from the disk. The function around it keeps its
// names out of the global scope.
(() => {
  const INTERACTIVE = "h-chart-interactive";
  const FOCUS = "h-chart-focus";
  const DIM = "h-chart-dim";
  const BAND_X = "--h-chart-band-x";

  // The chart with a selected column: { figure, at }. At most one chart has one.
  let active = null;

  const figureOf = (target) => (target instanceof Element ? target.closest(`.h-chart.${INTERACTIVE}`) : null);
  const plotOf = (figure) => figure.querySelector(".h-chart-plot");
  // Each row of the table is a column of the chart.
  const rowsOf = (figure) => figure.querySelector(".h-chart-data")?.tBodies[0]?.rows ?? [];
  const textsOf = (row) => [...(row?.cells ?? [])].map((cell) => cell.textContent.trim());

  const showValues = (figure, at) => {
    const [label, ...values] = textsOf(rowsOf(figure)[at]);
    if (label === undefined) return;
    const title = figure.querySelector(".h-chart-legend-title");
    if (title) title.textContent = label;
    figure.querySelectorAll(".h-chart-legend-value").forEach((place, series) => {
      place.textContent = values[series] ?? "";
    });
  };

  const rest = () => {
    if (!active) return;
    const { figure } = active;
    active = null;
    showValues(figure, rowsOf(figure).length - 1);
    figure.classList.remove(FOCUS);
    figure.style.removeProperty(BAND_X);
    for (const element of figure.querySelectorAll(`.${DIM}`)) element.classList.remove(DIM);
    const live = figure.querySelector(".h-chart-live");
    if (live) live.textContent = "";
  };

  // The page can remove the chart or its class at any time.
  const dropStale = () => {
    if (active && !(active.figure.isConnected && active.figure.classList.contains(INTERACTIVE))) rest();
  };

  /** Selects the column `wanted`, or the nearest one. The chart must have a row. */
  const select = (figure, wanted) => {
    const count = rowsOf(figure).length;
    const at = Math.min(count - 1, Math.max(0, wanted));
    if (active?.figure === figure && active.at === at) return at;
    if (active?.figure !== figure) rest();
    const isFirst = !active;
    active = { figure, at };
    showValues(figure, at);

    const plot = plotOf(figure);
    if (plot) {
      figure.style.setProperty(BAND_X, `${(at * plot.width.baseVal.value) / count}px`);
      // The band shows at the first column at once and slides to the next one. The
      // read applies the position before the class turns on the slide.
      const band = plot.querySelector(".h-chart-band");
      if (isFirst && band) void getComputedStyle(band).transform;
      for (const element of plot.querySelectorAll("[data-i]")) element.classList.toggle(DIM, Number(element.dataset.i) !== at);
    }
    figure.classList.add(FOCUS);
    return at;
  };

  const selectAt = ({ target, clientX }) => {
    const figure = figureOf(target);
    const plot = target instanceof Element ? target.closest(".h-chart-plot") : null;
    if (!figure || !plot) return;
    const count = rowsOf(figure).length;
    const { left, width } = plot.getBoundingClientRect();
    if (count > 0 && width > 0) select(figure, Math.floor(((clientX - left) / width) * count));
  };

  /** Scrolls the strip until the column `at` is in view. The value axis covers the left edge of the strip. */
  const scrollToColumn = (figure, at) => {
    const strip = figure.querySelector(".h-chart-strip");
    const plot = plotOf(figure);
    if (!strip || !plot) return;
    const column = plot.width.baseVal.value / rowsOf(figure).length;
    const view = strip.clientWidth - (figure.querySelector(".h-chart-axis")?.width.baseVal.value ?? 0);
    const left = at * column;
    if (left < strip.scrollLeft) strip.scrollLeft = left;
    else if (left + column > strip.scrollLeft + view) strip.scrollLeft = left + column - view;
  };

  const announce = (figure, at) => {
    const live = figure.querySelector(".h-chart-live");
    if (!live) return;
    const [, ...names] = textsOf(figure.querySelector(".h-chart-data").tHead?.rows[0]);
    const [label, ...values] = textsOf(rowsOf(figure)[at]);
    live.textContent = `${label}. ${values.map((value, series) => (names[series] ? `${names[series]}: ${value}` : value)).join(", ")}`;
  };

  const MOVES = {
    ArrowLeft: (at) => at - 1,
    ArrowRight: (at) => at + 1,
    Home: () => 0,
    End: (_at, last) => last,
  };

  // The listeners are on the document, so a chart can enter the page later.
  const listen = (type, handler) =>
    document.addEventListener(type, (event) => {
      dropStale();
      handler(event);
    });

  // A finger that moves scrolls the strip, so a touch selects by a tap only.
  listen("pointermove", (event) => {
    if (event.pointerType !== "touch") selectAt(event);
  });
  listen("click", selectAt);

  // A touch pointer leaves the chart after each tap.
  listen("pointerout", ({ target, relatedTarget, pointerType }) => {
    if (pointerType !== "touch" && active?.figure.contains(target) && !active.figure.contains(relatedTarget)) rest();
  });
  listen("pointerdown", ({ target }) => {
    if (!active?.figure.contains(target)) rest();
  });
  listen("focusout", ({ target, relatedTarget }) => {
    if (active?.figure.contains(target) && !active.figure.contains(relatedTarget)) rest();
  });

  listen("keydown", (event) => {
    const { target: figure, key, ctrlKey, altKey, metaKey } = event;
    // A control inside the chart keeps its keys.
    if (figureOf(figure) !== figure || !Object.hasOwn(MOVES, key) || ctrlKey || altKey || metaKey) return;
    const last = rowsOf(figure).length - 1;
    if (last < 0) return;
    event.preventDefault();
    // At rest, the legend shows the last column, so the first key starts there.
    const at = select(figure, MOVES[key](active?.figure === figure ? active.at : last, last));
    scrollToColumn(figure, at);
    announce(figure, at);
  });
})();
