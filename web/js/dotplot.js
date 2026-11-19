// The Face page shares the persistent, keyboard-accessible renderer with the body page.
function drawDotPlot(svgNode, cfg) {
  var rows = cfg.rows.map(function (r) {
    var vals = r.values.filter(function (d) { return d.v != null && d.v > 0; }).map(function (d) { return d.v; });
    return { key: r.key == null ? r.label : r.key, label: r.label, color: 'var(--mark)',
      right: [vals.length ? '×' + d3.median(vals).toFixed(2) : '', vals.length ? vals.filter(function (v) { return v > 1; }).length + ' of ' + vals.length + ' actors above ×1' : ''],
      values: r.values.map(function (d) {
        return Object.assign({}, d, {tip: '<b>' + d.name + '</b> · ' + r.label + '<br>×' + (d.v == null ? 'n/a' : d.v.toFixed(2)) +
          ' compared with ' + cfg.refLabel + (d.n ? '<br>' + d.n + ' recordings' : '') + (d.doubtful ? '<br>noisier skeleton tracking' : '')});
      }) };
  });
  drawRows(svgNode, Object.assign({}, cfg, {rows: rows, grayBand:true, noBullet:true,
    dotColor:function (d) { return d.v > 1 ? 'var(--up)' : 'var(--down)'; },
    axis:{domain:[Math.pow(2,-1.5),Math.pow(2,1.5)], ticks:[0.5,0.7,1,1.4,2], tickText:function (v) { return '×' + v; },
      ref:1, refText:'×1 = like ' + cfg.refLabel, label:'ratio with ' + cfg.refLabel + ' (log scale)'} }));
}
