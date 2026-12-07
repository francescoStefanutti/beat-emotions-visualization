// Persistent dots keyed by condition + actor (L5, P5/P7). Hover only updates emphasis;
// data changes update the axis first, then move the same dots to their new positions.
function drawRows(svgNode, cfg) {
  var W = 680, L = 104, R = 170, T = 38, RH = 64, B = 44;
  var rows = cfg.rows, ax = cfg.axis, H = T + Math.max(1, rows.length) * RH + B;
  var svg = d3.select(svgNode), state = svgNode.__rowsChart;
  if (!state) {
    state = svgNode.__rowsChart = {};
    state.axis = svg.append('g').attr('class', 'chart-axis').attr('pointer-events', 'none');
    state.rows = svg.append('g').attr('class', 'chart-rows').attr('pointer-events', 'none');
    state.link = svg.append('polyline').attr('class', 'actor-link').attr('fill', 'none')
      .attr('stroke', 'var(--ink)').attr('stroke-width', 1.2).attr('stroke-dasharray', '3 3').attr('pointer-events', 'none');
    state.recordings = svg.append('g').attr('class', 'recording-ticks');
    state.dots = svg.append('g').attr('class', 'actor-dots');
  }
  state.cfg = cfg;
  var linear = ax.type === 'linear';
  var x = (linear ? d3.scaleLinear() : d3.scaleLog()).domain(ax.domain).range([L, W - R]);
  function valid(v) { return v != null && Number.isFinite(v) && (linear ? v >= 0 : v > 0); }
  function cx(v) { return x(Math.max(ax.domain[0], Math.min(ax.domain[1], v))); }
  function outside(v) { return v < ax.domain[0] || v > ax.domain[1]; }
  var dots = [], records = [];
  rows.forEach(function (row, i) {
    var cy = T + i * RH + RH / 2, key = row.key == null ? row.label : row.key;
    row.__cy = cy; row.__key = key;
    row.values.filter(function (d) { return valid(d.v); }).forEach(function (d) {
      dots.push(Object.assign({}, d, { key: key + '|' + d.id, color: cfg.dotColor ? cfg.dotColor(d) : row.color,
        row: key, rowIndex: i, cy: cy + (((d.id * 3) % 7) - 3) * 3 - 4 }));
    });
    (row.recordings || []).forEach(function (d) {
      records.push(Object.assign({}, d, { key: key + '|' + d.seq, cy: cy + 23, color: row.color, label: row.label }));
    });
  });
  // The signature excludes hover and pin styling, so pointer movement cannot interrupt an animation.
  var signature = JSON.stringify([ax.type, ax.domain, ax.label, rows.map(function (r) { return [r.__key, r.right]; }),
    dots.map(function (d) { return [d.key, d.v, d.color]; }), records.map(function (d) { return [d.key, d.v]; })]);
  var changed = signature !== state.signature, animate = changed && state.signature != null &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function layout(sel, delay, duration) { return animate ? sel.transition('layout').delay(delay || 0).duration(duration || 320) : sel; }
  if (changed) {
    state.signature = signature;
    svg.selectAll('*').interrupt('layout');
    svg.attr('viewBox', [0, 0, W, H]);
    var ticks = state.axis.selectAll('g.tick').data(ax.ticks, function (d) { return d; });
    ticks.exit().remove();
    var te = ticks.enter().append('g').attr('class', 'tick').attr('opacity', 0);
    te.append('line'); te.append('text').attr('class', 'data').attr('text-anchor', 'middle');
    ticks = te.merge(ticks);
    layout(ticks, 0, 150).attr('opacity', 1).attr('transform', function (t) { return 'translate(' + x(t) + ',0)'; });
    ticks.select('line').attr('y1', T - 8).attr('y2', H - B + 4)
      .attr('stroke', function (t) { return t === ax.ref ? 'var(--ink)' : 'var(--line)'; })
      .attr('stroke-opacity', function (t) { return t === ax.ref ? 0.55 : 1; }).attr('stroke-width', function (t) { return t === ax.ref ? 1.5 : 1; });
    ticks.select('text').attr('y', H - B + 18).text(ax.tickText);
    var captions = [
      {id:'less', x:L, y:T - 18, anchor:'start', text:'← less'},
      {id:'more', x:W - R, y:T - 18, anchor:'end', text:'more →'},
      {id:'label', x:(L + W - R) / 2, y:H - 6, anchor:'middle', text:ax.label}
    ];
    if (ax.ref != null) captions.push({id:'ref', x:x(ax.ref), y:T - 18, anchor:'middle', text:ax.refText});
    state.axis.selectAll('text.caption').data(captions, function (d) { return d.id; }).join('text')
      .attr('class', function (d) { return d.id === 'label' ? 'caption axis-label' : 'caption'; }).attr('x', function (d) { return d.x; }).attr('y', function (d) { return d.y; })
      .attr('text-anchor', function (d) { return d.anchor; }).text(function (d) { return d.text; });
    var rr = state.rows.selectAll('g.row').data(rows, function (r) { return r.__key; });
    layout(rr.exit(), 0, 120).attr('opacity', 0).remove();
    var re = rr.enter().append('g').attr('class', 'row').attr('opacity', 0)
      .attr('transform', function (r) { return 'translate(0,' + r.__cy + ')'; });
    re.append('line').attr('class', 'separator').attr('x1', 8).attr('x2', W - 8).attr('y1', -RH / 2).attr('y2', -RH / 2).attr('stroke', 'var(--line)');
    re.append('circle').attr('class', 'bullet').attr('cx', 14).attr('r', 5);
    re.append('text').attr('class', 'strong row-label').attr('x', L - 12).attr('y', 4).attr('text-anchor', 'end');
    re.append('rect').attr('class', 'iqr').attr('y', -19).attr('height', 30).attr('rx', 4);
    re.append('line').attr('class', 'median').attr('y1', -23).attr('y2', 15).attr('stroke', 'var(--ink)').attr('stroke-width', 3).attr('stroke-linecap', 'round');
    re.append('text').attr('class', 'strong data summary').attr('x', W - R + 14).attr('y', -2).style('font-size', '13px');
    re.append('text').attr('class', 'count').attr('x', W - R + 14).attr('y', 13);
    re.append('text').attr('class', 'empty-row').attr('x', L + 8).attr('y', 4).text('no data');
    rr = re.merge(rr);
    layout(rr, 160).attr('opacity', 1).attr('transform', function (r) { return 'translate(0,' + r.__cy + ')'; });
    rr.select('.separator').attr('opacity', function (r, i) { return i ? 0.6 : 0; });
    rr.select('.bullet').attr('fill', function (r) { return r.color; }).attr('visibility', cfg.noBullet ? 'hidden' : 'visible');
    rr.select('.row-label').text(function (r) { return r.label; });
    rr.each(function (r) {
      var g = d3.select(this), v = r.values.map(function (d) { return d.v; }).filter(valid).sort(d3.ascending);
      g.select('.empty-row').attr('visibility', v.length ? 'hidden' : 'visible');
      g.select('.iqr').attr('visibility', v.length ? 'visible' : 'hidden').attr('fill', cfg.grayBand ? 'var(--band)' : r.color).attr('fill-opacity', cfg.grayBand ? 1 : 0.16);
      g.select('.median').attr('visibility', v.length ? 'visible' : 'hidden');
      if (v.length) {
        layout(g.select('.iqr'), 160).attr('x', cx(d3.quantile(v, 0.25))).attr('width', Math.max(2, cx(d3.quantile(v, 0.75)) - cx(d3.quantile(v, 0.25))));
        layout(g.select('.median'), 160).attr('x1', cx(d3.median(v))).attr('x2', cx(d3.median(v)));
      }
      g.select('.summary').text(r.right[0]); g.select('.count').text(r.right[1]);
    });
    state.axis.selectAll('text.empty-chart').data(rows.length ? [] : [0]).join('text').attr('class', 'empty-chart')
      .attr('x', W / 2).attr('y', T + 24).attr('text-anchor', 'middle').text('Select at least one emotion above.');
  }
  var marks = state.dots.selectAll('g.dot').data(dots, function (d) { return d.key; });
  if (changed) {
    marks.exit().attr('pointer-events', 'none').attr('tabindex', -1).attr('aria-hidden', 'true');
    layout(marks.exit(), 0, 120).attr('opacity', 0).remove();
  }
  var entering = marks.enter().append('g').attr('class', 'dot').style('cursor', 'pointer').attr('opacity', 0)
    .each(function (d) { this.__xy = [cx(d.v), d.cy]; }).attr('transform', function (d) { return 'translate(' + cx(d.v) + ',' + d.cy + ')'; });
  entering.append('circle').attr('class', 'dot-hit').attr('r', 10).attr('fill', 'transparent');
  entering.append('circle').attr('class', 'dot-circle');
  entering.append('path').attr('class', 'dot-triangle');
  entering.append('text').attr('class', 'ink name').attr('x', 9).attr('y', -9).style('font-size', '11px').attr('pointer-events', 'none');
  marks = entering.merge(marks).attr('pointer-events', null).attr('aria-hidden', null)
    .attr('data-actor', function (d) { return d.id; }).attr('data-row', function (d) { return d.row; });
  function link() {
    var points = [];
    marks.each(function (d) { if (d.id === state.cfg.highlight) points.push({i:d.rowIndex, xy:this.__xy}); });
    points.sort(function (a,b) { return a.i - b.i; });
    state.link.attr('points', points.map(function (p) { return p.xy.join(','); }).join(' ')).attr('opacity', points.length > 1 ? 0.7 : 0);
  }
  if (changed) {
    if (animate) marks.transition('layout').delay(160).duration(340).attr('opacity', 1).attrTween('transform', function (d) {
      var node = this, interp = d3.interpolateArray(node.__xy, [cx(d.v), d.cy]);
      return function (t) { node.__xy = interp(t); link(); return 'translate(' + node.__xy.join(',') + ')'; };
    });
    else marks.attr('opacity', 1).each(function (d) { this.__xy = [cx(d.v), d.cy]; }).attr('transform', function (d) { return 'translate(' + this.__xy.join(',') + ')'; });
  }
  var hl = cfg.highlight;
  marks.style('opacity', function (d) { return hl == null || d.id === hl ? 1 : 0.22; })
    .attr('aria-pressed', function (d) { return String(d.id === cfg.pinned); });
  marks.select('.dot-circle').attr('visibility', function (d) { return outside(d.v) ? 'hidden' : 'visible'; }).attr('r', function (d) { return d.id === hl ? 7 : 5.5; });
  marks.select('.dot-triangle').attr('visibility', function (d) { return outside(d.v) ? 'visible' : 'hidden'; })
    .attr('d', function (d) { return d.v > ax.domain[1] ? 'M-5,-6L6,0L-5,6Z' : 'M5,-6L-6,0L5,6Z'; });
  marks.selectAll('.dot-circle,.dot-triangle').attr('fill', function () { return d3.select(this.parentNode).datum().color; })
    .attr('stroke', function () { var d = d3.select(this.parentNode).datum(); return d.id === hl ? 'var(--ink)' : 'color-mix(in srgb, ' + d.color + ' 60%, var(--dot-edge))'; })
    .attr('stroke-width', function () { return d3.select(this.parentNode).datum().id === hl ? 2 : 1.5; })
    .attr('stroke-dasharray', null);
  marks.select('.name').text(function (d) { return d.name; }).attr('visibility', function (d) { return d.id === hl ? 'visible' : 'hidden'; });
  var ticks = state.recordings.selectAll('g.recording').data(records, function (d) { return d.key; }).join(function (enter) {
    var g = enter.append('g').attr('class', 'recording'); g.append('path'); g.append('title'); return g;
  });
  ticks.attr('transform', function (d) { return 'translate(' + cx(d.v) + ',' + d.cy + ')'; });
  ticks.select('path').attr('d', function (d) { return outside(d.v) ? (d.v > ax.domain[1] ? 'M-4,-4L3,0L-4,4' : 'M4,-4L-3,0L4,4') : 'M0,-4V4'; })
    .attr('fill', 'none').attr('stroke', 'var(--ink)').attr('stroke-width', 1.4);
  ticks.select('title').text(function (d) { return 'Recording ' + d.seq + ' · ' + d.label + ': ' + d.v.toFixed(3) + ' ' + (cfg.recordingUnit || ''); });
  function tipHtml(d) { return d.tip + (outside(d.v) ? '<br>(beyond the axis)' : ''); }
  keyboardDots(svgNode, marks, cfg, tipHtml);
  marks.on('mouseenter', function (ev, d) { cfg.onHover(d.id); cfg.tip(ev, tipHtml(d)); })
    .on('mousemove', function (ev) { cfg.tip(ev, null); })
    .on('mouseleave', function () { cfg.onHover(null); cfg.hideTip(); })
    .on('click', function (ev, d) { ev.stopPropagation(); cfg.onPick(d.id); });
  // Also clear on leaving the SVG/window; this covers gaps and interrupted pointer events.
  svg.on('mouseleave.highlight', function () { state.cfg.onHover(null); state.cfg.hideTip(); });
  svg.on('click.clear', function () { if (state.cfg.onClear) state.cfg.onClear(); });
  svgNode.__clearHover = function () { state.cfg.onHover(null); state.cfg.hideTip(); };
  if (!svgNode.__blurBound) {
    window.addEventListener('blur', function () { svgNode.__clearHover(); }); svgNode.__blurBound = true;
  }
  link(); restoreDotFocus(svgNode, marks);
}
