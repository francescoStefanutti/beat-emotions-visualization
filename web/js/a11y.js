// a11y.js
// Helpers shared by the charts so they work with the keyboard and screen readers, not only with the mouse.
//   plainText(html)  tooltip HTML -> one line of plain text (for aria-label)
//   tipPoint(ev)     where to put the tooltip: the mouse, or next to the focused mark when the keyboard is used
//   keyboardDots(svgNode, marks, cfg, tipHtml)
//                    the actor dots of a chart are one Tab stop; inside it the arrow keys move between dots
//                    (left/right: the next actor in the same row, up/down: the same actor in the row above/below).
//                    Focus = hover (highlight + tooltip), Enter or Space = click (keep the actor highlighted),
//                    Escape = leave the highlight.
//   restoreDotFocus(svgNode, marks)
//                    restore focus after a data change removes a focused mark. Hover keeps the same DOM nodes.
function plainText(html) {
  return html.replace(/<br\s*\/?>/g, ", ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function tipPoint(ev) {
  if (ev && ev.clientX != null) return [ev.clientX, ev.clientY];
  var r = ev.target.getBoundingClientRect();
  return [r.right, r.top + r.height / 2];
}

function dotKey(d) { return d.id + "|" + d.row; }

function keyboardDots(svgNode, marks, cfg, tipHtml) {
  var data = marks.data(), rowsOrder = [];
  data.forEach(function (d) { if (rowsOrder.indexOf(d.row) < 0) rowsOrder.push(d.row); });
  var current = svgNode.__focusKey != null && data.some(function (d) { return dotKey(d) === svgNode.__focusKey; })
    ? svgNode.__focusKey : (data.length ? dotKey(data.slice().sort(function (a, b) {
        return rowsOrder.indexOf(a.row) - rowsOrder.indexOf(b.row) || a.v - b.v; })[0]) : null);
  function move(d, dx, dy) {
    var target = null;
    if (dx) {
      var row = data.filter(function (e) { return e.row === d.row; }).sort(function (a, b) { return a.v - b.v; });
      target = row[Math.max(0, Math.min(row.length - 1, row.indexOf(d) + dx))];
    } else {
      var r = rowsOrder[Math.max(0, Math.min(rowsOrder.length - 1, rowsOrder.indexOf(d.row) + dy))];
      target = data.find(function (e) { return e.row === r && e.id === d.id; }) || d;
    }
    if (!target || target === d) return;
    var el = marks.filter(function (e) { return e === target; }).node();
    if (el) el.focus({ preventScroll: true });
  }
  marks.attr("tabindex", function (d) { return dotKey(d) === current ? 0 : -1; }).attr("role", "button")
    .attr("aria-label", function (d) { return plainText(tipHtml(d)) + ". Arrow keys: other actors and rows; Enter: keep highlighted."; })
    .on("mousedown", function (ev) { ev.preventDefault(); })   // the mouse does not move the focus: hover handles it
    .on("focus", function (ev, d) {
      svgNode.__focusKey = dotKey(d);
      marks.attr('tabindex', function (m) { return dotKey(m) === svgNode.__focusKey ? 0 : -1; });
      if (d.id !== cfg.highlight) cfg.onHover(d.id);   // updates emphasis; persistent dots keep their focus
      else cfg.tip(ev, tipHtml(d));
    })
    .on("blur", function () {
      setTimeout(function () {   // allow focus to move to another dot before clearing the highlight
        if (svgNode.contains(document.activeElement) || svgNode.__focusKey == null) return;
        svgNode.__focusKey = null; cfg.hideTip(); cfg.onHover(null);
      }, 0);
    })
    .on("keydown", function (ev, d) {
      var k = ev.key;
      if (k === "Enter" || k === " ") { ev.preventDefault(); cfg.onPick(d.id); }
      else if (k === "ArrowRight" || k === "ArrowLeft") { ev.preventDefault(); move(d, k === "ArrowRight" ? 1 : -1, 0); }
      else if (k === "ArrowDown" || k === "ArrowUp") { ev.preventDefault(); move(d, 0, k === "ArrowDown" ? 1 : -1); }
      else if (k === "Escape") { svgNode.__focusKey = null; ev.target.blur(); cfg.hideTip(); if (cfg.onClear) cfg.onClear(); else cfg.onHover(null); }
    });
}

function restoreDotFocus(svgNode, marks) {
  var k = svgNode.__focusKey;
  if (k == null || svgNode.contains(document.activeElement)) return;
  if (document.activeElement && document.activeElement !== document.body) return;   // the user went somewhere else
  var el = marks.filter(function (d) { return dotKey(d) === k; }).node();
  if (el) el.focus({ preventScroll: true });
}
