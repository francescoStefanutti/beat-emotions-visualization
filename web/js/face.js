// face.js
// initFace(svgNode, onSelect) -> setSelected(zoneId)
// A simple front face drawn by hand, with 6 clickable zones (brows, eyes, cheeks, nose, mouth, jaw).
// It is only a picker: shapes are not drawn from the data.
function initFace(svgNode, onSelect) {
  var svg = d3.select(svgNode);
  svg.selectAll("*").remove();
  svg.append("ellipse").attr("class", "face-outline").attr("cx", 120).attr("cy", 150).attr("rx", 96).attr("ry", 128);
  var LABEL = { brows: "Brows", eyes: "Eyes", cheeks: "Cheeks", nose: "Nose", mouth: "Mouth", jaw: "Jaw" };
  function zone(id) {
    var g = svg.append("g").attr("class", "zone").attr("data-zone", id).on("click", function () { onSelect(id); });
    g.append("title").text(LABEL[id]);
    return g;
  }
  var jaw = zone("jaw");
  jaw.append("path").attr("class", "hit").attr("d", "M58,222 Q120,300 182,222 L170,214 Q120,276 70,214 Z");
  jaw.append("path").attr("class", "line").attr("d", "M66,226 Q120,292 174,226");
  var cheeks = zone("cheeks");
  [[72, 172], [168, 172]].forEach(function (c) { cheeks.append("circle").attr("class", "shape").attr("cx", c[0]).attr("cy", c[1]).attr("r", 21); });
  var brows = zone("brows");
  [["M56,98 Q82,80 108,92", "M50,100 L114,88 L114,102 L50,110 Z"], ["M132,92 Q158,80 184,98", "M126,88 L190,100 L190,110 L126,102 Z"]].forEach(function (b) {
    brows.append("path").attr("class", "hit").attr("d", b[1]);
    brows.append("path").attr("class", "line").attr("d", b[0]);
  });
  var eyes = zone("eyes");
  [82, 158].forEach(function (cx) {
    eyes.append("path").attr("class", "shape").attr("d", "M" + (cx - 22) + ",122 Q" + cx + ",106 " + (cx + 22) + ",122 Q" + cx + ",136 " + (cx - 22) + ",122 Z");
    eyes.append("circle").attr("cx", cx).attr("cy", 122).attr("r", 5).attr("fill", "var(--muted)").attr("pointer-events", "none");
  });
  var nose = zone("nose");
  nose.append("path").attr("class", "shape").attr("d", "M118,118 Q114,150 104,170 Q112,182 120,180 Q128,182 136,170 Q126,150 122,118 Z");
  var mouth = zone("mouth");
  mouth.append("path").attr("class", "shape").attr("d", "M84,212 Q102,200 120,206 Q138,200 156,212 Q138,232 120,232 Q102,232 84,212 Z");
  mouth.append("path").attr("d", "M86,212 Q120,218 154,212").attr("fill", "none").attr("stroke", "var(--muted)").attr("stroke-width", 1.5).attr("pointer-events", "none");
  return function setSelected(zoneId) {
    svg.selectAll("g.zone").classed("on", function () { return this.getAttribute("data-zone") === zoneId; });
  };
}
