// main.js
// Carica d3_summary.json e disegna le viste: matrice emozione x parte del corpo (drawMatrix), silhouette (drawSil),
// matrice emozione x unita' del viso (drawFaceMatrix) e griglia speaker x emozione (draw). Dipende da D3 v7 (caricato
// in index.html) e da computeMatrix() di matrix_calc.js, adaptCell() di reference.js e drawSilhouette() di
// silhouette.js (posa in pose.js). Le viste condividono i dati (D), il tooltip (tip), il riferimento (#ref) e i menu
// della griglia (mSel, gSel).
// Per provare la pagina in locale serve un server: python -m http.server

(async function () {
  var info = document.getElementById("info");
  var D;
  try {
    D = window.__DATA__ || await (await fetch("d3_summary.json")).json();
  } catch (e) {
    info.textContent = "Impossibile caricare d3_summary.json. Se hai aperto il file con doppio clic, avvia un server locale: python -m http.server";
    return;
  }
  var EIT = {neutral:"neutro", happiness:"felicità", anger:"rabbia", sadness:"tristezza", contempt:"disprezzo", surprise:"sorpresa", fear:"paura", disgust:"disgusto"};
  var GIT = {brow:"sopracciglia", cheek:"guance", eye:"occhi", jaw:"mascella", mouth:"bocca", nose:"naso"};
  var fmt = function (v, d) { return v == null ? "n/d" : v.toFixed(d == null ? 2 : d).replace(".", ","); };
  var l2 = function (v, nm) { return Math.log2(Math.max(v, 1e-9) / nm); };
  var REFNAME = { all: "neutro (tutte le sequenze)", late: "neutro (solo le ultime)", other: "altre emozioni" };
  var WORLD = D.meta.body_world_groups || [];
  function isWorld(g) { return WORLD.indexOf(g) >= 0; }

  var cells = new Map();
  D.cells.forEach(function (c) { cells.set([c.metric, c.speaker, c.emotion_code, c.group].join("|"), c); });
  var trunc = new Set(D.sequences.filter(function (s) { return s.truncated; }).map(function (s) { return s.speaker + ":" + s.seq; }));
  var emos = D.meta.emotions.filter(function (e) { return e.code > 0; });
  var emoName = function (code) { var e = D.meta.emotions.find(function (x) { return x.code === code; }); return e ? (EIT[e.name] || e.name) : code; };
  document.getElementById("meta").textContent = D.meta.n_sequences + " sequenze · " + D.speakers.length + " speaker · fonti: " + D.meta.sources.join(", ");

  var mSel = document.getElementById("metric"), gSel = document.getElementById("group"), refSel = document.getElementById("ref");
  D.meta.metrics.forEach(function (m) { mSel.add(new Option(m.label + " (" + m.unit + ")", m.id)); });
  // I gruppi del corpo sono nomi di GIUNTI dello scheletro: "braccia" e' il giunto Arm (attacco del braccio, in alto),
  // "avambracci" il giunto ForeArm (gomito), "polsi" il giunto Hand (polso/mano), "spalle" il giunto Shoulder (base del collo).
  var BODY_LABEL = { spalle: "clavicole", braccia: "spalle", avambracci: "gomiti" };
  function bl(g) { return BODY_LABEL[g] || g; }
  var UNITS = {};
  (D.meta.face_units || []).forEach(function (u) { UNITS[u.id] = u; });
  function unitLabel(g) { var u = UNITS[g]; return u ? g + (u.merged ? " (sx+dx)" : "") : (GIT[g] || g); }
  function fillGroups() {
    var dom = D.meta.metrics.find(function (m) { return m.id === mSel.value; }).domain;
    var face = dom === "viso", gs = face ? D.meta.face_groups : D.meta.body_groups, old = gSel.value;
    gSel.innerHTML = "";
    if (face && D.meta.face_units && D.meta.face_units.length) {
      var zones = [];
      D.meta.face_units.forEach(function (u) { if (zones.indexOf(u.zone) < 0) zones.push(u.zone); });
      zones.forEach(function (z) {
        var og = document.createElement("optgroup");
        og.label = GIT[z] || z;
        D.meta.face_units.filter(function (u) { return u.zone === z; }).forEach(function (u) { og.appendChild(new Option(unitLabel(u.id), u.id)); });
        gSel.appendChild(og);
      });
    } else {
      gs.forEach(function (g) { gSel.add(new Option(GIT[g] || bl(g) + (isWorld(g) ? " (nel mondo)" : ""), g)); });
    }
    if (gs.indexOf(old) >= 0) gSel.value = old;
    else if (face && gs.indexOf("jawOpen") >= 0) gSel.value = "jawOpen";
  }
  fillGroups();
  // il ⚠ di qualità dubbia (rumore di tracciamento del BVH) vale solo per le metriche del corpo
  function isFace() { return D.meta.metrics.find(function (m) { return m.id === mSel.value; }).domain === "viso"; }

  var ML = 112, MT = 34, MB = 48, CW = 124, CH = 46;
  var x = d3.scaleLinear().domain([-2, 2]).range([6, CW - 6]).clamp(true);
  var tip = document.getElementById("tip");
  var sel = null;
  var LATE_FROM = 43;   // "ultime sequenze neutre" = numero di sequenza >= 43 (il blocco neutro va da 1 a 64)
  function REF() { return refSel.value; }
  function cellOf(metric, spId, code, group, ref) {   // cella con il riferimento scelto (reference.js)
    ref = ref || REF();
    var others = ref === "other" ? emos.filter(function (e) { return e.code !== code; }).map(function (e) { return cells.get([metric, spId, e.code, group].join("|")); }) : null;
    return adaptCell(cells.get([metric, spId, code, group].join("|")), cells.get([metric, spId, 0, group].join("|")), ref, LATE_FROM, D.meta.min_neutral, others);
  }
  function showAt(ev, html) {
    tip.innerHTML = html;
    tip.style.display = "block"; tip.style.left = (ev.pageX + 14) + "px"; tip.style.top = (ev.pageY + 14) + "px";
  }

  // ------------------------------------------------------------------ griglia speaker x emozione
  function draw() {
    var metric = mSel.value, group = gSel.value, ns = D.speakers.length;
    var W = ML + CW * emos.length + 10, H = MT + CH * ns + MB;
    var svg = d3.select("#svg").attr("width", W).attr("height", H).attr("viewBox", [0, 0, W, H]);
    svg.selectAll("*").remove();

    emos.forEach(function (e, j) {
      svg.append("text").attr("x", ML + j * CW + CW / 2).attr("y", MT - 12).attr("text-anchor", "middle").text(EIT[e.name] || e.name);
    });

    D.speakers.forEach(function (sp, i) {
      var row = svg.append("g").attr("transform", "translate(0," + (MT + i * CH) + ")");
      row.append("text").attr("x", ML - 8).attr("y", CH / 2 + 4).attr("text-anchor", "end")
        .text(sp.name + " (" + sp.id + ")" + (sp.doubtful && !isFace() ? " ⚠" : ""));
      if (sp.doubtful && !isFace()) {
        row.append("rect").attr("x", 1).attr("y", 1).attr("width", ML + CW * emos.length).attr("height", CH - 2)
          .attr("fill", "none").attr("stroke", "var(--muted)").attr("stroke-dasharray", "4 3").attr("rx", 4);
      }
      emos.forEach(function (e, j) {
        var c = cellOf(metric, sp.id, e.code, group);
        var g = row.append("g").attr("transform", "translate(" + (ML + j * CW) + ",0)");
        var chosen = sel && sel.sp === sp.id && sel.code === e.code;
        if (!c || c.ratio == null) {
          g.append("text").attr("class", "muted").attr("x", CW / 2).attr("y", CH / 2 + 4).attr("text-anchor", "middle").text(c && c.low_base ? "base ≈ 0" : "n/d");
          return;
        }
        var lr = c.log2_ratio == null ? 0 : c.log2_ratio, nm = c.ref_mean;
        g.append("rect").attr("x", 2).attr("y", 2).attr("width", CW - 4).attr("height", CH - 4).attr("rx", 3)
          .attr("fill", lr >= 0 ? "var(--orange)" : "var(--blue)").attr("fill-opacity", Math.min(1, Math.abs(lr)) * 0.5)
          .attr("stroke", chosen ? "var(--fg)" : "var(--grid)").attr("stroke-width", chosen ? 2 : 1);
        var b0 = x(l2(c.ref_min, nm)), b1 = x(l2(c.ref_max, nm));
        g.append("rect").attr("x", b0).attr("y", CH / 2 - 9).attr("width", Math.max(2, b1 - b0)).attr("height", 18)
          .attr("fill", "var(--band)").attr("fill-opacity", 0.85);
        c.ticks.forEach(function (t) {                  // medie delle altre emozioni (solo con il riferimento "other")
          var tx = x(l2(t.v, nm));
          g.append("line").attr("x1", tx).attr("x2", tx).attr("y1", CH / 2 + 10).attr("y2", CH / 2 + 15)
            .attr("stroke", "var(--muted)").attr("stroke-width", 1.5);
        });
        g.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", 6).attr("y2", CH - 6)
          .attr("stroke", "var(--fg)").attr("stroke-opacity", 0.35);
        c.values.forEach(function (d) {
          var lv = l2(d.v, nm), px = x(lv), py = CH / 2 + (((d.seq * 37) % 7) - 3) * 2.4, off = Math.abs(lv) > 2;
          var out = d.v > c.ref_max || d.v < c.ref_min;
          var shape = off
            ? g.append("path").attr("d", lv > 0 ? "M-4,-4L3,0L-4,4Z" : "M4,-4L-3,0L4,4Z").attr("transform", "translate(" + px + "," + py + ")")
            : trunc.has(sp.id + ":" + d.seq)
              ? g.append("rect").attr("x", px - 3.5).attr("y", py - 3.5).attr("width", 7).attr("height", 7)
              : g.append("circle").attr("cx", px).attr("cy", py).attr("r", 3.4);
          shape.attr("fill", out ? "var(--fg)" : "var(--bg)").attr("stroke", "var(--fg)").attr("stroke-width", 1);
        });
        (c.excluded || []).forEach(function (d) {
          g.append("text").attr("class", "muted").attr("x", x(l2(d.v, nm))).attr("y", CH / 2 + 4).attr("text-anchor", "middle").text("✕");
        });
        g.append("line").attr("x1", x(lr)).attr("x2", x(lr)).attr("y1", CH / 2 - 14).attr("y2", CH / 2 + 14)
          .attr("stroke", "var(--fg)").attr("stroke-width", 2.5);
        g.append("text").attr("x", 7).attr("y", 14).style("font-size", "10px").text("×" + fmt(c.ratio));
        g.append("text").attr("class", "muted").attr("x", CW - 7).attr("y", CH - 6).attr("text-anchor", "end").style("font-size", "9px").text("n=" + c.n);
        g.append("rect").attr("width", CW).attr("height", CH).attr("fill", "transparent").style("cursor", "pointer")
          .on("mousemove", function (ev) { showTip(ev, c, sp, e); })
          .on("mouseleave", function () { tip.style.display = "none"; })
          .on("click", function () {
            sel = chosen ? null : { sp: sp.id, code: e.code };
            window.dispatchEvent(new CustomEvent("beat:select", { detail: sel ? { speaker: sp.id, emotion_code: e.code, metric: metric, group: group } : null }));
            draw();
          });
      });
    });

    emos.forEach(function (e, j) {
      svg.append("g").attr("class", "axis").attr("transform", "translate(" + (ML + j * CW) + "," + (MT + ns * CH + 4) + ")")
        .call(d3.axisBottom(x).tickValues([-2, -1, 0, 1, 2]).tickFormat(function (d) { return ["¼", "½", "1", "2", "4"][d + 2]; }).tickSize(3));
    });
    var sc = sel && cellOf(metric, sel.sp, sel.code, group), ss = sel && D.speakers.find(function (s) { return s.id === sel.sp; }), se = sel && emos.find(function (e) { return e.code === sel.code; });
    info.textContent = sc && sc.ratio != null ? ss.name + " · " + EIT[se.name] + ": rapporto ×" + fmt(sc.ratio) + " rispetto a " + REFNAME[REF()] + " con n=" + sc.n + ", " + sc.n_above + " sopra e " + sc.n_below + " sotto la fascia di riferimento." : "Clic su una cella per selezionarla.";
    svg.append("text").attr("class", "muted").attr("x", ML + CW * emos.length / 2).attr("y", H - 8).attr("text-anchor", "middle")
      .text("rapporto con la media del riferimento dello speaker: " + REFNAME[REF()] + " (scala log₂)");
  }

  function showTip(ev, c, sp, e) {
    var nt = c.values.filter(function (d) { return trunc.has(sp.id + ":" + d.seq); }).length;
    var h = "<b>" + sp.name + " (" + sp.id + ") · " + (EIT[e.name] || e.name) + "</b><br>n=" + c.n + " · rapporto ×" + fmt(c.ratio) + " rispetto a " + REFNAME[REF()];
    if (REF() === "other") {
      h += "<br>altre emozioni (" + c.ref_n + "): media delle medie " + fmt(c.ref_mean, 3) + "<br>" +
        c.ticks.map(function (t) { return emoName(t.code) + " ×" + fmt(t.v / c.ref_mean); }).join(" · ");
    } else {
      h += "<br>neutro (n=" + c.ref_n + "): media " + fmt(c.ref_mean, 3) + ", min–max " + fmt(c.ref_min, 3) + "–" + fmt(c.ref_max, 3);
    }
    h += "<br>sopra la fascia: " + c.n_above + " · sotto: " + c.n_below;
    if (nt) h += "<br>BVH con frame mancanti: " + nt;
    if (c.excluded && c.excluded.length) h += "<br>esclusa (etichetta dubbia o viso fermo): seq " + c.excluded.map(function (d) { return d.seq; }).join(", ");
    if (sp.doubtful && !isFace()) h += "<br>⚠ speaker con qualità dubbia";
    showAt(ev, h);
  }

  // ------------------------------------------------------------------ silhouette
  var semo = document.getElementById("semo");
  emos.forEach(function (e) { semo.add(new Option(EIT[e.name] || e.name, e.code)); });
  semo.value = "6";   // paura: e' il caso con lo schema piu' netto (testa su, mani giu')
  var bodyMetric = D.meta.metrics.filter(function (m) { return m.domain === "corpo"; })[0].id;
  function valueText(v) {
    return (v.relative ? "relativo al globale del gesto" : "rapporto con " + REFNAME[REF()]) + " ×" + fmt(v.median) +
      " (mediana tra " + v.n + " speaker)<br>speaker sopra ×1: " + v.above + " su " + v.n;
  }
  function drawSil() {
    var code = +semo.value, mode = document.getElementById("mmode").value;
    document.getElementById("scap").textContent = "Misura: " + (mode === "rel" ? "relativo al movimento globale del gesto" : "rapporto con il riferimento") +
      " · riferimento: " + REFNAME[REF()] + ". Bacino e gambe (spostamento nel mondo) sono sempre il rapporto con il riferimento. Cambia misura e riferimento nei menu in alto.";
    var values = {};
    computeMatrix(D, bodyMetric, mode, REF(), LATE_FROM).filter(function (d) { return d.emotion.code === code; }).forEach(function (d) { values[d.group] = d; });
    drawSilhouette(d3.select("#ssvg"), BEAT_POSE, values, {
      groups: D.meta.body_groups, label: function (g) { return bl(g) + (isWorld(g) ? " (nel mondo)" : ""); },
      dom: function (g) { return values[g] && values[g].relative ? 0.2 : 0.5; },
      onHover: function (ev, g, v) {
        showAt(ev, "<b>" + emoName(code) + " · " + bl(g) + "</b><br>" + (v && v.median != null ? valueText(v) : "n/d"));
      },
      onLeave: function () { tip.style.display = "none"; },
      onClick: function (g) { mSel.value = bodyMetric; fillGroups(); gSel.value = g; draw(); }
    });
  }

  // ------------------------------------------------------------------ matrice del corpo (due blocchi)
  var MW = 96, MH = 42, MLM = 92, MTM = 60, GAP = 24;
  function drawMatrix() {
    var mode = document.getElementById("mmode").value;
    var data = computeMatrix(D, bodyMetric, mode, REF(), LATE_FROM), groups = D.meta.body_groups;
    var gest = groups.filter(function (g) { return !isWorld(g); }), world = groups.filter(isWorld);
    var colX = function (g) { var j = groups.indexOf(g); return MLM + j * MW + (isWorld(g) ? GAP : 0); };
    var W = MLM + MW * groups.length + GAP + 10, H = MTM + MH * emos.length + 8;
    var s = d3.select("#msvg").attr("width", W).attr("height", H).attr("viewBox", [0, 0, W, H]);
    s.selectAll("*").remove();
    [[gest, "gesto", "rispetto al bacino" + (mode === "rel" ? " · relativo al globale del gesto" : "")],
     [world, "spostamento del corpo", "nel mondo · rapporto con il riferimento"]].forEach(function (b) {
      if (!b[0].length) return;
      var x0 = colX(b[0][0]) + 4, x1 = colX(b[0][b[0].length - 1]) + MW - 4;
      s.append("text").attr("x", (x0 + x1) / 2).attr("y", 12).attr("text-anchor", "middle").style("font-weight", "600").text(b[1]);
      s.append("text").attr("class", "muted").attr("x", (x0 + x1) / 2).attr("y", 25).attr("text-anchor", "middle").style("font-size", "10px").text(b[2]);
      s.append("line").attr("x1", x0).attr("x2", x1).attr("y1", 31).attr("y2", 31).attr("stroke", "var(--muted)").attr("stroke-opacity", 0.6);
    });
    groups.forEach(function (g) { s.append("text").attr("x", colX(g) + MW / 2).attr("y", MTM - 10).attr("text-anchor", "middle").text(bl(g)); });
    emos.forEach(function (e, i) { s.append("text").attr("x", MLM - 8).attr("y", MTM + i * MH + MH / 2 + 4).attr("text-anchor", "end").text(EIT[e.name] || e.name); });
    data.forEach(function (d) {
      var i = emos.indexOf(d.emotion);
      var g = s.append("g").attr("transform", "translate(" + colX(d.group) + "," + (MTM + i * MH) + ")");
      if (d.median == null) { g.append("text").attr("class", "muted").attr("x", MW / 2).attr("y", MH / 2 + 4).attr("text-anchor", "middle").text("n/d"); return; }
      var lr = Math.log2(d.median), fr = d.above / d.n, coh = fr >= 0.9 || fr <= 0.1, dom = d.relative ? 0.2 : 0.5;
      g.append("rect").attr("x", 2).attr("y", 2).attr("width", MW - 4).attr("height", MH - 4).attr("rx", 3)
        .attr("fill", lr >= 0 ? "var(--orange)" : "var(--blue)").attr("fill-opacity", Math.min(1, Math.abs(lr) / dom) * 0.65)
        .attr("stroke", coh ? "var(--fg)" : "var(--grid)").attr("stroke-width", coh ? 2.2 : 1);
      g.append("text").attr("x", MW / 2).attr("y", 18).attr("text-anchor", "middle").style("font-size", "12px").text("×" + fmt(d.median));
      g.append("text").attr("class", "muted").attr("x", MW / 2).attr("y", 33).attr("text-anchor", "middle").style("font-size", "10px").text(d.above + "/" + d.n + " sopra ×1");
      g.append("rect").attr("width", MW).attr("height", MH).attr("fill", "transparent").style("cursor", "pointer")
        .on("mousemove", function (ev) { showAt(ev, "<b>" + (EIT[d.emotion.name] || d.emotion.name) + " · " + bl(d.group) + "</b><br>" + valueText(d)); })
        .on("mouseleave", function () { tip.style.display = "none"; })
        .on("click", function () {
          mSel.value = bodyMetric; fillGroups(); gSel.value = d.group; draw();
          semo.value = d.emotion.code; drawSil();
          document.getElementById("svg").scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
    });
  }

  // ------------------------------------------------------------------ matrice del viso
  var fmSel = document.getElementById("fmetric"), frSel = document.getElementById("fref");
  D.meta.metrics.filter(function (m) { return m.domain === "viso"; }).forEach(function (m) { fmSel.add(new Option(m.label + " (" + m.unit + ")", m.id)); });
  if (D.meta.metrics.some(function (m) { return m.id === "bs_motion"; })) fmSel.value = "bs_motion";
  var FL = 92, FT = 118, FW = 22, FH = 26, ZG = 10, FDOM = 0.6, FMIN_N = 5;
  function drawFaceMatrix() {
    var metric = fmSel.value, ref = frSel.value, units = D.meta.face_units || [];
    var svg = d3.select("#fsvg");
    svg.selectAll("*").remove();
    if (!units.length) return;
    var ux = {}, xx = FL, zones = [];
    units.forEach(function (u, k) {
      if (k && u.zone !== units[k - 1].zone) xx += ZG;
      if (!zones.length || zones[zones.length - 1].zone !== u.zone) zones.push({ zone: u.zone, x0: xx });
      ux[u.id] = xx; zones[zones.length - 1].x1 = xx + FW; xx += FW;
    });
    var W = xx + 12, H = FT + FH * emos.length + 8;
    svg.attr("width", W).attr("height", H).attr("viewBox", [0, 0, W, H]);
    var mlabel = D.meta.metrics.find(function (m) { return m.id === metric; }).label;
    var data = computeMatrix(D, metric, "abs", ref, LATE_FROM, units.map(function (u) { return u.id; }));
    zones.forEach(function (z) {
      svg.append("text").attr("class", "muted").attr("x", (z.x0 + z.x1) / 2).attr("y", 12).attr("text-anchor", "middle").text(GIT[z.zone] || z.zone);
      svg.append("line").attr("x1", z.x0 + 1).attr("x2", z.x1 - 1).attr("y1", 18).attr("y2", 18).attr("stroke", "var(--muted)").attr("stroke-opacity", 0.6);
    });
    units.forEach(function (u) {
      svg.append("text").attr("transform", "translate(" + (ux[u.id] + FW / 2 + 3) + "," + (FT - 6) + ") rotate(-60)").style("font-size", "10px").text(u.id);
    });
    emos.forEach(function (e, i) { svg.append("text").attr("x", FL - 8).attr("y", FT + i * FH + FH / 2 + 4).attr("text-anchor", "end").text(EIT[e.name] || e.name); });
    data.forEach(function (d) {
      var i = emos.indexOf(d.emotion), g = svg.append("g").attr("transform", "translate(" + ux[d.group] + "," + (FT + i * FH) + ")");
      var few = d.median == null || d.n < FMIN_N;
      var lr = few ? 0 : Math.log2(d.median), fr = few ? 0.5 : d.above / d.n, coh = !few && d.n >= 8 && (fr >= 0.9 || fr <= 0.1);
      g.append("rect").attr("x", 1).attr("y", 1).attr("width", FW - 2).attr("height", FH - 2).attr("rx", 2)
        .attr("fill", few ? "var(--grid)" : (lr >= 0 ? "var(--orange)" : "var(--blue)"))
        .attr("fill-opacity", few ? 0.5 : Math.min(1, Math.abs(lr) / FDOM) * 0.8)
        .attr("stroke", coh ? "var(--fg)" : "var(--grid)").attr("stroke-width", coh ? 2 : 1);
      g.append("rect").attr("width", FW).attr("height", FH).attr("fill", "transparent").style("cursor", "pointer")
        .on("mousemove", function (ev) {
          showAt(ev, "<b>" + (EIT[d.emotion.name] || d.emotion.name) + " · " + unitLabel(d.group) + "</b><br>" + mlabel + "<br>" +
            (few ? "rapporto calcolabile solo per " + d.n + " speaker (base ≈ 0 negli altri)" :
              "rapporto con " + REFNAME[ref] + " ×" + fmt(d.median) + " (mediana tra " + d.n + " speaker)<br>speaker sopra ×1: " + d.above + " su " + d.n));
        })
        .on("mouseleave", function () { tip.style.display = "none"; })
        .on("click", function () {                     // la griglia passa a questa unita' con lo stesso riferimento
          refSel.value = ref; mSel.value = metric; fillGroups(); gSel.value = d.group;
          draw(); drawMatrix(); drawSil();
          document.getElementById("svg").scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
    });
  }

  document.getElementById("mmode").addEventListener("change", function () { drawMatrix(); drawSil(); });
  semo.addEventListener("change", drawSil);
  refSel.addEventListener("change", function () { draw(); drawMatrix(); drawSil(); });
  fmSel.addEventListener("change", drawFaceMatrix);
  frSel.addEventListener("change", drawFaceMatrix);
  mSel.addEventListener("change", function () { fillGroups(); draw(); });
  gSel.addEventListener("change", draw);
  draw();
  drawMatrix();
  drawSil();
  drawFaceMatrix();
})();
