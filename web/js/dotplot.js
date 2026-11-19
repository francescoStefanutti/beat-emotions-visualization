// dotplot.js
// drawDotPlot(svgNode, cfg): one row per emotion, one dot per actor on a log2 axis of the ratio (×1 = like the baseline).
// cfg = { rows: [{label, values: [{id, name, v, n, doubtful}]}], refLabel, highlight (actor id or null),
//         onHover(actorId | null), onPick(actorId), tip(event, html), hideTip() }
// Per row: gray band = middle half of the actors (25th to 75th percentile), thick line = median actor,
// text on the right = median and how many actors are above ×1. Values beyond the axis are drawn as triangles on its edge.
function drawDotPlot(svgNode, cfg) {
  var LO = -1.5, HI = 1.5, TICKS = [0.5, 0.7, 1, 1.4, 2];
  var W = 680, L = 100, R = 150, T = 30, RH = 50, B = 42;
  var rows = cfg.rows, H = T + Math.max(1, rows.length) * RH + B;
  var svg = d3.select(svgNode).attr("viewBox", [0, 0, W, H]);
  svg.selectAll("*").remove();
  var fmt = function (v) { return "×" + v.toFixed(2); };
  if (!rows.length) {
    svg.append("text").attr("class", "ink").attr("x", W / 2).attr("y", T + 24).attr("text-anchor", "middle").text("Select at least one emotion above.");
    return;
  }
  var x = d3.scaleLinear().domain([LO, HI]).range([L, W - R]);
  var clampX = function (v) { return x(Math.max(LO, Math.min(HI, Math.log2(v)))); };

  TICKS.forEach(function (t) {
    var tx = x(Math.log2(t));
    svg.append("line").attr("x1", tx).attr("x2", tx).attr("y1", T - 8).attr("y2", H - B + 4)
      .attr("stroke", t === 1 ? "var(--ink)" : "var(--line)").attr("stroke-opacity", t === 1 ? 0.55 : 1).attr("stroke-width", t === 1 ? 1.5 : 1);
    svg.append("text").attr("class", "data").attr("x", tx).attr("y", H - B + 18).attr("text-anchor", "middle").text("×" + t);
  });
  svg.append("text").attr("class", "ink").attr("x", x(0)).attr("y", T - 14).attr("text-anchor", "middle").text("×1 = like " + cfg.refLabel);
  svg.append("text").attr("x", x(LO)).attr("y", T - 14).text("← less");
  svg.append("text").attr("x", x(HI)).attr("y", T - 14).attr("text-anchor", "end").text("more →");
  svg.append("text").attr("x", (L + W - R) / 2).attr("y", H - 6).attr("text-anchor", "middle").text("ratio with " + cfg.refLabel + " (log scale)");

  var dots = [];
  rows.forEach(function (row, i) {
    var cy = T + i * RH + RH / 2;
    svg.append("text").attr("class", "strong").attr("x", L - 12).attr("y", cy + 4).attr("text-anchor", "end").text(row.label);
    if (i) svg.append("line").attr("x1", 8).attr("x2", W - 8).attr("y1", cy - RH / 2).attr("y2", cy - RH / 2).attr("stroke", "var(--line)").attr("stroke-opacity", 0.6);
    var vals = row.values.filter(function (d) { return d.v != null; });
    if (!vals.length) { svg.append("text").attr("x", x(0) + 8).attr("y", cy + 4).text("no data"); return; }
    var sorted = vals.map(function (d) { return d.v; }).sort(d3.ascending);
    var q1 = d3.quantile(sorted, 0.25), q3 = d3.quantile(sorted, 0.75), med = d3.median(sorted);
    var above = sorted.filter(function (v) { return v > 1; }).length;
    svg.append("rect").attr("x", clampX(q1)).attr("y", cy - 14).attr("width", Math.max(2, clampX(q3) - clampX(q1))).attr("height", 28)
      .attr("rx", 4).attr("fill", "var(--band)");
    svg.append("line").attr("x1", clampX(med)).attr("x2", clampX(med)).attr("y1", cy - 18).attr("y2", cy + 18)
      .attr("stroke", "var(--ink)").attr("stroke-width", 3).attr("stroke-linecap", "round");
    svg.append("text").attr("class", "strong data").attr("x", W - R + 14).attr("y", cy - 2).style("font-size", "13px").text(fmt(med));
    svg.append("text").attr("x", W - R + 14).attr("y", cy + 13).text(above + " of " + vals.length + " actors above ×1");
    vals.forEach(function (d) {
      dots.push({ id: d.id, name: d.name, v: d.v, n: d.n, doubtful: d.doubtful, row: row.label, cy: cy + (((d.id * 7) % 5) - 2) * 4.5 });
    });
  });

  var g = svg.append("g");
  var marks = g.selectAll("g.dot").data(dots).join("g").attr("class", "dot").style("cursor", "pointer")
    .attr("transform", function (d) { return "translate(" + clampX(d.v) + "," + d.cy + ")"; });
  marks.each(function (d) {
    var m = d3.select(this), off = Math.abs(Math.log2(d.v)) > HI;
    var col = d.v > 1 ? "var(--up)" : "var(--down)";
    var shape = off ? m.append("path").attr("d", d.v > 1 ? "M-5,-6L6,0L-5,6Z" : "M5,-6L-6,0L5,6Z") : m.append("circle").attr("r", 5.5);
    shape.attr("fill", col).attr("stroke", d.doubtful ? "var(--ink)" : "var(--surface)").attr("stroke-width", 1.5)
      .attr("stroke-dasharray", d.doubtful ? "2 2" : null);
    m.append("text").attr("class", "ink name").attr("x", 9).attr("y", -7).style("font-size", "11px").attr("visibility", "hidden").text(d.name);
  });
  var tipHtml = function (d) {
    return "<b>" + d.name + "</b> · " + d.row + "<br>" + fmt(d.v) + " compared with " + cfg.refLabel +
      (d.n ? "<br>" + d.n + " recordings" : "") + (Math.abs(Math.log2(d.v)) > HI ? "<br>(beyond the axis)" : "") +
      (d.doubtful ? "<br>noisier skeleton tracking" : "");
  };
  keyboardDots(svgNode, marks, cfg, tipHtml);   // a11y.js: one Tab stop, arrow keys between dots, Enter to keep one highlighted
  marks.on("mouseenter", function (ev, d) { cfg.onHover(d.id); cfg.tip(ev, tipHtml(d)); })
    .on("mousemove", function (ev, d) { cfg.tip(ev, null); })
    .on("mouseleave", function () { cfg.onHover(null); cfg.hideTip(); })
    .on("click", function (ev, d) { cfg.onPick(d.id); });

  // highlight: one actor's dots stand out in every row, with the name
  var hl = cfg.highlight;
  marks.style("opacity", function (d) { return hl == null || d.id === hl ? 1 : 0.22; });
  marks.select("text.name").attr("visibility", function (d) { return d.id === hl ? "visible" : "hidden"; });
  marks.filter(function (d) { return d.id === hl; }).raise().select("circle").attr("r", 7).attr("stroke", "var(--ink)").attr("stroke-width", 2);
  restoreDotFocus(svgNode, marks);
}
