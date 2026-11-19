// face_main.js (pagina face.html: la prima versione con le schede Body e Face; la pagina principale e' index.html)
// State of the page (tab, emotions, selected body part / face zone / face movement, measure, baseline, highlighted actor)
// and drawing of the two views. Data: window.VIZ1_DATA (data/web_data.js, made by pipeline/export_web_data.py).
(function () {
  var D = window.VIZ1_DATA;
  var PART_TEXT = {
    head: "Neck and head joints.",
    trunk: "Spine, and the collarbones at the base of the neck.",
    arms: "Shoulders (where the arm attaches) and elbows.",
    hands: "Wrists and the 46 finger joints.",
    legs: "Pelvis and legs, measured in the room: walking and shifting weight."
  };
  var REF = { neutral: "their neutral", others: "their other emotions" };
  var S = { tab: "body", emotions: new Set(D.emotions.map(function (e) { return e.code; })), part: "hands", zone: "mouth",
            move: "smile", measure: "intensity", baseline: "neutral", hover: null, pinned: null };
  var NAME = {}, DOUBT = {};
  D.actors.forEach(function (a) { NAME[a.id] = a.name; DOUBT[a.id] = a.doubtful; });
  var tipEl = document.getElementById("tip");
  function tip(ev, html) {
    if (html != null) tipEl.innerHTML = html;
    tipEl.hidden = false;
    var p = tipPoint(ev), x = p[0] + 14, y = p[1] + 14;   // a11y.js: mouse position, or next to the focused dot
    if (x + tipEl.offsetWidth > window.innerWidth - 8) x = p[0] - tipEl.offsetWidth - 14;
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
  }
  function hideTip() { tipEl.hidden = true; }
  function clearActor() {
    S.hover = null; S.pinned = null; hideTip();
    ['body-plot', 'face-plot'].forEach(function (id) { document.getElementById(id).__focusKey = null; });
    redrawPlots();
  }
  document.getElementById('clear-actor').addEventListener('click', clearActor);
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') clearActor(); });
  function emoRows() { return D.emotions.filter(function (e) { return S.emotions.has(e.code); }); }
  function rowsFrom(table, withDoubt) {
    return emoRows().map(function (e) {
      var r = table[e.code];
      return { key:e.code, label: e.name, values: D.actors.map(function (a) {
        return { id: a.id, name: a.name, v: r[a.id], n: D.counts[a.id][e.code], doubtful: withDoubt && a.doubtful };
      }) };
    });
  }
  function plotCfg(rows, refLabel) {
    return { rows: rows, refLabel: refLabel, highlight: S.hover != null ? S.hover : S.pinned, pinned:S.pinned, tip: tip, hideTip: hideTip, onClear:clearActor,
      onHover: function (id) { if (S.hover === id) return; S.hover = id; redrawPlots(); },
      onPick: function (id) { S.pinned = S.pinned === id ? null : id; S.hover = null; hideTip(); redrawPlots(); } };
  }

  // ---------------------------------------------------------------- emotions filter and tabs
  var boxes = document.getElementById("emotion-boxes");
  D.emotions.forEach(function (e) {
    var lab = document.createElement("label"), inp = document.createElement("input");
    inp.type = "checkbox"; inp.checked = true; inp.id = "emo-" + e.code;
    inp.addEventListener("change", function () { if (inp.checked) S.emotions.add(e.code); else S.emotions.delete(e.code); render(); });
    lab.appendChild(inp); lab.appendChild(document.createTextNode(e.name)); boxes.appendChild(lab);
  });
  function setTab(t) {
    S.tab = t;
    ["body", "face"].forEach(function (k) {
      document.getElementById("tab-" + k).setAttribute("aria-selected", String(k === t));
      document.getElementById("view-" + k).hidden = k !== t;
    });
    try { history.replaceState(null, "", "#" + t); } catch (e) {}
    render();
  }
  document.getElementById("tab-body").addEventListener("click", function () { setTab("body"); });
  document.getElementById("tab-face").addEventListener("click", function () { setTab("face"); });

  // ---------------------------------------------------------------- body
  var setPart = initSkeleton(document.getElementById("skeleton"), function (p) { S.part = p; render(); });
  var partButtons = document.getElementById("part-buttons");
  D.body.parts.forEach(function (p) {
    var b = document.createElement("button"); b.type = "button"; b.textContent = p.label; b.dataset.id = p.id;
    b.addEventListener("click", function () { S.part = p.id; render(); });
    partButtons.appendChild(b);
  });
  function renderBody() {
    var part = D.body.parts.find(function (p) { return p.id === S.part; });
    setPart(S.part);
    partButtons.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === S.part)); });
    document.getElementById("body-title").textContent = part.label + ": how much it moves";
    document.getElementById("body-sub").textContent = PART_TEXT[part.id] + " Typical speed, compared with each actor’s neutral recordings.";
    drawDotPlot(document.getElementById("body-plot"), plotCfg(rowsFrom(D.body.ratio[part.id], true), REF.neutral));
  }

  // ---------------------------------------------------------------- face
  var setZone = initFace(document.getElementById("face"), function (z) { S.zone = z; S.move = movesOf(z)[0].id; render(); });
  var zoneButtons = document.getElementById("zone-buttons");
  D.face.zones.forEach(function (z) {
    var b = document.createElement("button"); b.type = "button"; b.textContent = z.label; b.dataset.id = z.id;
    b.addEventListener("click", function () { S.zone = z.id; S.move = movesOf(z.id)[0].id; render(); });
    zoneButtons.appendChild(b);
  });
  function movesOf(z) { return D.face.movements.filter(function (m) { return m.zone === z; }); }
  document.getElementById("face-measure").addEventListener("change", function (ev) { S.measure = ev.target.value; render(); });
  document.getElementById("face-baseline").addEventListener("change", function (ev) { S.baseline = ev.target.value; render(); });

  function renderFace() {
    var zone = D.face.zones.find(function (z) { return z.id === S.zone; }), moves = movesOf(S.zone);
    var data = D.face.ratio[S.measure][S.baseline], ref = REF[S.baseline];
    setZone(S.zone);
    zoneButtons.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.id === S.zone)); });
    document.getElementById("face-title").textContent = zone.label;
    document.getElementById("face-sub").textContent = "Median actor for each movement · " +
      (S.measure === "intensity" ? "intensity" : "movement") + " compared with " + ref + ".";
    var tab = document.getElementById("face-table");
    tab.textContent = "";
    var thead = tab.createTHead().insertRow();
    thead.appendChild(document.createElement("th"));
    moves.forEach(function (m) {
      // the column header is a real button (keyboard); clicking any cell of the column does the same with the mouse
      var th = document.createElement("th"); th.className = "col" + (m.id === S.move ? " on" : ""); th.scope = "col";
      var hb = document.createElement("button"); hb.type = "button"; hb.textContent = m.label;
      hb.setAttribute("aria-pressed", String(m.id === S.move)); th.appendChild(hb);
      th.title = "Blendshape " + m.unit;
      th.addEventListener("click", function () {
        var kb = document.activeElement === hb;   // the table is rebuilt: give the focus back to the new header button
        S.move = m.id; render();
        if (kb) { var nb = document.querySelector("#face-table th.col.on button"); if (nb) nb.focus(); }
      });
      thead.appendChild(th);
    });
    var tb = tab.createTBody();
    emoRows().forEach(function (e) {
      var tr = tb.insertRow(), th = document.createElement("th");
      th.scope = "row"; th.textContent = e.name; tr.appendChild(th);
      moves.forEach(function (m) {
        var td = tr.insertCell(), v = D.actors.map(function (a) { return data[m.id][e.code][a.id]; }).filter(function (x) { return x != null; });
        td.className = m.id === S.move ? "on" : "";
        td.addEventListener("click", function () { S.move = m.id; render(); });
        if (!v.length) { td.textContent = "n/a"; return; }
        var med = d3.median(v), lr = Math.log2(med), a = Math.min(1, Math.abs(lr) / 0.5) * 0.55;
        td.style.background = "color-mix(in srgb, " + (lr >= 0 ? "var(--up)" : "var(--down)") + " " + Math.round(a * 100) + "%, var(--surface))";
        td.innerHTML = "×" + med.toFixed(2) + "<small>" + v.filter(function (x) { return x > 1; }).length + "/" + v.length + " above</small>";
      });
    });
    if (!emoRows().length) { var r = tb.insertRow().insertCell(); r.colSpan = moves.length + 1; r.textContent = "Select at least one emotion above."; }
    var mv = D.face.movements.find(function (m) { return m.id === S.move; });
    document.getElementById("move-title").textContent = mv.label + ": every actor";
    drawDotPlot(document.getElementById("face-plot"), plotCfg(rowsFrom(data[mv.id], false), ref));
  }

  function redrawPlots() {
    document.getElementById('actor-selection').hidden = S.pinned == null;
    document.getElementById('selected-actor').textContent = S.pinned == null ? '' : 'Selected actor: ' + NAME[S.pinned];
    if (S.tab === "body") drawDotPlot(document.getElementById("body-plot"), plotCfg(rowsFrom(D.body.ratio[S.part], true), REF.neutral));
    else drawDotPlot(document.getElementById("face-plot"), plotCfg(rowsFrom(D.face.ratio[S.measure][S.baseline][S.move], false), REF[S.baseline]));
  }
  function render() { S.hover = null; hideTip(); if (S.tab === "body") renderBody(); else renderFace(); redrawPlots(); }
  setTab(location.hash === "#body" ? "body" : "face");   // pagina del viso (face.html): parte dalla scheda Face
})();
