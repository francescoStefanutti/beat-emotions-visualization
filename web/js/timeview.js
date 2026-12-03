// timeview.js
// initTimeView(tip, hideTip) -> { show(emotionName, partId, color, onReady(T)), hide() }
// "Same words, ten bodies": in one recording all 10 actors read the same text. Each actor's speed over time
// (divided by their own average speed in neutral) is stretched so that the same words line up with the reference reading
// (sophie). The median actor is a thick line and the middle half of the actors a band; the single actors are not drawn
// (ten lines were too busy), except the followed one, chosen in the menu, whose skeleton plays in sync with the playhead.
// Data are loaded only when needed: data/time/time_<emotion>.js and data/time/skel_<emotion>_<actor>.js.
function initTimeView(tip, hideTip) {
  var chart = document.getElementById("time-chart"), skelSvg = document.getElementById("time-skel");
  var wordsEl = document.getElementById("time-words"), clock = document.getElementById("time-clock");
  var playBtn = document.getElementById("time-play"), actorSel = document.getElementById("time-actor");
  var startInput = document.getElementById('time-start'), endInput = document.getElementById('time-end');
  var overview = document.getElementById('time-overview'), overviewHead;
  var roomSvg = document.getElementById('time-room'), room = null;
  var voiceSvg = document.getElementById('time-voice'), voiceRefSel = document.getElementById('time-voice-ref'), voiceHead = null;
  var S = { emo: null, part: "hands", color: "var(--ink)", actor: 7, t: 6, timer: null, T: null, skel: null, token: 0, cache: {}, window:null,
            mode: "body", move: null, measure: "movement", baseline: "neutral", FT: null, VT: null, voiceRef: "others" };
  var W = 640, H = 294, L = 46, R = 14, TOP = 32, B = 30;

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { rej(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  function ensureTime(name) {
    return window.VIZ1_TIME && window.VIZ1_TIME[name] ? Promise.resolve() : loadScript("data/time/time_" + name + ".js?v=2");
  }
  function ensureSkel(name, id) {
    var key = name + "_" + id;
    return window.VIZ1_SKEL && window.VIZ1_SKEL[key] ? Promise.resolve() : loadScript("data/time/skel_" + key + ".js?v=2");
  }
  function ensureVoice(name) {
    return window.VIZ1_VOICE_TIME && window.VIZ1_VOICE_TIME[name] ? Promise.resolve() : loadScript("data/time/voice_" + name + ".js?v=1");
  }
  function ensureFace(name) {
    return window.VIZ1_FACE_TIME && window.VIZ1_FACE_TIME[name] ? Promise.resolve() : loadScript("data/time/face_" + name + ".js?v=1");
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
    var refName = S.mode === "face" && S.baseline === "others" ? "other emotions" : "neutral";
    var voiceRef = S.voiceRef === "neutral" ? "neutral" : "other emotions";
    var baseline = S.VT && voiceRef !== refName ? "×1 = " + refName + " (top) · " + voiceRef + " (voice)" : "×1 = " + refName;
    var noRef = rawSeries(S.actor) == null ? " (no reference, not drawn)" : "";
    [["", S.color, "median of the 10 actors"], ["band", S.color, "middle half"],
     ["", "var(--ink)", T.actors[S.actor].name + " (followed)" + noRef], ["dash", null, baseline]].forEach(function (it) {
      var sp = document.createElement("span"), i = document.createElement("i");
      if (it[0]) i.className = it[0]; if (it[1]) i.style.setProperty("--c", it[1]);
      sp.appendChild(i); sp.appendChild(document.createTextNode(it[2])); lg.appendChild(sp);
    });
    var all = [];
    ids.forEach(function (id) { smoothed(id).forEach(function (v) { if (v != null) all.push(v); }); });
    var sorted = all.slice().sort(d3.ascending);
    var YMIN = 0.25, ymax = Math.max(2, Math.min(8, d3.quantile(sorted, 0.99) * 1.15));
    if (S.mode === "face") {   // face ratios spread more than body ones
      YMIN = Math.min(0.5, Math.max(1 / 16, (d3.quantile(sorted, 0.01) || 0.5) / 1.15));
      ymax = Math.max(2, Math.min(16, (d3.quantile(sorted, 0.99) || 2) * 1.15));
    }
    x = d3.scaleLinear().domain(S.window || [0, T.duration]).range([L, W - R]);
    y = d3.scaleLog().domain([YMIN, ymax]).range([H - B, TOP]);
    var med = [], q1 = [], q3 = [];
    for (var k = 0; k < n; k++) {
      var col = ids.map(function (id) { return smoothed(id)[k]; }).filter(function (v) { return v != null; }).sort(d3.ascending);
      med.push(d3.median(col)); q1.push(d3.quantile(col, 0.25)); q3.push(d3.quantile(col, 0.75));
    }
    S.stats = { med: med, q1: q1, q3: q3, n: n };   // also read by frame() for the keyboard description
    svg.append("text").attr("class", "strong").attr("x", L).attr("y", 16).style("font-size", "13px").text(S.title || "Movement");
    svg.append('defs').append('clipPath').attr('id', 'time-clip').append('rect')
      .attr('x', L).attr('y', TOP).attr('width', W - L - R).attr('height', H - B - TOP);
    var xt = function (k) { return x((k + 0.5) * T.dt); }, cy = function (v) { return y(Math.max(YMIN, Math.min(ymax, v))); };
    [1 / 16, 0.125, 0.25, 0.5, 1, 2, 4, 8, 16].filter(function (g) { return g >= YMIN && g <= ymax; }).forEach(function (g) {
      svg.append("line").attr("x1", L).attr("x2", W - R).attr("y1", y(g)).attr("y2", y(g)).attr("stroke", g === 1 ? "var(--ink)" : "var(--line)")
        .attr("stroke-opacity", g === 1 ? 0.5 : 1).attr("stroke-dasharray", g === 1 ? "5 4" : null);
      svg.append("text").attr("class", "data").attr("x", L - 6).attr("y", y(g) + 4).attr("text-anchor", "end").text("×" + (+g.toFixed(3)));
    });
    x.ticks(6).filter(function (s) { return x(s) > L + 10; }).forEach(function (s) {
      svg.append("text").attr("class", "data").attr("x", x(s)).attr("y", H - B + 16).attr("text-anchor", "middle").text(s + " s");
    });
    svg.append("path").attr("d", d3.area().defined(function (d, k) { return med[k] != null; }).x(function (d, k) { return xt(k); }).y0(function (d, k) { return cy(q1[k]); }).y1(function (d, k) { return cy(q3[k]); })(med))
      .attr("fill", S.color).attr("fill-opacity", 0.18).attr('clip-path', 'url(#time-clip)');
    var line = d3.line().defined(function (v) { return v != null; }).x(function (v, k) { return xt(k); }).y(cy);
    svg.append("path").attr("d", line(med)).attr("fill", "none").attr("stroke", S.color).attr("stroke-width", 3).attr('clip-path', 'url(#time-clip)');
    followed = svg.append("path").attr("d", line(smoothed(S.actor))).attr("fill", "none").attr("stroke", "var(--ink)")
      .attr("stroke-width", 1.4).attr('clip-path', 'url(#time-clip)');
    var range = S.window || [0, T.duration];   // the words of the text are drawn under the voice strip
    playhead = svg.append("line").attr("y1", TOP - 6).attr("y2", H - B + 4).attr("stroke", "var(--ink)").attr("stroke-width", 1.5).attr("stroke-opacity", 0.8);
    var hit = svg.append("rect").attr("x", L).attr("y", TOP).attr("width", W - L - R).attr("height", H - B - TOP + 20).attr("fill", "transparent").style("cursor", "pointer");
    function at(ev) { var p = d3.pointer(ev, chart); return Math.max(range[0], Math.min(range[1] - 0.01, x.invert(p[0]))); }
    hit.on("mousemove", function (ev) {
      var t = at(ev), k = Math.min(n - 1, Math.floor(t / T.dt)), w = wordAt(t), a = T.actors[S.actor];
      tip(ev, "<b>" + t.toFixed(1) + " s</b>" + (w ? " · “" + w[2] + "”" : "") + "<br>median actor " + fx(med[k]) +
        "<br>middle half " + fx(q1[k]) + "–" + fx(q3[k]) + "<br>" + a.name + " " + fx(smoothed(S.actor)[k]));
    }).on("mouseleave", hideTip).on("click", function (ev) { S.t = at(ev); frame(); });   // click = jump to that moment
    drawVoice();
    frame();
  }

  // Voice volume under the chart, on the same time axis (context, so in grays: L2). Linear axis from 0 = silence.
  function voiceSeries(id) {
    var a = S.VT.actors[id], ref = S.voiceRef === "neutral" ? a.ref_neutral : a.ref_others;
    var key = ["voice", S.emo, id, S.voiceRef].join("|");
    if (!S.cache[key]) S.cache[key] = smooth(a.rms.map(function (v) { return v / ref; }));
    return S.cache[key];
  }
  function drawVoice() {
    var svg = d3.select(voiceSvg), VH = 150, VTOP = 26, VB = 44;
    svg.attr("viewBox", [0, 0, W, VH]).selectAll("*").remove();
    voiceHead = null;
    if (!S.VT) { svg.append("text").attr("x", L).attr("y", 40).text("Voice data not available."); return; }
    var T = S.T, ids = Object.keys(S.VT.actors), n = Math.round(T.duration / T.dt), med = [], q1 = [], q3 = [], all = [];
    for (var k = 0; k < n; k++) {
      var col = ids.map(function (id) { return voiceSeries(id)[k]; }).filter(function (v) { return v != null; }).sort(d3.ascending);
      med.push(d3.median(col)); q1.push(d3.quantile(col, 0.25)); q3.push(d3.quantile(col, 0.75));
      col.forEach(function (v) { all.push(v); });
    }
    var vmax = Math.max(2, Math.min(4, d3.quantile(all.sort(d3.ascending), 0.99) * 1.1));
    var vy = d3.scaleLinear().domain([0, vmax]).range([VH - VB, VTOP]);
    var vx = function (k) { return x((k + 0.5) * T.dt); }, cy = function (v) { return vy(Math.min(vmax, v)); };
    svg.append("defs").append("clipPath").attr("id", "voice-clip").append("rect")
      .attr("x", L).attr("y", VTOP).attr("width", W - L - R).attr("height", VH - VB - VTOP);
    d3.range(0, vmax + 0.01, 1).forEach(function (g) {
      svg.append("line").attr("x1", L).attr("x2", W - R).attr("y1", vy(g)).attr("y2", vy(g))
        .attr("stroke", g === 1 ? "var(--ink)" : "var(--line)").attr("stroke-opacity", g === 1 ? 0.5 : 1).attr("stroke-dasharray", g === 1 ? "5 4" : null);
      svg.append("text").attr("class", "data").attr("x", L - 6).attr("y", vy(g) + 4).attr("text-anchor", "end").text("×" + g);
    });
    svg.append("text").attr("class", "strong").attr("x", L).attr("y", 14).style("font-size", "13px").text("Voice volume");
    svg.append("path").attr("d", d3.area().defined(function (d, k) { return med[k] != null; }).x(function (d, k) { return vx(k); })
      .y0(function (d, k) { return cy(q1[k]); }).y1(function (d, k) { return cy(q3[k]); })(med))
      .attr("fill", S.color).attr("fill-opacity", 0.18).attr("clip-path", "url(#voice-clip)");
    var line = d3.line().defined(function (v) { return v != null; }).x(function (v, k) { return vx(k); }).y(cy);
    svg.append("path").attr("d", line(med)).attr("fill", "none").attr("stroke", S.color).attr("stroke-width", 3).attr("clip-path", "url(#voice-clip)");
    if (S.VT.actors[S.actor]) svg.append("path").attr("d", line(voiceSeries(S.actor))).attr("fill", "none")
      .attr("stroke", "var(--ink)").attr("stroke-width", 1.4).attr("clip-path", "url(#voice-clip)");
    // words of the reference reading under the volume: speech and its loudness on the same axis
    var range = S.window || [0, T.duration], wy = VH - VB + 8;
    T.words.filter(function (w) { return w[1] >= range[0] && w[0] <= range[1]; }).forEach(function (w) {
      svg.append("rect").attr("class", "word").attr("x", x(Math.max(range[0], w[0]))).attr("y", wy)
        .attr("width", Math.max(1, x(Math.min(range[1], w[1])) - x(Math.max(range[0], w[0])) - 0.5)).attr("height", 8)
        .attr("rx", 1).attr("fill", "var(--mark)").attr("fill-opacity", 0.45);
    });
    x.ticks(6).filter(function (s) { return x(s) > L + 10; }).forEach(function (s) {
      svg.append("text").attr("class", "data").attr("x", x(s)).attr("y", wy + 22).attr("text-anchor", "middle").text(s + " s");
    });
    svg.append("text").attr("x", L).attr("y", VH - 4).text("words of the text (sophie’s reading)");
    voiceHead = svg.append("line").attr("y1", VTOP - 4).attr("y2", wy + 10).attr("stroke", "var(--ink)").attr("stroke-width", 1.5).attr("stroke-opacity", 0.8);
  }
  voiceRefSel.addEventListener("change", function () { S.voiceRef = voiceRefSel.value; if (S.T) drawChart(); });

  // Full-reading context + brush. Number inputs provide the same operation without dragging (L5/L6).
  function updateWindowLabel() {
    var w = S.window || [0, S.T.duration];
    startInput.max = endInput.max = S.T.duration.toFixed(1);
    startInput.value = w[0].toFixed(1); endInput.value = w[1].toFixed(1);
    document.getElementById('time-window-label').textContent = (S.window ? 'Showing ' : 'Full reading: ') +
      w[0].toFixed(1) + '–' + w[1].toFixed(1) + ' s of ' + S.T.duration.toFixed(1) + ' s';
    document.getElementById('time-reset').disabled = !S.window;
  }
  function selectWindow(w) {
    stop(); hideTip();
    S.window = w && w[1] - w[0] < S.T.duration - 0.05 ? w : null;
    var range = S.window || [0, S.T.duration];
    S.t = Math.max(range[0], Math.min(range[1] - 0.05, S.t));
    updateWindowLabel(); drawChart();
  }
  function drawOverview() {
    var T = S.T, OH = 100, ox = d3.scaleLinear().domain([0,T.duration]).range([L,W-R]);
    var oy = y.copy().range([62,10]), stats = S.stats;
    var svg = d3.select(overview).attr('viewBox',[0,0,W,OH]); svg.selectAll('*').remove();
    svg.append('path').attr('d',d3.area().defined(function (d) { return d != null; }).x(function (d,k) { return ox((k+0.5)*T.dt); })
      .y0(function (d,k) { return oy(Math.max(y.domain()[0],Math.min(y.domain()[1],stats.q1[k]))); })
      .y1(function (d,k) { return oy(Math.max(y.domain()[0],Math.min(y.domain()[1],stats.q3[k]))); })(stats.med))
      .attr('fill',S.color).attr('fill-opacity',0.18);
    svg.append('line').attr('x1',L).attr('x2',W-R).attr('y1',oy(1)).attr('y2',oy(1)).attr('stroke','var(--muted)').attr('stroke-dasharray','3 3');
    svg.append('path').attr('d',d3.line().defined(function (d) { return d != null; }).x(function (d,k) { return ox((k+0.5)*T.dt); })
      .y(function (d) { return oy(Math.max(y.domain()[0],Math.min(y.domain()[1],d))); })(stats.med)).attr('fill','none').attr('stroke',S.color).attr('stroke-width',1.5);
    svg.selectAll('rect.word').data(T.words).join('rect').attr('class','word').attr('x',function (w) { return ox(w[0]); }).attr('y',68)
      .attr('width',function (w) { return Math.max(0.5,ox(w[1])-ox(w[0])-0.5); }).attr('height',5).attr('fill','var(--mark)');
    svg.selectAll('text.tick').data(ox.ticks(6)).join('text').attr('class','tick data').attr('x',ox).attr('y',92).attr('text-anchor','middle').text(function (s) { return s+' s'; });
    overviewHead = svg.append('line').attr('y1',6).attr('y2',76).attr('stroke','var(--ink)').attr('pointer-events','none');
    var brush = d3.brushX().extent([[L,6],[W-R,76]]).on('end',function (ev) {
      if (!ev.sourceEvent) return;
      if (!ev.selection) { selectWindow(null); return; }
      var w = ev.selection.map(ox.invert);
      var min = Math.min(1,T.duration), width = Math.max(min,w[1]-w[0]);
      w[0] = Math.max(0,Math.min(T.duration-width,w[0])); w[1] = Math.min(T.duration,w[0]+width);
      selectWindow(w);
      brushG.call(brush.move,(S.window || [0,T.duration]).map(ox));
    });
    var brushG = svg.append('g').attr('class','time-brush').call(brush);
    brushG.call(brush.move,(S.window || [0,T.duration]).map(ox));
    overview.__resetWindow = function () { selectWindow(null); brushG.call(brush.move,[0,T.duration].map(ox)); };
    overview.__setWindow = function (w) { selectWindow(w); brushG.call(brush.move,(S.window || [0,T.duration]).map(ox)); };
    updateWindowLabel(); frame();
  }
  function applyInterval() {
    if (!S.T) return;
    var lo = startInput.valueAsNumber, hi = endInput.valueAsNumber;
    endInput.setCustomValidity('');
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo < 0 || hi > S.T.duration + 0.001 || hi-lo < 1) {
      endInput.setCustomValidity('Choose an interval of at least 1 second within this reading.'); endInput.reportValidity(); return;
    }
    overview.__setWindow([lo,hi]);
  }
  document.getElementById('time-apply').addEventListener('click',applyInterval);
  document.getElementById('time-reset').addEventListener('click',function () { if (S.T && overview.__resetWindow) overview.__resetWindow(); });
  [startInput,endInput].forEach(function (input) {
    input.addEventListener('input',function () { endInput.setCustomValidity(''); });
    input.addEventListener('keydown',function (ev) { if (ev.key==='Enter') { ev.preventDefault(); applyInterval(); } });
  });
  function fx(v) { return v == null || !Number.isFinite(v) ? "–" : "×" + v.toFixed(2); }
  // body: speed / neutral speed (already divided in the export); face: raw value / the actor's chosen reference
  function rawSeries(id) {
    if (S.mode === "body") return S.T.actors[id].series[S.part];
    var a = S.FT && S.FT.actors[id];
    if (!a) return null;
    var ref = a.ref[S.measure][S.move][S.baseline];
    if (ref == null || !(ref > 0)) return null;   // near-zero reference: no ratio for this actor
    return a[S.measure][S.move].map(function (v) { return v / ref; });
  }
  var SMOOTH = 5;   // extra moving average in the page (0.5 s), on top of the 0.5 s of the export: about 1 s in total
  function smooth(s) {
    var h = Math.floor(SMOOTH / 2), out = [];
    for (var k = 0; k < s.length; k++) { var a = 0, n = 0; for (var j = k - h; j <= k + h; j++) if (j >= 0 && j < s.length && s[j] != null) { a += s[j]; n++; } out.push(n ? a / n : null); }
    return out;
  }
  function smoothed(id) {
    var key = [S.emo, id, S.mode, S.part, S.move, S.measure, S.baseline].join('|'), c = S.cache[key];
    if (c) return c;
    var s = rawSeries(id), h = Math.floor(SMOOTH / 2), out = [];
    if (s == null) { for (var z = 0; z < Math.round(S.T.duration / S.T.dt); z++) out.push(null); return (S.cache[key] = out); }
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
      var on = part === (S.mode === "face" ? "head" : S.part);
      return svg.append("line").attr("stroke", on ? S.color : "var(--idle)").attr("stroke-width", on ? 5 : 3.5).attr("stroke-linecap", "round");
    });
    head = svg.append("circle").attr("r", 10).attr("fill", "var(--surface)").attr("stroke", S.mode === "face" || S.part === "head" ? S.color : "var(--idle)").attr("stroke-width", 3.5);
    handDots = K.joints.map(function (j, i) { return i; }).filter(function (i) { return /Hand$/.test(K.joints[i][0]); })
      .map(function (i) { return { i: i, c: svg.append("circle").attr("r", 4).attr("fill", S.mode === "body" && S.part === "hands" ? S.color : "var(--idle)") }; });
    svg.append("text").attr("class", "ink").attr("x", 100).attr("y", 16).attr("text-anchor", "middle").text(S.T.actors[S.actor].name);
  }
  function frame() {
    if (!S.T) return;
    var a = S.T.actors[S.actor];
    playhead.attr("x1", x(S.t)).attr("x2", x(S.t));
    if (voiceHead) voiceHead.attr("x1", x(S.t)).attr("x2", x(S.t));
    clock.textContent = S.t.toFixed(1) + " s";
    if (S.stats) {   // the chart is a slider for the keyboard and screen readers (arrow keys move the playhead)
      var k = Math.min(S.stats.n - 1, Math.floor(S.t / S.T.dt)), w = wordAt(S.t), f = smoothed(S.actor)[k];
      var range = S.window || [0,S.T.duration];
      chart.setAttribute('aria-valuemin',range[0].toFixed(1));
      chart.setAttribute("aria-valuemax", range[1].toFixed(1));
      chart.setAttribute("aria-valuenow", S.t.toFixed(1));
      chart.setAttribute("aria-valuetext", S.t.toFixed(1) + " s" + (w ? ", “" + w[2] + "”" : "") +
        ", median actor " + fx(S.stats.med[k]) + ", middle half " + fx(S.stats.q1[k]) + " to " + fx(S.stats.q3[k]) +
        (f != null ? ", " + a.name + " " + fx(f) : ""));
    }
    if (overviewHead) {
      var ox = d3.scaleLinear().domain([0,S.T.duration]).range([L,W-R]); overviewHead.attr('x1',ox(S.t)).attr('x2',ox(S.t));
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
    if (room) {
      var fi = Math.min(room.pts.length - 1, Math.round(ta * K.fps));
      room.walked.attr("d", d3.line()(room.pts.slice(0, fi + 1)));
      room.dot.attr("cx", room.pts[fi][0]).attr("cy", room.pts[fi][1]);
    }
  }

  // The room seen from above: where the followed actor's pelvis is, on the same scale for every actor
  // (2 m x 2 m around their average position), so actors who walk (scott, solomon) and those who stand still compare.
  function drawRoom() {
    var svg = d3.select(roomSvg), K = S.skel, HALF = 100, C = 104, s = 80 / HALF;
    svg.selectAll("*").remove(); room = null;
    svg.append("text").attr("class", "strong").attr("x", 100).attr("y", 14).attr("text-anchor", "middle").text("Seen from above");
    if (!K.hips_xz) { svg.append("text").attr("x", 100).attr("y", 104).attr("text-anchor", "middle").text("No room data."); return; }
    [-50, 0, 50].forEach(function (v) {   // grid every 50 cm
      svg.append("line").attr("x1", C - 80).attr("x2", C + 80 - 8).attr("y1", C + v * s).attr("y2", C + v * s).attr("stroke", "var(--line)");
      svg.append("line").attr("y1", C - 80).attr("y2", C + 80).attr("x1", 100 + v * s).attr("x2", 100 + v * s).attr("stroke", "var(--line)");
    });
    svg.append("line").attr("x1", 20).attr("x2", 20 + 100 * s).attr("y1", 194).attr("y2", 194).attr("stroke", "var(--ink)").attr("stroke-width", 2);
    svg.append("text").attr("x", 20 + 50 * s).attr("y", 190).attr("text-anchor", "middle").text("1 m");
    svg.append("text").attr("x", 180).attr("y", 194).attr("text-anchor", "end").text("front ↓");
    var h = K.hips_xz, pts = [];
    for (var i = 0; i < h.length; i += 2) {   // x = the actor's left-right, z = towards the front (drawn downwards)
      pts.push([100 + Math.max(-HALF, Math.min(HALF, h[i])) * s, C + Math.max(-HALF, Math.min(HALF, h[i + 1])) * s]);
    }
    svg.append("path").attr("d", d3.line()(pts)).attr("fill", "none").attr("stroke", "var(--idle)").attr("stroke-opacity", 0.6).attr("stroke-width", 1);
    room = { pts: pts,
      walked: svg.append("path").attr("fill", "none").attr("stroke", S.color).attr("stroke-width", 2),
      dot: svg.append("circle").attr("r", 4.5).attr("fill", "var(--ink)") };
  }
  function loadActor() {
    var tok = ++S.token;
    S.skel = null; sc = null; room = null; d3.select(skelSvg).selectAll('*').remove(); d3.select(roomSvg).selectAll('*').remove();
    followed && followed.attr("d", null);
    drawChart();
    drawOverview();
    ensureSkel(S.emo, S.actor).then(function () {
      if (tok !== S.token) return;
      S.skel = window.VIZ1_SKEL[S.emo + "_" + S.actor]; drawSkelBase(); drawRoom(); frame();
    }).catch(function () {
      if (tok === S.token) wordsEl.textContent = 'The skeleton for this actor could not be loaded. Try another actor.';
    });
  }

  // ---------------------------------------------------------------- play
  function stop() { if (S.timer) clearInterval(S.timer); S.timer = null; playBtn.textContent = "▶ Play"; }
  playBtn.addEventListener("click", function () {
    if (!S.T) return;
    if (S.timer) { stop(); return; }
    var range = S.window || [0,S.T.duration];
    if (S.t >= range[1] - 0.1) S.t = range[0];
    playBtn.textContent = "❚❚ Pause";
    S.timer = setInterval(function () {
      S.t += 0.1;
      if (S.t >= range[1] - 0.05) { S.t = range[1] - 0.05; stop(); }
      frame();
    }, 100);
  });
  actorSel.addEventListener("change", function () { S.actor = actorSel.value; loadActor(); });

  // keyboard: the chart is one Tab stop; arrows move the playhead by 1 s (Shift: 5 s), Page Up/Down by 10 s, Home/End
  chart.setAttribute("tabindex", "0"); chart.setAttribute("role", "slider"); chart.setAttribute("aria-valuemin", "0");
  chart.setAttribute("aria-label", "Moment of the text. Arrow keys move through the recording");
  chart.addEventListener("keydown", function (ev) {
    if (!S.T) return;
    var range = S.window || [0,S.T.duration];
    var step = ev.shiftKey ? 5 : 1, end = range[1] - 0.05, t = S.t;
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") t += step;
    else if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") t -= step;
    else if (ev.key === "PageUp") t += 10;
    else if (ev.key === "PageDown") t -= 10;
    else if (ev.key === "Home") t = range[0];
    else if (ev.key === "End") t = end;
    else return;
    ev.preventDefault();
    S.t = Math.max(range[0], Math.min(end, t)); frame();
  });

  return {
    // sel = {view: "body", part} or {view: "face", move, measure, baseline}
    show: function (emotionName, sel, color, onReady) {
      var sameEmo = S.emo === emotionName;
      S.emo = emotionName; S.color = color; S.mode = sel.view; S.title = sel.title;
      if (sel.view === "face") { S.move = sel.move; S.measure = sel.measure; S.baseline = sel.baseline; } else S.part = sel.part;
      if (!sameEmo) { stop(); S.T = null; S.skel = null; S.t = 6; S.window = null; overviewHead = null; }
      playBtn.disabled = true;
      var tok = ++S.token;
      ensureTime(emotionName).then(function () { return S.mode === "face" ? ensureFace(emotionName) : null; })
        .then(function () { return ensureVoice(emotionName).catch(function () { return null; }); }).then(function () {
        if (tok !== S.token) return;
        S.T = window.VIZ1_TIME[emotionName];
        S.FT = window.VIZ1_FACE_TIME ? window.VIZ1_FACE_TIME[emotionName] : null;
        S.VT = window.VIZ1_VOICE_TIME ? window.VIZ1_VOICE_TIME[emotionName] || null : null;
        playBtn.disabled = false;
        if (!sameEmo || !actorSel.options.length) {
          actorSel.textContent = "";
          Object.keys(S.T.actors).sort(function (p, q) { return S.T.actors[p].name < S.T.actors[q].name ? -1 : 1; }).forEach(function (id) {
            var a = S.T.actors[id];
            actorSel.add(new Option(a.name, id));
          });
          if (!S.T.actors[S.actor]) S.actor = String(S.T.ref_actor);
          actorSel.value = String(S.actor); S.actor = actorSel.value;
        }
        loadActor();
        if (onReady) onReady(S.T);
      }, function () {
        if (tok !== S.token) return;
        d3.select(chart).selectAll("*").remove();
        wordsEl.textContent = "The time data for " + emotionName + " is missing: run pipeline/export_web_time.py" +
          (S.mode === "face" ? " and pipeline/export_web_face_time.py." : ".");
      });
    },
    hide: function () { ++S.token; stop(); hideTip(); }
  };
}
