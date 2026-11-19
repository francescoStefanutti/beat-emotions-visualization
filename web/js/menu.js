// menu.js
// initMenu(container, onPick) -> { start(), stop() }
// The "character select" screen: one card per emotion with a skeleton that loops 6 seconds of a real recording of the
// same actor (data: VIZ1_DATA.menu, front view, 15 poses per second). All skeletons share one scale, so their movement
// can be compared. The loops start as soon as the menu is shown; the button pauses and restarts them.
function initMenu(container, onPick) {
  var D = window.VIZ1_DATA, M = D.menu, W = 120, H = 210, P = 8;
  var all = [];
  D.emotions.forEach(function (e) { M.loops[e.code].frames.forEach(function (f) { all.push(f); }); });
  var xs = [], ys = [];
  all.forEach(function (f) { for (var i = 0; i < f.length; i += 2) { xs.push(f[i]); ys.push(f[i + 1]); } });
  var xr = Math.max(Math.abs(d3.min(xs)), Math.abs(d3.max(xs))), y1 = d3.max(ys);
  var s = Math.min((W / 2 - P) / xr, (H - 2 * P - 8) / y1);
  var px = function (v) { return W / 2 + v * s; }, py = function (v) { return H - P - 6 - v * s; };
  var figures = [];

  D.emotions.forEach(function (e) {
    var loop = M.loops[e.code], J = loop.joints;
    var card = document.createElement("button");
    card.type = "button"; card.className = "card"; card.style.setProperty("--c", "var(--s-" + e.name + ")");
    card.setAttribute("aria-label", e.name + ": open");
    card.addEventListener("click", function () { onPick(e.code); });
    var svg = d3.select(card).append("svg").attr("viewBox", [0, 0, W, H]).attr("aria-hidden", "true");
    svg.append("ellipse").attr("class", "floor").attr("cx", W / 2).attr("cy", py(0) + 2).attr("rx", 34).attr("ry", 5);
    var bones = J.map(function (j) {
      if (j[1] < 0) return null;
      return svg.append("line").attr("stroke", "var(--c)").attr("stroke-width", /Hand$/.test(j[0]) ? 2.5 : 3.5).attr("stroke-linecap", "round");
    });
    var hi = J.findIndex(function (j) { return j[0] === "Head"; });
    var head = svg.append("circle").attr("r", 8.5).attr("fill", "#0e1117").attr("stroke", "var(--c)").attr("stroke-width", 3);
    var hands = J.map(function (j, i) { return i; }).filter(function (i) { return /Hand$/.test(J[i][0]); });
    var handDots = hands.map(function () { return svg.append("circle").attr("r", 3.2).attr("fill", "var(--c)"); });
    var bar = document.createElement("span"); bar.className = "bar";
    var nm = document.createElement("span"); nm.className = "name"; nm.textContent = e.name;
    var meta = document.createElement("span"); meta.className = "meta"; meta.textContent = "recording " + loop.seq;
    card.appendChild(bar); card.appendChild(nm); card.appendChild(meta);
    container.appendChild(card);
    figures.push({ frames: loop.frames, J: J, bones: bones, head: head, hi: hi, hands: hands, handDots: handDots });
  });

  function pose(fig, k) {
    var f = fig.frames[k];
    fig.J.forEach(function (j, i) {
      var b = fig.bones[i];
      if (!b) return;
      b.attr("x1", px(f[2 * j[1]])).attr("y1", py(f[2 * j[1] + 1])).attr("x2", px(f[2 * i])).attr("y2", py(f[2 * i + 1]));
    });
    fig.head.attr("cx", px(f[2 * fig.hi])).attr("cy", py(f[2 * fig.hi + 1]) - 3);
    fig.hands.forEach(function (h, n) { fig.handDots[n].attr("cx", px(f[2 * h])).attr("cy", py(f[2 * h + 1])); });
  }
  figures.forEach(function (fig) { pose(fig, 0); });
  document.getElementById("stage-note").textContent = "Every skeleton is the same actor (" + M.name + ") in a real recording of that emotion: " +
    "6 typical seconds, played in a loop, all at the same scale.";
  var playBtn = document.getElementById("stage-play");

  var timer = null, k = 0;   // 15 poses per second, like the data: a simple timer is enough
  function tick() { k++; figures.forEach(function (fig) { pose(fig, k % fig.frames.length); }); }
  function play() { if (timer == null) timer = setInterval(tick, 1000 / M.loops[D.emotions[0].code].fps); playBtn.textContent = "❚❚ Pause"; }
  function pause() { if (timer != null) clearInterval(timer); timer = null; playBtn.textContent = "▶ Play"; }
  // autoplay as soon as the site opens, always (requested by the group); the Pause button stops it
  var wanted = true;
  playBtn.addEventListener("click", function () { wanted = timer == null; if (wanted) play(); else pause(); });
  return {
    start: function () { if (wanted) play(); else pause(); },
    stop: function () { var w = wanted; pause(); wanted = w; }
  };
}
