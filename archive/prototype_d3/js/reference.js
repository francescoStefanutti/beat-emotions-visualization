// reference.js
// Riferimento dei rapporti. Tre scelte:
//   ref = "all"   : tutte le sequenze neutre campionate (rapporti gia' calcolati nel JSON)
//   ref = "late"  : solo le neutre con numero di sequenza >= lateFrom, cioe' le piu' vicine nel tempo alle
//                   emozioni (registrate dopo il blocco neutro)
//   ref = "other" : le altre emozioni dello stesso speaker (media delle loro medie, ogni emozione con lo stesso
//                   peso; rapporto gia' nel JSON come ratio_other). Toglie l'effetto del blocco neutro registrato
//                   a parte e mostra cio' che e' specifico di un'emozione.
// adaptCell(c, c0, ref, lateFrom, minNeutral, others) -> copia della cella emotiva c con, per il riferimento scelto:
//   ratio, log2_ratio, ref_n, ref_mean, ref_min, ref_max (la "fascia" del riferimento), n_above, n_below,
//   low_base e ticks. c0 = cella neutra (emotion_code 0) dello stesso speaker, metrica e gruppo;
//   others = celle delle altre emozioni (serve solo con "other", per la fascia e i ticks).
// Fascia: con il neutro = min-max delle sequenze neutre; con le altre emozioni = min-max delle loro medie
// (ticks = le singole medie, {code, v}). Con "late" servono almeno 3 sequenze neutre recenti; sotto la soglia
// minima (minNeutral[metrica]) il rapporto e' null, come per "base ~ 0" nell'export.
function adaptCell(c, c0, ref, lateFrom, minNeutral, others) {
  if (!c || c.emotion_code === 0) return c;
  var out = Object.assign({}, c), floor = (minNeutral && minNeutral[c.metric]) || 0;
  var mean = function (a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; };
  var ratio = null, lo = null, hi = null;
  out.ticks = [];
  if (ref === "late") {
    var nv = c0 ? c0.values.filter(function (d) { return d.seq >= lateFrom; }).map(function (d) { return d.v; }) : [];
    out.ref_n = nv.length;
    out.ref_mean = nv.length ? mean(nv) : null;
    if (nv.length >= 3 && out.ref_mean > floor) {
      ratio = c.mean / out.ref_mean; lo = Math.min.apply(null, nv); hi = Math.max.apply(null, nv);
    }
    out.low_base = nv.length >= 3 && ratio == null;
  } else if (ref === "other") {
    out.ticks = (others || []).filter(function (o) { return o && o.n; }).map(function (o) { return { code: o.emotion_code, v: o.mean }; });
    out.ref_n = c.other_n;
    out.ref_mean = c.other_mean;
    if (c.ratio_other != null) {
      ratio = c.ratio_other;
      if (out.ticks.length) {                      // la fascia serve solo alla griglia, che passa le altre celle
        var tv = out.ticks.map(function (t) { return t.v; });
        lo = Math.min.apply(null, tv); hi = Math.max.apply(null, tv);
      }
    }
    out.low_base = c.other_mean != null && c.ratio_other == null;
  } else {
    out.ref_n = c.neutral_n; out.ref_mean = c.neutral_mean;
    ratio = c.ratio; lo = c.neutral_min; hi = c.neutral_max;
  }
  out.ratio = ratio;
  out.log2_ratio = ratio > 0 ? Math.log2(ratio) : null;
  out.ref_min = ratio == null ? null : lo;
  out.ref_max = ratio == null ? null : hi;
  if (ref !== "all") {
    out.n_above = ratio == null || hi == null ? null : c.values.filter(function (d) { return d.v > hi; }).length;
    out.n_below = ratio == null || lo == null ? null : c.values.filter(function (d) { return d.v < lo; }).length;
  }
  return out;
}
