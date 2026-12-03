// Precomputed projections: highlighting never changes the fit or coordinates (L3/L4).
function initMovementProfiles(root, cfg) {
  function el(id) { return root.querySelector('#' + id); }
  var D = window.VIZ1_PCA, TS = window.VIZ1_TSNE, status = el('pca-status');
  if (!D || !window.d3) {
    status.textContent = 'Could not load the PCA. Check your connection for D3, then reload the page.';
    return {readHash: function () {}, query: function () { return ''; }};
  }
  var actorSelect = el('pca-actor'), emotionSelect = el('pca-emotion'), tip = el('projection-tip');
  var actor = null, emotion = null, hovered = null, selected = null;
  var method = 'pca', perplexity = TS ? TS.default.perplexity : 15, seed = TS ? TS.default.seed : 0;
  var methodSelect = el('projection-method'), perplexitySelect = el('tsne-perplexity'), seedSelect = el('tsne-seed');
  // Refuse stale/misaligned coordinates rather than silently attaching them to the wrong profiles.
  var tsneReady = TS && TS.metric === D.metric && TS.source_sha256 === D.source_sha256 && TS.profiles.length === D.points.length &&
    TS.profiles.every(function (p, i) { return p.actor === D.points[i].actor && p.emotion === D.points[i].emotion; });
  if (!tsneReady) {
    methodSelect.querySelector('[value="tsne"]').disabled = true;
    el('projection-availability').hidden = false;
  }
  var map = d3.select('#pca-map'), weights = d3.select('#pca-weights');
  var pct = d3.format('.1%'), num = d3.format('.3f');
  function color(p) { return 'var(--emo-' + p.emotion_name + ')'; }
  function currentRun() { return TS.runs.find(function (r) { return r.perplexity === perplexity && r.seed === seed; }); }
  function coordinates(p) { return method === 'tsne' ? currentRun().coordinates[D.points.indexOf(p)] : p.scores; }
  function coordinateText(p) {
    var xy = coordinates(p), prefix = method === 'tsne' ? 't-SNE ' : 'PC';
    return prefix + '1 ' + num(xy[0]) + ', ' + prefix + '2 ' + num(xy[1]);
  }
  if (tsneReady) {
    [[perplexitySelect, TS.perplexities], [seedSelect, TS.seeds]].forEach(function (pair) {
      pair[1].forEach(function (value) { var o = document.createElement('option'); o.value = value; o.textContent = value; pair[0].appendChild(o); });
    });
    d3.select('#tsne-runs').selectAll('tr').data(TS.runs).join('tr').each(function (r) {
      d3.select(this).selectAll('td').data([r.perplexity, r.seed, num(r.kl), num(r.trustworthiness), pct(r.neighbor_retention),
        pct(r.seed_neighbor_agreement), r.iterations + (r.iterations === TS.parameters.max_iter ? ' (limit)' : '')]).join('td').text(function (v) { return v; });
    });
  }
  D.actors.forEach(function (a) { var o = document.createElement('option'); o.value = a.id; o.textContent = a.name; actorSelect.appendChild(o); });
  D.emotions.forEach(function (e) {
    var o = document.createElement('option'); o.value = e.code; o.textContent = e.name; emotionSelect.appendChild(o);
    var label = document.createElement('span'), swatch = document.createElement('i');
    swatch.style.setProperty('--c', 'var(--emo-' + e.name + ')'); swatch.setAttribute('aria-hidden', 'true');
    label.appendChild(swatch); label.appendChild(document.createTextNode(e.name)); el('pca-legend').appendChild(label);
  });
  // Equal pixels per coordinate unit within each projection; scales are not comparable between fits (L2/L4).
  var W = 600, H = 470, L = 58, R = 22, T = 26, B = 56, cw = W - L - R, ch = H - T - B;
  var x = d3.scaleLinear().range([L, W - R]), y = d3.scaleLinear().range([H - B, T]);
  var axes = map.append('g').attr('class', 'projection-axes');
  function axis(g) { g.select('.domain').remove(); g.selectAll('line').attr('stroke', 'var(--line)'); g.selectAll('text').attr('class', 'pca-tick'); }
  var dots = map.append('g').selectAll('g').data(D.points, function (p) { return p.actor + '|' + p.emotion; }).join('g')
    .attr('class', 'pca-point').attr('role', 'button').attr('tabindex', function (p, i) { return i === 0 ? 0 : -1; })
    .attr('data-actor', function (p) { return p.actor; }).attr('data-emotion', function (p) { return p.emotion; });
  dots.append('circle').attr('r', 12).attr('fill', 'transparent');
  dots.append('circle').attr('class', 'pca-dot').attr('r', 5).attr('fill', color)
    .attr('stroke', 'var(--ink)').attr('stroke-width', 0.6);
  dots.append('circle').attr('class', 'pca-selected').attr('r', 8).attr('visibility', 'hidden');
  dots.append('title').text(function (p) { return p.name + ' · ' + p.emotion_name; });

  function drawProjection() {
    var tsne = method === 'tsne';
    var mx = d3.max(D.points, function (p) { return Math.abs(coordinates(p)[0]); });
    var my = d3.max(D.points, function (p) { return Math.abs(coordinates(p)[1]); });
    var unit = Math.max(mx / (cw / 2), my / (ch / 2)) * 1.12;
    x.domain([-cw / 2 * unit, cw / 2 * unit]); y.domain([-ch / 2 * unit, ch / 2 * unit]);
    axes.selectAll('*').remove();
    var grid = axes.append('g').attr('aria-hidden', 'true');
    x.ticks(6).forEach(function (v) { grid.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', T).attr('y2', H - B).attr('stroke', !tsne && v === 0 ? 'var(--mark)' : 'var(--line)'); });
    y.ticks(6).forEach(function (v) { grid.append('line').attr('x1', L).attr('x2', W - R).attr('y1', y(v)).attr('y2', y(v)).attr('stroke', !tsne && v === 0 ? 'var(--mark)' : 'var(--line)'); });
    axes.append('g').attr('transform', 'translate(0,' + (H - B) + ')').call(d3.axisBottom(x).ticks(6)).call(axis);
    axes.append('g').attr('transform', 'translate(' + L + ',0)').call(d3.axisLeft(y).ticks(6)).call(axis);
    axes.append('text').attr('class', 'pca-label').attr('x', L + cw / 2).attr('y', H - 12).attr('text-anchor', 'middle')
      .text(tsne ? 't-SNE 1 (arbitrary units)' : 'PC1 (' + pct(D.explained[0]) + ' of variation)');
    axes.append('text').attr('class', 'pca-label').attr('transform', 'translate(16,' + (T + ch / 2) + ') rotate(-90)').attr('text-anchor', 'middle')
      .text(tsne ? 't-SNE 2 (arbitrary units)' : 'PC2 (' + pct(D.explained[1]) + ' of variation)');
    // Keep point nodes/focus. Switch immediately: interpolated paths have no scientific meaning.
    dots.attr('transform', function (p) { var xy = coordinates(p); return 'translate(' + x(xy[0]) + ',' + y(xy[1]) + ')'; })
      .attr('aria-label', function (p) { return p.name + ', ' + p.emotion_name + ', ' + coordinateText(p) + '. Enter to select this actor and profile.'; });
    el('pca-weights-panel').hidden = tsne; el('tsne-panel').hidden = !tsne;
    methodSelect.value = method; perplexitySelect.value = perplexity; seedSelect.value = seed;
    el('map-title').textContent = tsne ? 'Movement profiles · t-SNE' : 'Movement profiles · PCA';
    el('pca-variance').textContent = tsne ? 't-SNE · 70 profiles · exploratory map' : 'PC1 + PC2 retain ' + pct(D.explained[0] + D.explained[1]) + ' of the variation.';
    el('projection-reading').textContent = tsne ? 't-SNE emphasizes local neighbors. Color identifies emotion. Compare several settings: separated islands alone do not establish emotion groups. Orientation and scale can change between runs.' : 'Nearby points have similar profiles in this two-dimensional projection. Color identifies emotion. Positive and negative weights show how each measure enters a component.';
    if (tsne) {
      var r = currentRun();
      el('tsne-quality').textContent = 'Trustworthiness (5 neighbors): ' + num(r.trustworthiness) + '. Original neighbors retained: ' + pct(r.neighbor_retention) + '. Seed agreement: ' + pct(r.seed_neighbor_agreement) + '.';
      d3.select('#tsne-runs').selectAll('tr').attr('aria-current', function (v) { return String(v === r); });
    }
    hovered = null; tip.hidden = true;
  }

  // Two aligned, signed weight plots; both use [-1,1], with a zero reference (L2/L4).
  var wx = [d3.scaleLinear().domain([-1, 1]).range([124, 252]), d3.scaleLinear().domain([-1, 1]).range([286, 414])];
  D.features.forEach(function (f, i) {
    var cy = 84 + i * 36;
    weights.append('text').attr('x', 112).attr('y', cy + 4).attr('text-anchor', 'end').attr('class', 'pca-label').text(f.label);
    wx.forEach(function (scale, k) {
      var value = D.components[k][i];
      weights.append('line').attr('x1', scale(-1)).attr('x2', scale(1)).attr('y1', cy).attr('y2', cy).attr('stroke', 'var(--line)');
      weights.append('line').attr('x1', scale(0)).attr('x2', scale(value)).attr('y1', cy).attr('y2', cy).attr('stroke', 'var(--ink)').attr('stroke-width', 2);
      var mark = weights.append('circle').attr('class', 'pca-weight').attr('cx', scale(value)).attr('cy', cy).attr('r', 4)
        .attr('fill', k === 0 ? 'var(--ink)' : 'var(--surface)').attr('stroke', 'var(--ink)').attr('stroke-width', 1.5);
      mark.append('title').text(f.label + ', PC' + (k + 1) + ': ' + num(value));
    });
  });
  wx.forEach(function (scale, k) {
    weights.append('text').attr('x', scale(0)).attr('y', 40).attr('text-anchor', 'middle').attr('class', 'pca-label').text('PC' + (k + 1));
    weights.append('line').attr('x1', scale(0)).attr('x2', scale(0)).attr('y1', 60).attr('y2', 398).attr('stroke', 'var(--mark)');
    weights.append('g').attr('transform', 'translate(0,410)').call(d3.axisBottom(scale).tickValues([-1, 0, 1])).call(axis);
  });
  weights.append('text').attr('class', 'pca-label').attr('x', 272).attr('y', 454).attr('text-anchor', 'middle').text('Component weight');
  D.features.forEach(function (f, i) {
    var row = el('pca-weight-values').insertRow();
    [f.label, num(D.components[0][i]), num(D.components[1][i])].forEach(function (value) { row.insertCell().textContent = value; });
  });

  function showTip(ev, p) {
    tip.textContent = p.name + ' · ' + p.emotion_name + ' | ' + coordinateText(p);
    tip.hidden = false;
    var rect = ev.currentTarget.getBoundingClientRect();
    var px = ev.clientX != null && ev.type !== 'focus' ? ev.clientX : rect.right;
    var py = ev.clientY != null && ev.type !== 'focus' ? ev.clientY : rect.top;
    tip.style.left = Math.max(8, Math.min(px + 12, window.innerWidth - tip.offsetWidth - 8)) + 'px';
    tip.style.top = Math.max(8, Math.min(py + 12, window.innerHeight - tip.offsetHeight - 8)) + 'px';
  }
  function emphasize() {
    var followed = hovered != null ? hovered : actor;
    // Emotion mode compares every actor; hover or profile details must not reduce it to one point (L3/L8).
    dots.attr('opacity', function (p) { return (emotion != null ? p.emotion === emotion : followed == null || p.actor === followed) ? 1 : 0.16; })
      .attr('aria-pressed', function (p) { return String(!!selected && p.actor === selected.actor && p.emotion === selected.emotion); });
    dots.select('.pca-dot').attr('r', function (p) { return followed != null && p.actor === followed ? 6 : 5; });
    dots.select('.pca-selected').attr('visibility', function (p) { return selected === p ? 'visible' : 'hidden'; });
  }
  function details() {
    el('pca-detail').hidden = !selected;
    if (!selected) {
      var a = D.actors.find(function (p) { return p.id === actor; });
      el('pca-selection').textContent = a ? 'Following ' + a.name + ' across seven emotions. Select a point for its measurements.' : 'Select a point to inspect its nine measurements.';
      return;
    }
    el('pca-selection').textContent = selected.name + ' · ' + selected.emotion_name + ' | ' + coordinateText(selected);
    el('pca-open').href = '#' + selected.emotion_name + '?part=hands&chart=ratio&actor=' + selected.name;
    var rows = d3.select('#pca-values').selectAll('tr').data(D.features, function (f) { return f.id; }).join('tr');
    rows.each(function (f, i) {
      d3.select(this).selectAll('td').data([f.label, num(selected.speeds[i]), num(selected.neutral[i]), '×' + num(selected.ratios[i]), num(selected.standardized[i])]).join('td').text(function (v) { return v; });
    });
  }
  function query() {
    var q = new URLSearchParams(), a = D.actors.find(function (p) { return p.id === actor; });
    var e = D.emotions.find(function (p) { return p.code === emotion; });
    if (method === 'tsne') { q.set('perplexity', perplexity); q.set('seed', seed); }
    if (a) q.set('actor', a.name);
    if (e) q.set('emotion', e.name);
    if (selected) q.set('point', selected.emotion_name);
    if (q.toString()) q.set('method', method);
    return q.toString();
  }
  function sync() { cfg.onChange(); }
  function update(save) { actorSelect.value = actor == null ? '' : actor; emotionSelect.value = emotion == null ? '' : emotion; emphasize(); details(); if (save) sync(); }
  function clear() { actor = null; emotion = null; hovered = null; selected = null; tip.hidden = true; update(true); }
  function pick(p) { selected = selected === p ? null : p; actor = selected ? p.actor : null; hovered = null; tip.hidden = true; update(true); }
  dots.on('mouseenter', function (ev, p) { hovered = p.actor; emphasize(); showTip(ev, p); })
    .on('mousemove', showTip)
    .on('mouseleave', function () { hovered = null; emphasize(); tip.hidden = true; })
    .on('mousedown', function (ev) { ev.preventDefault(); })
    .on('click', function (ev, p) { pick(p); })
    .on('focus', function (ev, p) { dots.attr('tabindex', function (v) { return v === p ? 0 : -1; }); hovered = p.actor; emphasize(); showTip(ev, p); })
    .on('blur', function () { hovered = null; emphasize(); tip.hidden = true; })
    .on('keydown', function (ev, p) {
      var i = D.points.indexOf(p), target;
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(p); }
      else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].indexOf(ev.key) >= 0) {
        ev.preventDefault();
        target = ev.key === 'Home' ? 0 : ev.key === 'End' ? D.points.length - 1 :
          Math.max(0, Math.min(D.points.length - 1, i + (ev.key === 'ArrowLeft' ? -1 : ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowUp' ? -D.actors.length : D.actors.length)));
        dots.filter(function (v) { return v === D.points[target]; }).node().focus();
      }
    });
  actorSelect.addEventListener('change', function () { actor = this.value ? +this.value : null; emotion = null; hovered = null; selected = null; tip.hidden = true; update(true); });
  emotionSelect.addEventListener('change', function () { emotion = this.value ? +this.value : null; actor = null; hovered = null; selected = null; tip.hidden = true; update(true); });
  methodSelect.addEventListener('change', function () { method = this.value === 'tsne' && tsneReady ? 'tsne' : 'pca'; drawProjection(); update(true); });
  perplexitySelect.addEventListener('change', function () {
    perplexity = +this.value;
    seed = TS.runs.filter(function (r) { return r.perplexity === perplexity; }).reduce(function (a, b) { return a.kl < b.kl ? a : b; }).seed;
    drawProjection(); update(true);
  });
  seedSelect.addEventListener('change', function () { seed = +this.value; drawProjection(); update(true); });
  el('pca-reset').addEventListener('click', clear);
  map.on('click', function (ev) { if (!ev.target.closest('.pca-point')) clear(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !root.hidden) clear(); });
  window.addEventListener('blur', function () { hovered = null; tip.hidden = true; emphasize(); });
  function readHash(value) {
    var q = new URLSearchParams(value || '');
    var a = D.actors.find(function (p) { return p.name === q.get('actor'); });
    var e = D.emotions.find(function (p) { return p.name === q.get('emotion'); });
    method = q.get('method') === 'tsne' && tsneReady ? 'tsne' : 'pca';
    perplexity = tsneReady && TS.perplexities.indexOf(+q.get('perplexity')) >= 0 ? +q.get('perplexity') : TS ? TS.default.perplexity : 15;
    seed = tsneReady && q.has('seed') && TS.seeds.indexOf(+q.get('seed')) >= 0 ? +q.get('seed') :
      tsneReady ? TS.runs.filter(function (r) { return r.perplexity === perplexity; }).reduce(function (a, b) { return a.kl < b.kl ? a : b; }).seed : 0;
    actor = a ? a.id : null; emotion = e ? e.code : null;
    selected = D.points.find(function (p) { return p.actor === actor && p.emotion_name === q.get('point'); }) || null;
    drawProjection(); update(false);
  }
  readHash(''); status.hidden = true; el('pca-content').hidden = false;
  return {readHash: readHash, query: query};
}
