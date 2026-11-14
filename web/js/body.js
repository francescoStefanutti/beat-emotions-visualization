// body.js
// initSkeleton(svgNode, onSelect) -> setSelected(partId)
// Draws the average pose of BEAT_POSE (pose.js) seen from the front and makes the 5 body parts clickable.
// Each bone belongs to the part of the joint it starts from (the upper arm starts at the shoulder joint, so it is "arms"),
// except the first spine bone (trunk) and the neck bone (head). Head, hands and pelvis also get a circle.
function bodyPartOfJoint(name) {
  if (name === "Hips") return "legs";
  if (/^Spine/.test(name)) return "trunk";
  if (/^(Neck|Head)/.test(name)) return "head";
  if (/Shoulder$/.test(name)) return "trunk";
  if (/(Arm|ForeArm)$/.test(name)) return "arms";
  if (/Hand/.test(name)) return "hands";
  return "legs";
}

function initSkeleton(svgNode, onSelect) {
  var J = BEAT_POSE.joints, W = 220, H = 330, M = 18;
  var xs = J.map(function (j) { return j.xyz[0]; }), ys = J.map(function (j) { return j.xyz[1]; });
  var x0 = d3.min(xs), x1 = d3.max(xs), y0 = d3.min(ys), y1 = d3.max(ys);
  var s = Math.min((W - 2 * M) / (x1 - x0), (H - 2 * M - 10) / (y1 - y0));
  var px = function (v) { return W / 2 + (v - (x0 + x1) / 2) * s; }, py = function (v) { return H - M - (v - y0) * s; };
  var WIDTH = { head: 7, trunk: 10, arms: 7, hands: 2.2, legs: 8 };
  var svg = d3.select(svgNode);
  svg.selectAll("*").remove();
  var groups = {};
  ["legs", "trunk", "arms", "head", "hands"].forEach(function (p) {
    groups[p] = svg.append("g").attr("class", "part").attr("data-part", p).on("click", function () { onSelect(p); });
    groups[p].append("title").text({ head: "Head", trunk: "Trunk", arms: "Arms", hands: "Hands", legs: "Legs and pelvis" }[p]);
  });
  J.forEach(function (j) {
    if (j.parent < 0) return;
    var p = J[j.parent], part = bodyPartOfJoint(p.name);
    if (p.name === "Hips" && j.name === "Spine") part = "trunk";
    if (j.name === "Neck") part = "head";
    var a = [px(p.xyz[0]), py(p.xyz[1])], b = [px(j.xyz[0]), py(j.xyz[1])];
    groups[part].append("line").attr("class", "hit").attr("x1", a[0]).attr("y1", a[1]).attr("x2", b[0]).attr("y2", b[1]).attr("stroke-width", 18);
    groups[part].append("line").attr("class", "bone").attr("x1", a[0]).attr("y1", a[1]).attr("x2", b[0]).attr("y2", b[1]).attr("stroke-width", WIDTH[part]);
  });
  function joint(name) { return J.find(function (j) { return j.name === name; }); }
  var head = joint("Head");
  groups.head.append("circle").attr("class", "blob fillable").attr("cx", px(head.xyz[0])).attr("cy", py(head.xyz[1]) - 8).attr("r", 16);
  ["RightHand", "LeftHand"].forEach(function (n) {
    var h = joint(n);
    groups.hands.append("circle").attr("class", "hit").attr("cx", px(h.xyz[0]) + (n === "RightHand" ? -4 : 4)).attr("cy", py(h.xyz[1])).attr("r", 16);
    groups.hands.append("circle").attr("class", "blob fillable").attr("cx", px(h.xyz[0])).attr("cy", py(h.xyz[1])).attr("r", 6);
  });
  var hips = joint("Hips");
  groups.legs.append("circle").attr("class", "blob fillable").attr("cx", px(hips.xyz[0])).attr("cy", py(hips.xyz[1])).attr("r", 8);
  return function setSelected(partId) {
    svg.selectAll("g.part").classed("on", function () { return this.getAttribute("data-part") === partId; });
  };
}
