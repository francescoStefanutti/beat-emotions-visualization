// silhouette.js
// drawSilhouette(svg, pose, values, o): scheletro in vista frontale (x, y), ogni osso colorato in base al valore
// del gruppo del giunto "figlio". values = {gruppo: {median, n, above}} (da computeMatrix);
// o = {groups, label(gruppo) -> testo, dom (numero o funzione del gruppo), onHover(ev, gruppo, valore), onLeave(), onClick(gruppo)}.
// Colore: arancio = valore sopra 1, blu = sotto, grigio = quasi uguale o senza dato; l'intensita' cresce con |log2(valore)| / dom.
// Il bacino (giunto Hips) non ha un osso: e' un cerchio; le gambe sono le ossa sotto il bacino.
function drawSilhouette(svg, pose, values, o) {
  var W = 470, H = 420, LX = 170;   // colonna dell'elenco a sinistra, figura a destra
  var xs = pose.joints.map(function (j) { return j.xyz[0]; }), ys = pose.joints.map(function (j) { return j.xyz[1]; });
  var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
  var s = Math.min((W - LX - 30) / (x1 - x0), (H - 30) / (y1 - y0));
  var px = function (v) { return LX + (W - LX) / 2 + (v - (x0 + x1) / 2) * s; };
  var py = function (v) { return H - 15 - (v - y0) * s; };
  var WIDTH = { dita: 1.3, tronco: 7, gambe: 6, testa: 5, spalle: 5, braccia: 5, avambracci: 4.5, polsi: 3 };
  var domOf = function (g) { return typeof o.dom === "function" ? o.dom(g) : o.dom; };
  function paint(g) {
    var v = values[g];
    if (!v || v.median == null) return { c: "var(--muted)", o: 0.35 };
    var lr = Math.log2(v.median);
    if (Math.abs(lr) < 0.02) return { c: "var(--muted)", o: 0.6 };
    return { c: lr > 0 ? "var(--orange)" : "var(--blue)", o: 0.3 + 0.7 * Math.min(1, Math.abs(lr) / domOf(g)) };
  }
  function bind(sel, g) {
    sel.style("cursor", "pointer")
      .on("mousemove", function (ev) { o.onHover(ev, g, values[g]); })
      .on("mouseleave", function () { o.onLeave(); })
      .on("click", function () { o.onClick(g); });
  }
  svg.attr("width", W).attr("height", H).attr("viewBox", [0, 0, W, H]);
  svg.selectAll("*").remove();
  pose.joints.forEach(function (j) {          // ossa: dal giunto padre al giunto
    if (j.parent < 0) return;
    var p = pose.joints[j.parent], k = paint(j.group);
    bind(svg.append("line").attr("x1", px(p.xyz[0])).attr("y1", py(p.xyz[1])).attr("x2", px(j.xyz[0])).attr("y2", py(j.xyz[1]))
      .attr("stroke", k.c).attr("stroke-opacity", k.o).attr("stroke-width", WIDTH[j.group] || 3).attr("stroke-linecap", "round"), j.group);
  });
  pose.joints.forEach(function (j) {          // cerchi: testa, bacino, spalle e polsi (bacino e spalle non hanno un osso visibile)
    var g = j.name === "Hips" ? "bacino" : j.group;
    var r = j.name === "Head" ? 10 : (g === "bacino" ? 7 : (g === "spalle" ? 5 : (g === "polsi" ? 4.5 : 0)));
    if (!r) return;
    var k = paint(g);
    bind(svg.append("circle").attr("cx", px(j.xyz[0])).attr("cy", py(j.xyz[1])).attr("r", r)
      .attr("fill", k.c).attr("fill-opacity", k.o).attr("stroke", "var(--muted)").attr("stroke-width", 0.5), g);
  });
  o.groups.forEach(function (g, i) {          // elenco a sinistra: gruppo, valore, speaker sopra 1
    var v = values[g], k = paint(g), row = svg.append("g").attr("transform", "translate(8," + (30 + i * 36) + ")");
    row.append("rect").attr("width", 14).attr("height", 14).attr("rx", 3).attr("fill", k.c).attr("fill-opacity", k.o).attr("stroke", "var(--muted)").attr("stroke-width", 0.5);
    row.append("text").attr("x", 22).attr("y", 11).text(o.label ? o.label(g) : g);
    row.append("text").attr("class", "muted").attr("x", 22).attr("y", 25).style("font-size", "10px")
      .text(v && v.median != null ? "×" + v.median.toFixed(2).replace(".", ",") + " · " + v.above + "/" + v.n + " sopra ×1" : "n/d");
    bind(row.append("rect").attr("width", LX - 12).attr("height", 32).attr("y", -2).attr("fill", "transparent"), g);
  });
}