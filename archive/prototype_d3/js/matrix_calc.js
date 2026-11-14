// matrix_calc.js
// Calcolo (senza disegno) dei valori delle matrici emozione x parte del corpo ed emozione x unita' del viso.
// computeMatrix(D, metric, mode, ref, lateFrom, groups) -> lista di {emotion, group, n, median, above, relative}
//   D      = contenuto di d3_summary.json
//   metric = id della metrica (es. "pos_norm_median", "bs_motion")
//   ref, lateFrom = riferimento ("all", "late" o "other"), vedi reference.js
//   mode   = "abs" (rapporto con il riferimento) oppure "rel" (diviso per il movimento globale della cella)
//   groups = colonne (default: D.meta.body_groups)
// Modalita' "rel": per ogni speaker ed emozione il movimento globale e' la media geometrica dei rapporti dei soli
// gruppi del gesto (misurati nel sistema del bacino); i gruppi in D.meta.body_world_groups (bacino e gambe, nel
// mondo) misurano lo spostamento del corpo, non entrano nel globale e restano come rapporto con il riferimento
// (relative = false). La cella finale e' la mediana tra gli speaker; "above" = quanti speaker stanno sopra 1.

function computeMatrix(D, metric, mode, ref, lateFrom, groups) {
  groups = groups || D.meta.body_groups;
  var world = D.meta.body_world_groups || [];
  var gest = groups.filter(function (g) { return world.indexOf(g) < 0; });
  var emos = D.meta.emotions.filter(function (e) { return e.code > 0; });
  var by = {}, neu = {};
  D.cells.forEach(function (c) { if (c.metric === metric && c.emotion_code === 0) neu[c.speaker + "|" + c.group] = c; });
  D.cells.forEach(function (c0) {
    if (c0.metric !== metric || c0.emotion_code === 0) return;
    var c = adaptCell(c0, neu[c0.speaker + "|" + c0.group], ref, lateFrom, D.meta.min_neutral);   // riferimento (reference.js)
    if (c.ratio == null || !(c.ratio > 0)) return;
    var k = c.speaker + "|" + c.emotion_code;
    (by[k] = by[k] || {})[c.group] = c.ratio;
  });
  var out = [];
  emos.forEach(function (e) {
    var per = {};
    groups.forEach(function (g) { per[g] = []; });
    D.speakers.forEach(function (sp) {
      var r = by[sp.id + "|" + e.code];
      if (!r) return;
      var glob = null;
      if (mode === "rel" && gest.length && gest.every(function (g) { return r[g] != null; })) {   // serve il quadro completo del gesto
        glob = Math.exp(gest.reduce(function (s, g) { return s + Math.log(r[g]); }, 0) / gest.length);
      }
      groups.forEach(function (g) {
        if (r[g] == null) return;
        var rel = mode === "rel" && world.indexOf(g) < 0;
        if (rel && glob == null) return;
        per[g].push(rel ? r[g] / glob : r[g]);
      });
    });
    groups.forEach(function (g) {
      var v = per[g].slice().sort(function (a, b) { return a - b; }), n = v.length;
      var med = n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : null;
      out.push({ emotion: e, group: g, n: n, median: med, above: v.filter(function (z) { return z > 1; }).length,
                 relative: mode === "rel" && world.indexOf(g) < 0 });
    });
  });
  return out;
}
