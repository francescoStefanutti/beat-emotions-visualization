// overview.js
// initOverview(container, cfg) -> { render() }
// Overview first (L1), small multiples on one shared scale (L3), a tiny distribution in each matrix cell (L8):
// one row per emotion, one column per body part. Each cell shows the 10 actors' ratio to their own neutral speed on
// the same log axis as the "Ratio to neutral" chart, with the x1 line, the middle half of the actors (band) and the
// median actor (line). Position, not color, carries the value, so the emotion hues keep meaning "which emotion".
// Hover a dot (or choose an actor in the menu) to follow one actor in every cell; click a cell for the detail view.
// cfg = { data: VIZ1_DATA, tip(event, html), hideTip(), onOpen(emotionCode, partId) }
function initOverview(container, cfg) {
  var D = cfg.data, B = D.body, parts = B.parts, emotions = D.emotions;
  var LO = Math.pow(2, -1.5), HI = Math.pow(2, 1.5);
  var W = 760, L = 112, TOP = 34, RH = 46, BOT = 30, GAP = 6;
  var H = TOP + emotions.length * RH + BOT, CW = (W - L) / parts.length;
  var focus = null, hover = null;

  container.textContent = '';
  var head = d3.select(container).append('div').attr('class', 'overview-head');
  head.append('h2').attr('id', 'overview-title').text('All emotions at a glance');
  head.append('p').attr('class', 'hint').html('<strong>Each dot is one actor</strong>: speed in the emotion ÷ their own neutral speed (log scale, ×1 = no change).');
  head.append('p').attr('class', 'hint').html('<strong>Band</strong> = middle half of the actors · <strong>line</strong> = median actor.');
  head.append('p').attr('class', 'hint').text('Click a dot or choose an actor to follow them · click elsewhere in a cell for details.');
  var pick = head.append('label').attr('class', 'follow').text('Follow ');
  var select = pick.append('select').attr('id', 'overview-actor');
  select.append('option').attr('value', '').text('nobody');
  D.actors.slice().sort(function (a, b) { return a.name < b.name ? -1 : 1; })
    .forEach(function (a) { select.append('option').attr('value', a.id).text(a.name); });
  select.on('change', function () { focus = this.value === '' ? null : +this.value; emphasize(); });

  var svg = d3.select(container).append('svg').attr('id', 'overview-chart').attr('class', 'plot')
    .attr('viewBox', [0, 0, W, H]).attr('role', 'group').attr('aria-labelledby', 'overview-title');

  function cellX(j) { return d3.scaleLog().domain([LO, HI]).range([L + j * CW + GAP + 6, L + (j + 1) * CW - GAP - 6]); }
  function color(code) { return 'var(--emo-' + emotions.find(function (e) { return e.code === code; }).name + ')'; }

  // column headers and the ticks under the last row
  parts.forEach(function (p, j) {
    var x = cellX(j);
    svg.append('text').attr('class', 'strong').attr('x', L + j * CW + CW / 2).attr('y', TOP - 12).attr('text-anchor', 'middle').text(p.label);
    [0.5, 1, 2].forEach(function (t) {
      svg.append('text').attr('class', 'data').attr('x', x(t)).attr('y', H - BOT + 16).attr('text-anchor', 'middle').text('×' + t);
    });
  });

  emotions.forEach(function (e, i) {
    var y0 = TOP + i * RH, cy = y0 + RH / 2;
    svg.append('circle').attr('cx', 10).attr('cy', cy).attr('r', 5).attr('fill', color(e.code));
    svg.append('text').attr('class', 'strong').attr('x', 22).attr('y', cy + 4).text(e.name);
    parts.forEach(function (p, j) {
      var x = cellX(j), ratios = B.ratio[p.id][e.code];
      var vals = D.actors.map(function (a) { return { id: a.id, name: a.name, v: ratios[a.id] }; })
        .filter(function (d) { return d.v != null && d.v > 0; });
      var sorted = vals.map(function (d) { return d.v; }).sort(d3.ascending);
      var q1 = d3.quantile(sorted, 0.25), q3 = d3.quantile(sorted, 0.75), med = d3.median(sorted);
      var above = vals.filter(function (d) { return d.v > 1; }).length;
      var clamp = function (v) { return x(Math.max(LO, Math.min(HI, v))); };
      var cell = svg.append('g').attr('class', 'overview-cell').attr('tabindex', 0).attr('role', 'button')
        .attr('aria-label', e.name + ', ' + p.label + ': median ×' + med.toFixed(2) + ', ' + above + ' of ' + vals.length +
          ' actors above ×1. Open the detail view.')
        .on('click', function () { cfg.onOpen(e.code, p.id); })
        .on('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); cfg.onOpen(e.code, p.id); } });
      cell.append('rect').attr('class', 'cell-bg').attr('x', L + j * CW + GAP / 2).attr('y', y0 + 2)
        .attr('width', CW - GAP).attr('height', RH - 4).attr('rx', 6);
      cell.append('line').attr('x1', x(1)).attr('x2', x(1)).attr('y1', y0 + 6).attr('y2', y0 + RH - 6)
        .attr('stroke', 'var(--ink)').attr('stroke-opacity', 0.45).attr('stroke-dasharray', '3 3');
      cell.append('rect').attr('x', clamp(q1)).attr('y', cy - 9).attr('width', Math.max(2, clamp(q3) - clamp(q1))).attr('height', 18)
        .attr('rx', 3).attr('fill', color(e.code)).attr('fill-opacity', 0.18);
      cell.append('line').attr('x1', clamp(med)).attr('x2', clamp(med)).attr('y1', cy - 12).attr('y2', cy + 12)
        .attr('stroke', 'var(--ink)').attr('stroke-width', 2.5).attr('stroke-linecap', 'round');
      cell.append('text').attr('class', 'data ov-count').attr('x', L + (j + 1) * CW - GAP - 4).attr('y', y0 + 12).attr('text-anchor', 'end')
        .style('font-size', '9px').text(above + '/' + vals.length);
      cell.selectAll('.ov-dot').data(vals).join(function (en) {
        return en.append('path').attr('class', 'ov-dot')
          .attr('d', function (d) {
            if (d.v > HI) return 'M-3,-4L4,0L-3,4Z';   // beyond the axis: a triangle on its edge, as in the detail chart
            if (d.v < LO) return 'M3,-4L-4,0L3,4Z';
            return d3.symbol(d3.symbolCircle, 22)();
          })
          .attr('transform', function (d) { return 'translate(' + clamp(d.v) + ',' + (cy + (((d.id * 3) % 7) - 3) * 2) + ')'; })
          .attr('fill', color(e.code)).attr('stroke', 'color-mix(in srgb, ' + color(e.code) + ' 60%, var(--dot-edge))').attr('stroke-width', 1)
          .on('mouseenter', function (ev, d) {
            hover = d.id; emphasize();
            cfg.tip(ev, '<b>' + d.name + '</b> · ' + e.name + ' · ' + p.label + '<br>×' + d.v.toFixed(2) + ' compared with their neutral');
          })
          .on('mousemove', function (ev) { cfg.tip(ev, null); })
          .on('mouseleave', function () { hover = null; emphasize(); cfg.hideTip(); })
          .on('click', function (ev, d) {   // clicking a person follows them (click again to stop); the cell opens elsewhere
            ev.stopPropagation();
            focus = focus === d.id ? null : d.id; select.property('value', focus == null ? '' : focus); emphasize();
          });
      });
    });
  });

  function emphasize() {
    var who = hover != null ? hover : focus;
    svg.selectAll('.ov-dot').attr('opacity', function (d) { return who == null || d.id === who ? 1 : 0.15; })
      .attr('stroke-width', function (d) { return d.id === who ? 2 : 1; })
      .filter(function (d) { return d.id === who; }).raise();
    svg.selectAll('.ov-count').attr('visibility', who == null ? 'visible' : 'hidden');   // the k/10 counts are about all actors
  }
  return { render: emphasize };
}
