// rows.js
// drawRows(svgNode, cfg): one row per condition (neutral or an emotion), one dot per actor on a shared log axis.
// cfg = {
//   axis: { domain: [lo, hi] (values, not logs), ticks: [...], tickText(v), label, ref: value with a reference line or null, refText },
//   rows: [{ label, color, values: [{ id, name, v, doubtful, tip }], right: [first line, second line] }],
//   highlight: actor id or null, onHover(id | null), onPick(id), tip(event, html | null), hideTip()
// }
// Per row: band = middle half of the actors (25th to 75th percentile), thick line = median actor.
// Values outside the domain are drawn as triangles on its edge. The highlighted actor is labeled in every row and
// its dots are joined by a thin line, so one actor can be followed from row to row.
function drawRows(svgNode, cfg) {
  var W = 680, L = 104, R = 170, T = 34, RH = 52, B = 44;
  var rows = cfg.rows, ax = cfg.axis, H = T + Math.max(1, rows.length) * RH + B;
  var svg = d3.select(svgNode).attr("viewBox", [0, 0, W, H]);
  svg.selectAll("*").remove();
  var x = d3.scaleLog().domain(ax.domain).range([L, W - R]);
  var cx = function (v) { return x(Math.max(ax.domain[0], Math.min(ax.domain[1], v))); };
  var outside = function (v) { return v < ax.domain[0] || v > ax.domain[1]; };

  ax.ticks.forEach(function (t) {
    var tx = x(t), isRef = ax.ref != null && Math.abs(t - ax.ref) < 1e-9;
    svg.append("line").attr("x1", tx).attr("x2", tx).attr("y1", T - 8).attr("y2", H - B + 4)
      .attr("stroke", isRef ? "var(--ink)" : "var(--line)").attr("stroke-opacity", isRef ? 0.55 : 1).attr("stroke-width", isRef ? 1.5 : 1);
    svg.append("text").attr("class", "data").attr("x", tx).attr("y", H - B + 18).attr("text-anchor", "middle").text(ax.tickText(t));
  });
  if (ax.ref != null) svg.append("text").attr("class", "ink").attr("x", x(ax.ref)).attr("y", T - 14).attr("text-anchor", "middle").text(ax.refText);
  svg.append("text").attr("x", L).attr("y", T - 14).text("← less");
  svg.append("text").attr("x", W - R).attr("y", T - 14).attr("text-anchor", "end").text("more →");
  svg.append("text").attr("x", (L + W - R) / 2).attr("y", H - 6).attr("text-anchor", "middle").text(ax.label);

  var dots = [];
  rows.forEach(function (row, i) {
    var cy = T + i * RH + RH / 2;
    if (i) svg.append("line").attr("x1", 8).attr("x2", W - 8).attr("y1", cy - RH / 2).attr("y2", cy - RH / 2).attr("stroke", "var(--line)").attr("stroke-opacity", 0.6);
    svg.append("circle").attr("cx", 14).attr("cy", cy).attr("r", 5).attr("fill", row.color);
    svg.append("text").attr("class", "strong").attr("x", L - 12).attr("y", cy + 4).attr("text-anchor", "end").text(row.label);
    var vals = row.values.filter(function (d) { return d.v != null; });
    if (!vals.length) { svg.append("text").attr("x", L + 8).attr("y", cy + 4).text("no data"); return; }
    var sorted = vals.map(function (d) { return d.v; }).sort(d3.ascending);
    var q1 = d3.quantile(sorted, 0.25), q3 = d3.quantile(sorted, 0.75), med = d3.median(sorted);
    svg.append("rect").attr("x", cx(q1)).attr("y", cy - 15).attr("width", Math.max(2, cx(q3) - cx(q1))).attr("height", 30).attr("rx", 4)
      .attr("fill", row.color).attr("fill-opacity", 0.16);
    svg.append("line").attr("x1", cx(med)).attr("x2", cx(med)).attr("y1", cy - 19).attr("y2", cy + 19)
      .attr("stroke", "var(--ink)").attr("stroke-width", 3).attr("stroke-linecap", "round");
    svg.append("text").attr("class", "strong data").attr("x", W - R + 14).attr("y", cy - 2).style("font-size", "13px").text(row.right[0]);
    svg.append("text").attr("x", W - R + 14).attr("y", cy + 13).text(row.right[1]);
    vals.forEach(function (d) {
      dots.push({ id: d.id, name: d.name, v: d.v, doubtful: d.doubtful, tip: d.tip, color: row.color, row: i,
                  cy: cy + (((d.id * 3) % 7) - 3) * 3 });
    });
  });

  var hl = cfg.highlight;
  if (hl != null) {
    var path = dots.filter(function (d) { return d.id === hl; }).sort(function (a, b) { return a.row - b.row; });
    if (path.length > 1) svg.append("polyline").attr("points", path.map(function (d) { return cx(d.v) + "," + d.cy; }).join(" "))
      .attr("fill", "none").attr("stroke", "var(--ink)").attr("stroke-width", 1.2).attr("stroke-dasharray", "3 3").attr("opacity", 0.7);
  }
  var marks = svg.append("g").selectAll("g.dot").data(dots).join("g").attr("class", "dot").style("cursor", "pointer")
    .attr("transform", function (d) { return "translate(" + cx(d.v) + "," + d.cy + ")"; });
  marks.each(function (d) {
    var m = d3.select(this), off = outside(d.v);
    var shape = off ? m.append("path").attr("d", d.v > ax.domain[1] ? "M-5,-6L6,0L-5,6Z" : "M5,-6L-6,0L5,6Z") : m.append("circle").attr("r", 5.5);
    // edge = a darker shade of the dot's own color: light hues (happiness, surprise, contempt) stay visible on white
    shape.attr("fill", d.color).attr("stroke", d.doubtful ? "var(--ink)" : "color-mix(in srgb, " + d.color + " 60%, var(--dot-edge))").attr("stroke-width", 1.5)
      .attr("stroke-dasharray", d.doubtful ? "2 2" : null);
    m.append("text").attr("class", "ink name").attr("x", 9).attr("y", -8).style("font-size", "11px").attr("visibility", "hidden").text(d.name);
  });
  var tipHtml = function (d) { return d.tip + (outside(d.v) ? "<br>(beyond the axis)" : ""); };
  keyboardDots(svgNode, marks, cfg, tipHtml);   // a11y.js: one Tab stop, arrow keys between dots, Enter to keep one highlighted
  marks.on("mouseenter", function (ev, d) { cfg.onHover(d.id); cfg.tip(ev, tipHtml(d)); })
    .on("mousemove", function (ev) { cfg.tip(ev, null); })
    .on("mouseleave", function () { cfg.onHover(null); cfg.hideTip(); })
    .on("click", function (ev, d) { cfg.onPick(d.id); });
  marks.style("opacity", function (d) { return hl == null || d.id === hl ? 1 : 0.22; });
  marks.select("text.name").attr("visibility", function (d) { return d.id === hl ? "visible" : "hidden"; });
  marks.filter(function (d) { return d.id === hl; }).raise().select("circle").attr("r", 7).attr("stroke", "var(--ink)").attr("stroke-width", 2);
  restoreDotFocus(svgNode, marks);
}
