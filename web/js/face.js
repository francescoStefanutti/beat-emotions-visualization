// initFace(svgNode, onSelect) -> setSelected(zoneId)
// A neutral sculpted portrait, used only to pick an area (L1/L3). Shading is illustrative, not data.
function initFace(svgNode, onSelect) {
  var svg = d3.select(svgNode).classed('face-portrait', true);
  svg.selectAll('*').remove();
  var prefix = (svgNode.id || 'face') + '-portrait-';
  var defs = svg.append('defs');
  function paint(name) { return 'url(#' + prefix + name + ')'; }
  function gradient(name, type, attrs, stops) {
    var g = defs.append(type).attr('id', prefix + name);
    Object.keys(attrs).forEach(function (a) { g.attr(a, attrs[a]); });
    stops.forEach(function (s) { g.append('stop').attr('offset', s[0]).attr('stop-color', s[1]).attr('stop-opacity', s.length > 2 ? s[2] : 1); });
  }
  gradient('skin', 'linearGradient', {x1:'0%', y1:'25%', x2:'100%', y2:'45%'}, [
    ['0%', 'var(--face-shadow)'], ['22%', 'var(--face-mid)'], ['43%', 'var(--face-light)'],
    ['64%', 'var(--face-mid)'], ['100%', 'var(--face-shadow)']
  ]);
  gradient('neck', 'linearGradient', {x1:'0%', y1:'0%', x2:'75%', y2:'100%'}, [
    ['0%', 'var(--face-deep)'], ['45%', 'var(--face-shadow)'], ['100%', 'var(--face-mid)']
  ]);
  gradient('bust', 'linearGradient', {x1:'0%', y1:'0%', x2:'0%', y2:'100%'}, [
    ['0%', 'var(--face-mid)', 0.95], ['100%', 'var(--face-shadow)', 0.12]
  ]);
  gradient('cheek', 'radialGradient', {cx:'50%', cy:'50%', r:'50%'}, [
    ['0%', 'var(--face-light)', 0.65], ['100%', 'var(--face-light)', 0]
  ]);
  gradient('temple', 'linearGradient', {x1:'0%', x2:'100%'}, [
    ['0%', 'var(--face-deep)', 0.3], ['100%', 'var(--face-deep)', 0]
  ]);
  gradient('nose', 'linearGradient', {x1:'0%', x2:'100%'}, [
    ['0%', 'var(--face-shadow)'], ['40%', 'var(--face-light)'], ['62%', 'var(--face-mid)'], ['100%', 'var(--face-shadow)']
  ]);
  gradient('lip', 'linearGradient', {x1:'0%', y1:'0%', x2:'0%', y2:'100%'}, [
    ['0%', 'var(--face-shadow)'], ['48%', 'var(--face-lip)'], ['100%', 'var(--face-light)']
  ]);
  gradient('eye', 'linearGradient', {x1:'0%', y1:'0%', x2:'0%', y2:'100%'}, [
    ['0%', 'var(--face-shadow)'], ['65%', 'var(--face-sclera)'], ['100%', 'var(--face-mid)']
  ]);

  function path(parent, d, fill, cls) {
    var p = parent.append('path').attr('d', d);
    if (fill) p.attr('fill', fill);
    if (cls) p.attr('class', cls);
    return p;
  }
  var base = svg.append('g').attr('class', 'portrait-base').attr('pointer-events', 'none');
  // A short neck and a quiet shoulder silhouette ground the face without a decorative frame.
  path(base, 'M93 220 L92 248 Q81 259 57 266 Q34 273 24 294 L216 294 Q206 273 183 266 Q159 259 148 248 L147 220Z', paint('bust'));
  path(base, 'M95 216 L94 246 Q104 268 120 273 Q136 268 146 246 L145 216Z', paint('neck'));
  path(base, 'M94 246 Q105 256 120 258 Q135 256 146 246 L143 225 L97 225Z', 'var(--face-deep)').attr('opacity', 0.25);
  path(base, 'M54 112 C40 103 39 119 43 138 C45 152 49 161 58 159 L63 135Z', paint('skin'));
  path(base, 'M186 112 C200 103 201 119 197 138 C195 152 191 161 182 159 L177 135Z', paint('skin'));
  path(base, 'M49 121 Q43 115 47 136 Q50 148 54 146 M191 121 Q197 115 193 136 Q190 148 186 146', 'none', 'portrait-ear');
  var head = 'M120 22 C81 22 57 47 54 84 C51 108 53 141 59 163 C65 187 77 214 97 231 Q120 251 143 231 C163 214 175 187 181 163 C187 141 189 108 186 84 C183 47 159 22 120 22Z';
  path(base, head, paint('skin'), 'portrait-contour');
  defs.append('clipPath').attr('id', prefix + 'head').append('path').attr('d', head);
  var planes = base.append('g').attr('clip-path', paint('head'));
  path(planes, 'M57 69 Q63 105 65 131 Q62 151 74 184 L58 192 L38 116Z', paint('temple'));
  path(planes, 'M183 69 Q177 105 175 131 Q178 151 166 184 L182 192 L202 116Z', paint('temple'));
  [[113, 63, 48, 38], [83, 146, 23, 31], [157, 146, 23, 31], [120, 220, 25, 16]].forEach(function (e) {
    planes.append('ellipse').attr('cx', e[0]).attr('cy', e[1]).attr('rx', e[2]).attr('ry', e[3]).attr('fill', paint('cheek'));
  });
  path(planes, 'M115 174 Q117 181 114 186 M125 174 Q123 181 126 186', 'none', 'portrait-detail').attr('opacity', 0.25);

  var LABEL = {brows:'Brows', eyes:'Eyes', cheeks:'Cheeks', nose:'Nose', mouth:'Mouth', jaw:'Jaw'};
  function zone(id) {
    var g = svg.append('g').attr('class', 'zone').attr('data-zone', id).on('click', function () { onSelect(id); });
    g.append('title').text(LABEL[id]);
    return g;
  }
  function region(g, d) { path(g, d, 'none', 'portrait-region'); }
  function hit(g, d) { path(g, d, 'transparent', 'portrait-hit'); }
  var jaw = zone('jaw');
  region(jaw, 'M69 178 Q80 212 100 229 Q120 246 140 229 Q160 212 171 178 L158 207 Q120 237 82 207Z');
  path(jaw, 'M72 182 Q83 213 101 228 Q120 242 139 228 Q157 213 168 182', 'none', 'portrait-feature portrait-jawline');
  hit(jaw, 'M63 175 L81 173 Q89 210 120 218 Q151 210 159 173 L177 175 Q164 224 143 238 Q120 255 97 238 Q76 224 63 175Z');

  var cheeks = zone('cheeks');
  region(cheeks, 'M65 130 Q80 123 101 137 L103 157 Q86 164 76 184 Q63 163 65 130Z');
  region(cheeks, 'M175 130 Q160 123 139 137 L137 157 Q154 164 164 184 Q177 163 175 130Z');
  hit(cheeks, 'M61 126 Q82 119 102 133 L105 163 L79 188 Q64 174 61 151Z M179 126 Q158 119 138 133 L135 163 L161 188 Q176 174 179 151Z');

  var brows = zone('brows');
  path(brows, 'M69 96 Q84 85 103 93 L104 98 Q85 92 70 100Z M171 96 Q156 85 137 93 L136 98 Q155 92 170 100Z', 'var(--face-contour)', 'portrait-feature portrait-brow');
  hit(brows, 'M64 83 Q84 77 108 87 L109 101 L64 104Z M176 83 Q156 77 132 87 L131 101 L176 104Z');

  var eyes = zone('eyes');
  ['M69 112 Q85 100 104 112 Q86 124 69 112Z', 'M136 112 Q155 100 171 112 Q154 124 136 112Z'].forEach(function (d, i) {
    defs.append('clipPath').attr('id', prefix + 'eye-' + i).append('path').attr('d', d);
    path(eyes, d, paint('eye'), 'portrait-eye-white');
    var iris = eyes.append('g').attr('clip-path', paint('eye-' + i)).attr('pointer-events', 'none');
    var x = i === 0 ? 87 : 153;
    iris.append('circle').attr('cx', x).attr('cy', 112).attr('r', 5.5).attr('fill', 'var(--face-iris)');
    iris.append('circle').attr('cx', x).attr('cy', 112).attr('r', 2.7).attr('fill', 'var(--face-pupil)');
    iris.append('circle').attr('cx', x - 1.2).attr('cy', 110.4).attr('r', 1).attr('fill', 'var(--face-sclera)').attr('opacity', 0.8);
  });
  path(eyes, 'M68 112 Q85 100 104 112 M136 112 Q155 100 172 112', 'none', 'portrait-feature portrait-lid');
  path(eyes, 'M71 116 Q86 123 101 115 M139 115 Q154 123 169 116', 'none', 'portrait-lower-lid');
  hit(eyes, 'M64 103 L108 103 L109 124 Q85 134 64 121Z M176 103 L132 103 L131 124 Q155 134 176 121Z');

  var nose = zone('nose');
  path(nose, 'M116 108 Q112 129 112 144 Q111 151 105 157 Q106 166 114 168 Q120 172 126 168 Q134 166 135 157 Q129 151 128 144 Q128 129 124 108Z', paint('nose'), 'portrait-nose');
  path(nose, 'M117 113 Q116 136 115 147 Q114 152 111 155', 'none', 'portrait-highlight');
  path(nose, 'M108 160 Q112 157 116 161 M124 161 Q128 157 132 160', 'none', 'portrait-nostril');
  region(nose, 'M116 108 Q112 129 112 144 Q111 151 105 157 Q106 166 114 168 Q120 172 126 168 Q134 166 135 157 Q129 151 128 144 Q128 129 124 108Z');
  hit(nose, 'M112 103 L128 103 L130 139 L140 159 L135 173 L105 173 L100 159 L110 139Z');

  var mouth = zone('mouth');
  var upper = 'M97 192 Q106 189 112 187 Q116 185 120 188 Q124 185 128 187 Q134 189 143 192 Q130 192 120 195 Q110 192 97 192Z';
  var lower = 'M97 192 Q109 194 120 195 Q131 194 143 192 Q133 203 120 204 Q107 203 97 192Z';
  path(mouth, upper, 'var(--face-lip)', 'portrait-feature portrait-upper-lip');
  path(mouth, lower, paint('lip'), 'portrait-feature portrait-lower-lip');
  path(mouth, 'M98 192 Q109 192 120 195 Q131 192 142 192', 'none', 'portrait-feature portrait-lip-seam');
  path(mouth, 'M110 200 Q120 202 130 200', 'none', 'portrait-highlight').attr('opacity', 0.55);
  hit(mouth, 'M91 180 Q120 174 149 180 L149 211 Q120 219 91 211Z');

  return function setSelected(zoneId) {
    svg.selectAll('g.zone').classed('on', function () { return this.getAttribute('data-zone') === zoneId; });
  };
}
