// timeview.js
// initTimeView(tip, hideTip) -> { show(emotionName, partId, color, onReady(T)), hide() }
// "Same words, ten bodies": in one recording all 10 actors read the same text. Each actor's speed over time
// (divided by their own neutral typical speed) is stretched so that the same words line up with the reference reading
// (sophie). The median actor is a thick line and the middle half of the actors a band; the single actors are not drawn
// (ten lines were too busy), except the followed one, chosen in the menu, whose skeleton plays in sync with the playhead.
// Data are loaded only when needed: data/time/time_<emotion>.js and data/time/skel_<emotion>_<actor>.js.
function initTimeView(tip, hideTip) {
  var chart = document.getElementById("time-chart"), skelSvg = document.getElementById("time-skel");
  var wordsEl = document.getElementById("time-words"), clock = document.getElementById("time-clock");
  var playBtn = document.getElementById("time-play"), actorSel = document.getElementById("time-actor");
  var S = { emo: null, part: "hands", color: "var(--ink)", actor: 7, t: 6, timer: null, T: null, skel: null, token: 0, cache: {} };
  var W = 640, H = 300, L = 46, R = 14, TOP = 18, B = 52;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { rej(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function ensureTime(name) {
    return window.VIZ1_TIME && window.VIZ1_TIME[name] ? Promise.resolve() : loadScript("data/time/time_" + name + ".js?v=1");
  }
  function ensureSkel(name, id) {
    var key = name + "_" + id;
    return window.VIZ1_SKEL && window.VIZ1_SKEL[key] ? Promise.resolve() : loadScript("data/time/skel_" + key + ".js?v=1");
  }
  function actorTime(t, anchors, dur) {   // reference time -> followed actor's time (same rule as pipeline/export_web_time.py)
    var last = anchors[anchors.length - 1];
    if (t >= last[0]) return Math.min(dur, last[1] + (t - last[0]));
    for (var i = 1; i < anchors.length; i++) {
      if (t <= anchors[i][0]) {
        var a = anchors[i - 1], b = anchors[i];
        return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]);
      }
    }
    return t;
  }

  // ---------------------------------------------------------------- chart (redrawn when emotion, part or actor change)
  var x, y, playhead, followed;
  function drawChart() {
    var T = S.T, ids = Object.keys(T.actors), n = Math.round(T.duration / T.dt);
    var svg = d3.select(chart).attr("viewBox", [0, 0, W, H]);
    svg.selectAll("*").remove();
    var lg = document.getElementById("time-legend"); lg.textContent = "";
    [["", S.color, "median actor"], ["band", S.color, "middle half of the actors"],
     ["", "var(--ink)", T.actors[S.actor].name + " (followed)"], ["dash", null, "×1 = their typical speed in neutral"]].forEach(function (it) {
      var sp = document.createElement("span"), i = document.createElement("i");
      if (it[0]) i.className = it[0]; if (it[1]) i.style.setProperty("--c", it[1]);
      sp.appendChild(i); sp.appendChild(document.createTextNode(it[2])); lg.appendChild(sp);
    });
    var all = [];
    ids.forEach(function (id) { smoothed(id).forEach(function (v) { if (v != null) all.push(v); }); });
    var YMIN = 0.25, ymax = Math.max(2, Math.min(8, d3.quantile(all.slice().sort(d3.ascending), 0.99) * 1.15));
    x = d3.scaleLinear().domain([0, T.duration]).range([L, W - R]);
    y = d3.scaleLog().domain([YMIN, ymax]).range([H - B, TOP]);
    var med = [], q1 = [], q3 = [];
    for (var k = 0; k < n; k++) {
      var col = ids.map(function (id) { return smoothed(id)[k]; }).filter(function (v) { return v != null; }).sort(d3.ascending);
      med.push(d3.median(col)); q1.push(d3.quantile(col, 0.25)); q3.push(d3.quantile(col, 0.75));
    }
    S.stats = { med: med, q1: q1, q3: q3, n: n };   // also read by frame() for the keyboard description
    var xt = function (k) { return x((k + 0.5) * T.dt); }, cy = function (v) { return y(Math.max(YMIN, Math.min(ymax, v))); };
    [0.25, 0.5, 1, 2, 4, 8].filter(function (g) { return g >= YMIN && g <= ymax; }).forEach(function (g) {
      svg.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(g)).attr("y2", y(g)).attr("stroke", g === 1 ? "var(--ink)" : "var(--line)")
        .attr("stroke-opacity", g === 1 ? 0.5 : 1).attr("stroke-dasharray", g === 1 ? "5 4" : null);
      svg.append("text").attr("class", "data").attr("x", L - 6).attr("y", y(g) + 4).attr("text-anchor", "end").text("×" + g);
    });
    d3.range(10, T.duration, 10).forEach(function (s) {   // no "0 s": it would sit on the y axis labels
      svg.append("text").attr("class", "data").attr("x", x(s)).attr("y", H - B + 16).attr("text-anchor", "middle").text(s + " s");
    });
    svg.append("path").attr("d", d3.area().x(function (d, k) { return xt(k); }).y0(function (d, k) { return cy(q1[k]); }).y1(function (d, k) { return cy(q3[k]); })(med))
      .attr("fill", S.color).attr("fill-opacity", 0.18);
    var line = d3.line().defined(function (v) { return v != null; }).x(function (v, k) { return xt(k); }).y(cy);
    svg.append("path").attr("d", line(med)).attr("fill", "none").attr("stroke", S.color).attr("stroke-width", 3);
    followed = svg.append("path").attr("d", line(smoothed(S.actor))).attr("fill", "none").attr("stroke", "var(--ink)")
      .attr("stroke-width", 1.4).attr("stroke-dasharray", S.actor === "8" ? "4 3" : null);
    // words of the reference reading, as small marks under the axis
    var wy = H - B + 26;
    T.words.forEach(function (w) {
      svg.append("rect").attr("class", "word").attr("x", x(w[0])).attr("y", wy).attr("width", Math.max(1, x(w[1]) - x(w[0]) - 0.5)).attr("height", 8)
        .attr("rx", 1).attr("fill", "var(--mark)").attr("fill-opacity", 0.45);
    });
    svg.append("text").attr("x", L).attr("y", H - 4).text("words of the text (sophie’s reading); other actors are stretched to match");
    playhead = svg.append("line").attr("y1", TOP - 6).attr("y2", wy + 10).attr("stroke", "var(--ink)").attr("stroke-width", 1.5).attr("stroke-opacity", 0.8);
    var hit = svg.append("rect").attr("x", L).attr("y", TOP).attr("width", W - L - R).attr("height", H - B - TOP + 40).attr("fill", "transparent").style("cursor", "pointer");
    function at(ev) { var p = d3.pointer(ev, chart); return Math.max(0, Math.min(T.duration - 0.01, x.invert(p[0]))); }
    hit.on("mousemove", function (ev) {
      var t = at(ev), k = Math.min(n - 1, Math.floor(t / T.dt)), w = wordAt(t), a = T.actors[S.actor];
      tip(ev, "<b>" + t.toFixed(1) + " s</b>" + (w ? " · “" + w[2] + "”" : "") + "<br>median actor ×" + med[k].toFixed(2) +
        "<br>middle half ×" + q1[k].toFixed(2) + "–" + q3[k].toFixed(2) + "<br>" + a.name + " ×" + smoothed(S.actor)[k].toFixed(2));
    }).on("mouseleave", hideTip).on("click", function (ev) { S.t = at(ev); frame(); });   // click = jump to that moment
    frame();
  }
  var SMOOTH = 5;   // extra moving average in the page (0.5 s), on top of the 0.5 s of the export: about 1 s in total
  function smoothed(id) {
    var key = S.emo + '|' + id + '|' + S.part, c = S.cache[key];
    if (c) return c;
    var s = S.T.actors[id].series[S.part], h = Math.floor(SMOOTH / 2), out = [];
    for (var k = 0; k < s.length; k++) { var a = 0, n = 0; for (var j = k - h; j <= k + h; j++) if (j >= 0 && j < s.length && s[j] != null) { a += s[j]; n++; } out.push(n ? a / n : null); }
    return (S.cache[key] = out);
  }
  function wordAt(t) { return S.T.words.find(function (w) { return w[0] <= t && w[1] >= t; }); }

  // ---------------------------------------------------------------- skeleton of the followed actor
  var bones = [], head = null, handDots = [], sc = null;
  function drawSkelBase() {
    var K = S.skel, svg = d3.select(skelSvg);
    svg.selectAll("*").remove();
    var xs = [], ys = [];
    K.frames.forEach(function (f) { for (var i = 0; i < f.length; i += 2) { xs.push(f[i]); ys.push(f[i + 1]); } });
    var xr = Math.max(Math.abs(d3.min(xs)), Math.abs(d3.max(xs))), s = Math.min(85 / xr, 250 / d3.max(ys));
    sc = { px: function (v) { return 100 + v * s; }, py: function (v) { return 280 - v * s; } };
    svg.append("ellipse").attr("cx", 100).attr("cy", 282).attr("rx", 40).attr("ry", 6).attr("fill", "var(--soft)");
    bones = K.joints.map(function (j) {
      if (j[1] < 0) return null;
      var parent = K.joints[j[1]][0], part = bodyPartOfJoint(parent);
      if (parent === "Hips" && j[0] === "Spine") part = "trunk";
      if (j[0] === "Neck") part = "head";
      var on = part === S.part;
      return svg.append("line").attr("stroke", on ? S.color : "var(--idle)").attr("stroke-width", on ? 5 : 3.5).attr("stroke-linecap", "round");
    });
    head = svg.append("circle").attr("r", 10).attr("fill", "var(--surface)").attr("stroke", S.part === "head" ? S.color : "var(--idle)").attr("stroke-width", 3.5);
    handDots = K.joints.map(function (j, i) { return i; }).filter(function (i) { return /Hand$/.test(K.joints[i][0]); })
      .map(function (i) { return { i: i, c: svg.append("circle").attr("r", 4).attr("fill", S.part === "hands" ? S.color : "var(--idle)") }; });
    svg.append("text").attr("class", "ink").attr("x", 100).attr("y", 16).attr("text-anchor", "middle").text(S.T.actors[S.actor].name);
  }
  function frame() {
    if (!S.T) return;
    var a = S.T.actors[S.actor];
    playhead.attr("x1", x(S.t)).attr("x2", x(S.t));
    clock.textContent = S.t.toFixed(1) + " s";
    if (S.stats) {   // the chart is a slider for the keyboard and screen readers (arrow keys move the playhead)
      var k = Math.min(S.stats.n - 1, Math.floor(S.t / S.T.dt)), w = wordAt(S.t), f = smoothed(S.actor)[k];
      chart.setAttribute("aria-valuemax", S.T.duration.toFixed(1));
      chart.setAttribute("aria-valuenow", S.t.toFixed(1));
      chart.setAttribute("aria-valuetext", S.t.toFixed(1) + " s" + (w ? ", “" + w[2] + "”" : "") +
        ", median actor ×" + S.stats.med[k].toFixed(2) + ", middle half ×" + S.stats.q1[k].toFixed(2) + " to ×" + S.stats.q3[k].toFixed(2) +
        (f != null ? ", " + a.name + " ×" + f.toFixed(2) : ""));
    }
    var near = S.T.words.filter(function (w) { return w[1] >= S.t - 1.5 && w[0] <= S.t + 1.5; });
    wordsEl.textContent = "";
    near.forEach(function (w) {
      var on = w[0] <= S.t && w[1] >= S.t, node = document.createElement(on ? "b" : "span");
      node.textContent = w[2]; wordsEl.appendChild(node); wordsEl.appendChild(document.createTextNode(" "));
    });
    if (!S.skel || !sc) return;
    var K = S.skel, ta = actorTime(S.t, a.anchors, a.duration), f = K.frames[Math.min(K.frames.length - 1, Math.round(ta * K.fps))];
    K.joints.forEach(function (j, i) {
      if (!bones[i]) return;
      bones[i].attr("x1", sc.px(f[2 * j[1]])).attr("y1", sc.py(f[2 * j[1] + 1])).attr("x2", sc.px(f[2 * i])).attr("y2", sc.py(f[2 * i + 1]));
    });
    var hi = K.joints.findIndex(function (j) { return j[0] === "Head"; });
    head.attr("cx", sc.px(f[2 * hi])).attr("cy", sc.py(f[2 * hi + 1]) - 4);
    handDots.forEach(function (h) { h.c.attr("cx", sc.px(f[2 * h.i])).attr("cy", sc.py(f[2 * h.i + 1])); });
  }
  function loadActor() {
    var tok = ++S.token;
    followed && followed.attr("d", null);
    drawChart();
    ensureSkel(S.emo, S.actor).then(function () {
      if (tok !== S.token) return;
      S.skel = window.VIZ1_SKEL[S.emo + "_" + S.actor]; drawSkelBase(); frame();
    });
  }

  // ---------------------------------------------------------------- play
  function stop() { if (S.timer) clearInterval(S.timer); S.timer = null; playBtn.textContent = "▶ Play"; }
  playBtn.addEventListener("click", function () {
    if (S.timer) { stop(); return; }
    if (S.t >= S.T.duration - 0.1) S.t = 0;
    playBtn.textContent = "❚❚ Pause";
    S.timer = setInterval(function () {
      S.t += 0.1;
      if (S.t >= S.T.duration - 0.05) { S.t = S.T.duration - 0.05; stop(); }
      frame();
    }, 100);
  });
  actorSel.addEventListener("change", function () { S.actor = actorSel.value; loadActor(); });

  // keyboard: the chart is one Tab stop; arrows move the playhead by 1 s (Shift: 5 s), Page Up/Down by 10 s, Home/End
  chart.setAttribute("tabindex", "0"); chart.setAttribute("role", "slider"); chart.setAttribute("aria-valuemin", "0");
  chart.setAttribute("aria-label", "Moment of the text. Arrow keys move through the recording");
  chart.addEventListener("keydown", function (ev) {
    if (!S.T) return;
    var step = ev.shiftKey ? 5 : 1, end = S.T.duration - 0.05, t = S.t;
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") t += step;
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") t -= step;
    else if (ev.key === "PageUp") t += 10;
    else if (ev.key === "PageDown") t -= 10;
    else if (ev.key === "Home") t = 0;
    else if (ev.key === "End") t = end;
    else return;
    ev.preventDefault();
    S.t = Math.max(0, Math.min(end, t)); frame();
  });

  return {
    show: function (emotionName, partId, color, onReady) {
      var sameEmo = S.emo === emotionName;
      S.emo = emotionName; S.part = partId; S.color = color;
      if (!sameEmo) { stop(); S.T = null; S.skel = null; S.t = 6; }
      var tok = ++S.token;
      ensureTime(emotionName).then(function () {
        if (tok !== S.token) return;
        S.T = window.VIZ1_TIME[emotionName];
        if (!sameEmo || !actorSel.options.length) {
          actorSel.textContent = "";
          Object.keys(S.T.actors).sort(function (p, q) { return S.T.actors[p].name < S.T.actors[q].name ? -1 : 1; }).forEach(function (id) {
            var a = S.T.actors[id];
            actorSel.add(new Option(a.name + " (" + Math.round(100 * a.coverage) + "% of the words)", id));
          });
          if (!S.T.actors[S.actor]) S.actor = String(S.T.ref_actor);
          actorSel.value = String(S.actor); S.actor = actorSel.value;
        }
        loadActor();
        if (onReady) onReady(S.T);
      }, function () {
        d3.select(chart).selectAll("*").remove();
        wordsEl.textContent = "The time data for " + emotionName + " is missing: run pipeline/export_web_time.py.";
      });
    },
    hide: function () { stop(); }
  };
}
