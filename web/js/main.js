// main.js
// index.html: the emotion menu (menu.js), then one emotion with the skeleton picker (body.js) and two chart types (rows.js):
//   "speed": a row for neutral and one for each chosen emotion, real typical speeds, one dot per actor;
//   "ratio": a row for each chosen emotion, each actor's speed divided by their own neutral speed.
// "+ Add emotion" adds rows to both charts. Data: window.VIZ1_DATA (data/web_data.js, made by pipeline/export_web_data.py).
(function () {
  var D = window.VIZ1_DATA, B = D.body;
  var PART_TEXT = {
    head: "Neck and head joints.",
    trunk: "Spine, and the collarbones at the base of the neck.",
    arms: "Shoulders (where the arm attaches) and elbows.",
    hands: "Wrists and the 46 finger joints.",
    legs: "Pelvis and legs, measured in the room: walking and shifting weight."
  };
  var EMO = {};
  D.emotions.forEach(function (e) { EMO[e.code] = e; });
  var S = { screen: "menu", primary: null, compare: [], part: "hands", plot: "speed", hover: null, pinned: null };
  function color(code) { return code === 0 ? "var(--emo-neutral)" : "var(--emo-" + EMO[code].name + ")"; }
  function codes() { return [S.primary].concat(S.compare); }
  var NF2 = new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var NF3 = new Intl.NumberFormat("en", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  function f2(v) { return NF2.format(v); }
  function f3(v) { return NF3.format(v); }

  var tipEl = document.getElementById("tip");
  function tip(ev, html) {   // ev: a mouse event, or a focus event when the keyboard is used (a11y.js tipPoint)
    if (html != null) tipEl.innerHTML = html;
    tipEl.hidden = false;
    var p = tipPoint(ev), x = p[0] + 14, y = p[1] + 14;
    if (x + tipEl.offsetWidth > window.innerWidth - 8) x = p[0] - tipEl.offsetWidth - 14;
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
  }
  function hideTip() { tipEl.hidden = true; }
  function clearActor() {
    S.hover = null; S.pinned = null;
    document.getElementById('plot').__focusKey = null;
    hideTip(); renderPlot(); syncHash();
  }
  document.getElementById('clear-actor').addEventListener('click', clearActor);
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && S.screen === 'emotion' && S.plot !== 'time') clearActor();
  });

  // ---------------------------------------------------------------- screens
  var menu = initMenu(document.getElementById("cards"), function (code) { openEmotion(code); });
  var timeView = initTimeView(tip, hideTip);
  function setHash(h) { try { history.replaceState(null, "", "#" + h); } catch (e) {} }
  // The address keeps the whole view, so a link opens exactly what is on screen:
  //   #anger?part=hands&chart=ratio&with=sadness,fear&actor=wayne   (old links like #anger still work)
  function syncHash() {
    if (S.screen !== "emotion") { setHash("menu"); return; }
    var q = ["part=" + S.part, "chart=" + S.plot];
    if (S.compare.length) q.push("with=" + S.compare.map(function (c) { return EMO[c].name; }).join(","));
    var a = D.actors.find(function (x) { return x.id === S.pinned; });
    if (a) q.push("actor=" + a.name);
    setHash(EMO[S.primary].name + "?" + q.join("&"));
  }
  function readHash() {   // -> true if the address names an emotion (then that view is opened)
    var h = decodeURIComponent(location.hash.slice(1)), i = h.indexOf("?");
    var e = D.emotions.find(function (x) { return x.name === (i < 0 ? h : h.slice(0, i)); });
    if (!e) return false;
    var q = {};
    (i < 0 ? "" : h.slice(i + 1)).split("&").forEach(function (kv) { var j = kv.indexOf("="); if (j > 0) q[kv.slice(0, j)] = kv.slice(j + 1); });
    S.primary = e.code; S.hover = null;
    S.part = B.parts.some(function (p) { return p.id === q.part; }) ? q.part : S.part;
    S.plot = ["speed", "ratio", "time"].indexOf(q.chart) >= 0 ? q.chart : S.plot;
    S.compare = [];
    (q["with"] || "").split(",").forEach(function (n) {
      var c = D.emotions.find(function (x) { return x.name === n; });
      if (c && c.code !== e.code && S.compare.indexOf(c.code) < 0) S.compare.push(c.code);
    });
    var a = D.actors.find(function (x) { return x.name === q.actor; });
    S.pinned = a ? a.id : null;
    go("emotion"); window.scrollTo(0, 0);
    return true;
  }
  window.addEventListener("hashchange", function () { if (!readHash()) go("menu"); });   // a link pasted into the address bar
  function go(screen) {
    S.screen = screen;
    document.getElementById("screen-menu").hidden = screen !== "menu";
    document.getElementById("screen-emotion").hidden = screen !== "emotion";
    if (screen === "menu") { menu.start(); timeView.hide(); } else menu.stop();
    closeAdd(); hideTip(); render(); syncHash();
  }
  function openEmotion(code) {
    S.primary = code; S.compare = []; S.hover = null; S.pinned = null;
    go("emotion"); window.scrollTo(0, 0);
  }
  document.getElementById("back").addEventListener("click", function () { go("menu"); });

  // ---------------------------------------------------------------- skeleton picker
  var skel = document.getElementById("skeleton");
  var setPart = initSkeleton(skel, function (p) { S.part = p; render(); });
  var partButtons = document.getElementById("part-buttons");
  B.parts.forEach(function (p) {
    var b = document.createElement("button"); b.type = "button"; b.textContent = p.label; b.dataset.id = p.id;
    b.addEventListener("click", function () { S.part = p.id; render(); });
    partButtons.appendChild(b);
  });

  // ---------------------------------------------------------------- chart type
  var segButtons = document.querySelectorAll(".seg button");
  segButtons.forEach(function (b) { b.addEventListener("click", function () { S.plot = b.dataset.plot; render(); }); });

  // ---------------------------------------------------------------- compare: chips and "+ Add emotion"
  var addBtn = document.getElementById("add"), addMenu = document.getElementById("add-menu");
  function closeAdd() { addMenu.hidden = true; addBtn.setAttribute("aria-expanded", "false"); }
  addBtn.addEventListener("click", function (ev) {
    ev.stopPropagation();
    if (!addMenu.hidden) { closeAdd(); return; }
    addMenu.textContent = "";
    D.emotions.filter(function (e) { return codes().indexOf(e.code) < 0; }).forEach(function (e) {
      var b = document.createElement("button"); b.type = "button";
      var i = document.createElement("i"); i.style.setProperty("--c", color(e.code));
      b.appendChild(i); b.appendChild(document.createTextNode(e.name));
      b.addEventListener("click", function () { S.compare.push(e.code); closeAdd(); render(); });
      addMenu.appendChild(b);
    });
    addMenu.hidden = false; addBtn.setAttribute("aria-expanded", "true");
    var first = addMenu.querySelector("button"); if (first) first.focus();
  });
  document.addEventListener("click", function (ev) { if (!addMenu.hidden && !addMenu.contains(ev.target)) closeAdd(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !addMenu.hidden) { closeAdd(); addBtn.focus(); } });
  function renderChips() {
    var box = document.getElementById("chips"); box.textContent = "";
    codes().forEach(function (code, k) {
      var c = document.createElement("span"); c.className = "chip";
      var i = document.createElement("i"); i.style.setProperty("--c", color(code));
      c.appendChild(i); c.appendChild(document.createTextNode(EMO[code].name));
      if (k > 0) {
        var x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "Remove " + EMO[code].name);
        x.addEventListener("click", function () { S.compare = S.compare.filter(function (z) { return z !== code; }); render(); });
        c.appendChild(x);
      }
      box.appendChild(c);
    });
    addBtn.disabled = codes().length >= D.emotions.length;
  }

  // ---------------------------------------------------------------- charts
  function actorRows(table, extra) {
    return D.actors.map(function (a) { return extra(a, table[a.id]); });
  }
  function median(values) { return d3.median(values.filter(function (v) { return v != null; })); }
  function plotCfg(rows, axis) {
    return { rows: rows, axis: axis, highlight: S.hover != null ? S.hover : S.pinned, pinned:S.pinned, tip: tip, hideTip: hideTip,
      recordingUnit:S.plot === 'speed' ? 'arm lengths/s' : '× neutral', onClear:clearActor,
      onHover: function (id) { if (S.hover === id) return; S.hover = id; renderPlot(); },
      onPick: function (id) { S.pinned = S.pinned === id ? null : id; S.hover = null; hideTip(); renderPlot(); syncHash(); } };
  }
  function speedAxis(part) {
    var all = [];
    for (var c = 0; c <= 7; c++) D.actors.forEach(function (a) { var v = B.speed[part][c][a.id]; if (v != null) all.push(v); });
    if (S.pinned != null && B.recordings) {
      [0].concat(codes()).forEach(function (code) { B.recordings[part][code][S.pinned].forEach(function (r) { all.push(r.v); }); });
    }
    var lo = d3.min(all) / 1.15, hi = d3.max(all) * 1.15;
    return { domain: [lo, hi], ticks: [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2].filter(function (t) { return t >= lo && t <= hi; }),
             tickText: function (v) { return String(v); }, ref: null };
  }
  function renderPlot() {
    var part = B.parts.find(function (p) { return p.id === S.part; }), sp = B.speed[part.id], rt = B.ratio[part.id];
    var names = codes().map(function (c) { return EMO[c].name; });
    var rows, axis, how;
    if (S.plot === "speed") {
      var nRow = { key:0, label: "neutral", color: color(0), values: actorRows(sp[0], function (a, v) {
        return { id: a.id, name: a.name, v: v, doubtful: a.doubtful,
                 tip: "<b>" + a.name + "</b> · neutral<br>" + f3(v) + " arm lengths/s<br>average of " + D.counts[a.id][0] + " recordings" };
      }) };
      nRow.right = ["median " + f3(median(nRow.values.map(function (d) { return d.v; }))), D.actors.length + " actors"];
      rows = [nRow].concat(codes().map(function (code) {
        var faster = 0;
        var r = { key:code, label: EMO[code].name, color: color(code), values: actorRows(sp[code], function (a, v) {
          var ratio = rt[code][a.id]; if (ratio > 1) faster++;
          return { id: a.id, name: a.name, v: v, doubtful: a.doubtful,
                   tip: "<b>" + a.name + "</b> · " + EMO[code].name + "<br>" + f3(v) + " arm lengths/s (" + D.counts[a.id][code] + " recordings)" +
                        "<br>neutral " + f3(sp[0][a.id]) + " → ×" + f2(ratio) };
        }) };
        r.right = ["median " + f3(median(r.values.map(function (d) { return d.v; }))), faster + " of " + D.actors.length + " faster than neutral"];
        return r;
      }));
      axis = speedAxis(part.id);
      axis.label = "typical speed (arm lengths per second, log scale)";
      document.getElementById("plot-title").textContent = part.label + ": speed in neutral and in " + names.join(", ");
      how = "<p><b>How to read it.</b> Each dot is one actor: the average typical speed of this body part over their recordings (24 neutral, 6–9 for each emotion). " +
        "The colored band covers the middle half of the actors and the thick line is the median actor. Actors differ a lot even in neutral, so a dot in the emotion row is best compared with the same actor in the neutral row: hover a dot to follow that actor, click to keep them highlighted.</p>";
    } else {
      rows = codes().map(function (code) {
        var r = { key:code, label: EMO[code].name, color: color(code), values: actorRows(rt[code], function (a, v) {
          return { id: a.id, name: a.name, v: v, doubtful: a.doubtful,
                   tip: "<b>" + a.name + "</b> · " + EMO[code].name + "<br>×" + f2(v) + " compared with their neutral<br>" +
                        f3(sp[code][a.id]) + " vs " + f3(sp[0][a.id]) + " arm lengths/s" };
        }) };
        var vals = r.values.map(function (d) { return d.v; });
        r.right = ["×" + f2(median(vals)), vals.filter(function (v) { return v > 1; }).length + " of " + vals.length + " actors above ×1"];
        return r;
      });
      axis = { domain: [Math.pow(2, -1.5), Math.pow(2, 1.5)], ticks: [0.5, 0.7, 1, 1.4, 2], tickText: function (v) { return "×" + v; },
               ref: 1, refText: "×1 = like their neutral", label: "speed compared with each actor’s neutral (log scale)" };
      document.getElementById("plot-title").textContent = part.label + ": change from neutral in " + names.join(", ");
      how = "<p><b>How to read it.</b> Each dot is one actor: their speed in the emotion divided by their own speed in neutral. ×1 means no change, ×2 twice as fast, ×0.5 half. " +
        "The colored band covers the middle half of the actors and the thick line is the median actor. Hover a dot to follow one actor; click to keep them highlighted.</p>";
    }
    var selected = D.actors.find(function (a) { return a.id === S.pinned; });
    document.getElementById('actor-selection').hidden = !selected;
    document.getElementById('selected-actor').textContent = selected ? 'Selected actor: ' + selected.name : '';
    var detail = document.getElementById('recording-detail');
    detail.hidden = !selected || !B.recordings;
    if (selected && B.recordings) {
      rows.forEach(function (r) {
        r.recordings = B.recordings[part.id][r.key][selected.id].map(function (v) {
          return {seq:v.seq, v:S.plot === 'speed' ? v.v : v.v / sp[0][selected.id]};
        });
      });
      document.getElementById('recording-caption').textContent = selected.name + ': each small tick below a row is one recording. ' +
        (S.plot === 'speed' ? 'Ticks use the same speed axis as the dots.' : 'Each recording is divided by this actor’s mean neutral speed; ×1 is that baseline.') +
        ' The large dot remains the actor’s average. These are differences between recordings, not confidence intervals.';
      var tbody = document.getElementById('recording-values'); tbody.textContent = '';
      rows.forEach(function (r) {
        r.recordings.forEach(function (v) {
          var tr = tbody.insertRow();
          [r.label, v.seq, (S.plot === 'speed' ? f3(v.v) + ' arm lengths/s' : '×' + f3(v.v))].forEach(function (t) { tr.insertCell().textContent = t; });
        });
      });
    }
    document.getElementById("plot-sub").textContent = PART_TEXT[part.id];
    drawRows(document.getElementById("plot"), plotCfg(rows, axis));
    document.getElementById("how").innerHTML = how +
      "<p><b>What is measured.</b> The typical speed of the joints in this part (median over time, in arm lengths per second so that tall and short actors compare), " +
      "relative to the pelvis for head, trunk, arms and hands, and in the room for legs and pelvis. Parts made of two joint groups average them.</p>" +
      "<p>Click an actor’s dot to show their individual recordings; click it again, use Clear selection, or press Escape to clear it.</p>" +
      "<p class=\"muted\">Dashed dots: catherine, whose skeleton tracking is noisier than the others’.</p>";
  }

  function render() {
    S.hover = null; hideTip();
    if (S.screen !== "emotion") return;
    var code = S.primary, title = document.getElementById("emo-title");
    title.textContent = ""; title.style.setProperty("--c", color(code));
    var dot = document.createElement("span"); dot.className = "dot"; title.appendChild(dot); title.appendChild(document.createTextNode(EMO[code].name));
    skel.style.setProperty("--pick", color(code));
    setPart(S.part);
    partButtons.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === S.part)); });
    segButtons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.plot === S.plot)); });
    var timeMode = S.plot === "time";   // "Over time" shows one emotion at a time: the compare chips are hidden
    document.getElementById("compare").hidden = timeMode;
    document.getElementById("plot").toggleAttribute("hidden", timeMode);   // an <svg> has no .hidden property
    document.getElementById("time-view").hidden = !timeMode;
    if (timeMode) { document.getElementById('actor-selection').hidden = true; document.getElementById('recording-detail').hidden = true; }
    if (timeMode) { closeAdd(); renderTime(); } else { timeView.hide(); renderChips(); renderPlot(); }
    syncHash();
  }

  // ---------------------------------------------------------------- over time (timeview.js)
  function renderTime() {
    var part = B.parts.find(function (p) { return p.id === S.part; }), name = EMO[S.primary].name;
    document.getElementById("plot-title").textContent = part.label + " over time in " + name + ": same words, ten actors";
    document.getElementById("plot-sub").textContent = PART_TEXT[part.id];
    timeView.show(name, part.id, color(S.primary), function (T) {
      document.getElementById("plot-sub").textContent = PART_TEXT[part.id] + " Recording " + T.recording + ", read by all 10 actors.";
    });
    document.getElementById("how").innerHTML =
      "<p><b>How to read it.</b> In this recording all 10 actors read the same text. For each actor we take the speed of this body part over time, " +
      "divided by their own typical speed in neutral (×1, dashed line), and stretch it so that the same words line up with sophie’s reading: " +
      "a point on the horizontal axis is the same moment of the text for everyone. The colored line is the median actor and the band covers the middle half " +
      "of the actors (the lowest and highest quarter are left out): where the band is narrow the actors move alike, where it is wide they don’t.</p>" +
      "<p><b>Follow an actor.</b> Choose one in the menu: their line is the thin dark line (light in dark mode) and their skeleton plays on the left, with their own timing. " +
      "Press Play to move through the text, click the chart to jump, or focus the chart and use the arrow keys.</p>" +
      "<p class=\"muted\">Lines use a centered average over about one second, and the vertical axis is logarithmic (×2 and ×0.5 are at the same distance from ×1). Moments beyond the axis are drawn on its edge; the tooltip gives the real value. " +
      "When catherine is followed her line is dashed (noisier tracking). The actor menu shows how many of sophie’s words each actor reads (the others are added, skipped or changed).</p>";
  }

  // ---------------------------------------------------------------- start: #anger?part=... opens that view, anything else the menu
  if (!readHash()) go("menu");
})();
