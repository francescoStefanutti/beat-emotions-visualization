// Browser checks for persistent nodes, hover/pin separation, recording details and time zoom.
(async function () {
  var frame = document.getElementById('app'), results = document.getElementById('results'), failures = 0, errors = [];
  function wait(ms) { return new Promise(function (r) { setTimeout(r,ms); }); }
  function assert(ok,msg) { if (!ok) throw Error(msg); }
  function env() { return {w:frame.contentWindow, d:frame.contentDocument}; }
  async function load(path) {
    await new Promise(function (resolve) {
      var parts=path.split('#'); frame.onload = resolve;
      frame.src = '../web/'+parts[0]+'?test='+Date.now()+(parts[1] ? '#'+parts[1] : '');
    });
    env().w.addEventListener('error',function (e) { errors.push(e.message); });
    env().w.addEventListener('unhandledrejection',function (e) { errors.push(String(e.reason)); });
    await wait(650);
  }
  async function check(name,fn) {
    var li = document.createElement('li'); results.appendChild(li);
    try { await fn(); li.className='pass'; li.textContent='PASS · '+name; }
    catch(e) { failures++; li.className='fail'; li.textContent='FAIL · '+name+': '+e.message; }
  }
  function dot(id,row,chart) { return env().d.querySelector((chart || '#plot')+' .dot[data-actor="'+id+'"][data-row="'+row+'"]'); }
  function event(node,type,props) { node.dispatchEvent(new (env().w.MouseEvent)(type,Object.assign({bubbles:false,view:env().w,clientX:300,clientY:300},props))); }
  function key(node,value) { node.dispatchEvent(new (env().w.KeyboardEvent)('keydown',{key:value,bubbles:true})); }
  document.querySelectorAll('#review button').forEach(function (b) {
    b.addEventListener('click',async function () {
      frame.style.width=b.dataset.width+'px'; frame.style.height='1800px';
      await load(b.dataset.page); env().d.documentElement.dataset.theme=b.dataset.theme;
      frame.scrollIntoView({block:'start'});
    });
  });
  await load('index.html#menu');
  await check('Homepage has only emotion names; intro is home-only and menu still animates',async function () {
    var e=env();
    assert(!e.d.getElementById('home-intro').hidden,'Homepage intro missing');
    assert(e.d.querySelectorAll('#cards .card').length===7,'Emotion cards missing');
    assert(!e.d.querySelector('#stage-note, #cards .meta'),'Old menu annotations remain');
    var bone=e.d.querySelector('#cards line'), before=bone.getAttribute('x2'); await wait(250);
    assert(bone.getAttribute('x2')!==before,'Menu does not autoplay');
    e.d.querySelector('#cards .card').click();
    assert(e.d.getElementById('home-intro').hidden,'Intro remains on emotion page');
    assert(!/speed in neutral|where the arm attaches|measured in the room/.test(e.d.getElementById('plot-title').textContent),'Verbose title remains');
  });
  await load('index.html#menu');
  await check('Home overview: 7×5 cells of actor ratios, follow an actor, open a cell',async function () {
    var e=env(), D=e.w.VIZ1_DATA;
    assert(!e.d.getElementById('screen-overview').hidden,'Overview hidden on the home page');
    assert(e.d.querySelectorAll('.overview-cell').length===35 && e.d.querySelectorAll('.ov-dot').length===350,'Overview cells or dots missing');
    assert(!e.d.querySelector('#overview-chart [transform*="NaN"], #overview-chart [x*="NaN"]'),'Invalid overview coordinates');
    var sel=e.d.getElementById('overview-actor'); sel.value='1'; sel.dispatchEvent(new e.w.Event('change'));
    var on=[].filter.call(e.d.querySelectorAll('.ov-dot'),function (n) { return n.getAttribute('opacity')==='1'; });
    assert(on.length===35 && on.every(function (n) { return n.__data__.id===1; }),'Following an actor does not highlight only their dots');
    assert([].every.call(e.d.querySelectorAll('.ov-count'),function (t) { return t.getAttribute('visibility')==='hidden'; }),'k/10 counts still shown while following');
    var dot2=e.d.querySelector('.ov-dot'); dot2.dispatchEvent(new e.w.MouseEvent('click',{bubbles:true}));
    assert(e.w.location.hash==='#menu' && sel.value===String(dot2.__data__.id),'Clicking a dot should follow that actor, not open the cell');
    dot2.dispatchEvent(new e.w.MouseEvent('click',{bubbles:true}));
    assert(sel.value==='' && e.d.querySelector('.ov-count').getAttribute('visibility')==='visible','Second click does not stop following');
    var cell=e.d.querySelectorAll('.overview-cell')[2*5+3], d=cell.querySelector('.ov-dot').__data__;
    assert(Math.abs(d.v-D.body.ratio.hands[D.emotions[2].code][d.id])<1e-12,'Overview value differs from the export');
    cell.dispatchEvent(new e.w.MouseEvent('click',{bubbles:true})); await wait(650);
    assert(e.w.location.hash.indexOf(D.emotions[2].name+'?part=hands&chart=ratio')===1,'Cell does not open the ratio detail');
    assert(e.d.getElementById('screen-overview').hidden,'Overview still visible in the detail view');
  });
  await load('index.html#anger?part=hands&chart=speed&with=sadness');
  await check('Ubuntu across headings, controls and chart labels',async function () {
    await env().d.fonts.ready;
    ['h1','button','#plot text','body'].forEach(function (s) { assert(env().w.getComputedStyle(env().d.querySelector(s)).fontFamily.includes('Ubuntu'),s); });
    assert(env().d.fonts.check('16px Ubuntu'),'Ubuntu font did not load');
  });
  await check('Hover preserves dots and clears on dot/chart/window exit',function () {
    var e=env(), node=dot(3,2), chart=e.d.getElementById('plot');
    event(node,'mouseenter'); assert(dot(3,2)===node,'Hovered dot was replaced');
    assert(chart.__rowsChart.cfg.highlight===3,'Actor not highlighted');
    event(node,'mouseleave'); assert(chart.__rowsChart.cfg.highlight==null,'Highlight stuck after dot exit');
    event(node,'mouseenter'); event(chart,'mouseleave'); assert(chart.__rowsChart.cfg.highlight==null,'Highlight stuck after chart exit');
    event(node,'mouseenter'); e.w.dispatchEvent(new e.w.Event('blur')); assert(chart.__rowsChart.cfg.highlight==null,'Highlight stuck after window blur');
    assert(e.d.getElementById('tip').hidden,'Tooltip stuck');
  });
  await check('Speed ↔ Ratio reuses the same actor/condition node',async function () {
    var e=env(), node=dot(3,2), old=node.getAttribute('transform');
    e.d.querySelector('[data-plot="ratio"]').click();
    assert(dot(3,2)===node,'Dot replaced on mode switch');
    await wait(650); assert(node.getAttribute('transform')!==old,'Dot did not move');
    assert(e.d.querySelectorAll('#plot .dot').length===20,'Wrong actor count after neutral row exit');
    e.d.querySelector('[data-plot="speed"]').click(); await wait(650);
    assert(dot(3,2)===node,'Dot replaced on return to Speed');
  });
  await check('Click shows the selected actor’s recordings; clear removes them',async function () {
    var e=env(); dot(3,2).dispatchEvent(new e.w.MouseEvent('click',{bubbles:true})); await wait(650);
    assert(!e.d.getElementById('recording-detail').hidden,'Recording detail missing');
    assert(e.d.querySelectorAll('#plot .recording').length===38,'Expected 24 neutral + 8 anger + 6 sadness recordings');
    assert(e.d.querySelectorAll('#recording-values tr').length===38,'Accessible recording table differs');
    event(e.d.getElementById('plot'),'mouseleave'); assert(!e.d.getElementById('actor-selection').hidden,'Explicit click selection was lost');
    e.d.getElementById('clear-actor').click(); await wait(650);
    assert(e.d.querySelectorAll('#plot .recording').length===0,'Recordings not cleared');
    assert(e.d.getElementById('plot').__rowsChart.cfg.highlight==null,'Selection not cleared');
  });
  await check('Rapid switches and re-added rows recover exiting marks',async function () {
    var e=env(); e.d.querySelector('[data-plot="ratio"]').click(); e.d.querySelector('[data-plot="speed"]').click();
    e.d.querySelector('[data-plot="ratio"]').click(); e.d.querySelector('[data-plot="speed"]').click(); await wait(700);
    assert(e.d.querySelectorAll('#plot .dot').length===30,'Duplicate or missing marks');
    assert(!dot(3,0).hasAttribute('aria-hidden'),'Recovered mark remains hidden');
    assert(dot(3,0).getAttribute('pointer-events')!=='none','Recovered mark remains disabled');
  });
  await check('Adding and removing a comparison retains existing actors',async function () {
    var e=env(), n=dot(3,2); e.d.getElementById('add').click();
    Array.from(e.d.querySelectorAll('#add-menu button')).find(function (b) { return b.textContent==='fear'; }).click(); await wait(650);
    assert(e.d.querySelectorAll('#plot .dot').length===40 && dot(3,2)===n,'Add emotion lost object constancy');
    e.d.querySelector('[aria-label="Remove fear"]').click(); await wait(650);
    assert(e.d.querySelectorAll('#plot .dot').length===30 && dot(3,2)===n,'Remove emotion lost object constancy');
  });
  await check('Ratio recording ticks use the selected actor’s neutral baseline',async function () {
    var e=env(); dot(3,2).dispatchEvent(new e.w.MouseEvent('click',{bubbles:true})); e.d.querySelector('[data-plot="ratio"]').click(); await wait(650);
    var ticks=e.d.querySelectorAll('#plot .recording');
    assert(ticks.length===14,'Wrong recording count in ratio view');
    var expected=e.w.VIZ1_DATA.body.recordings.hands[2][3][0].v/e.w.VIZ1_DATA.body.speed.hands[0][3];
    assert(Math.abs(ticks[0].__data__.v-expected)<1e-10,'Ratio baseline differs from actor neutral');
    e.d.getElementById('clear-actor').click(); e.d.querySelector('[data-plot="speed"]').click(); await wait(650);
  });
  await check('Keyboard navigation keeps one tab stop and Escape clears a pin',async function () {
    var e=env(), n=dot(3,0); n.focus(); key(n,'ArrowDown');
    assert(e.d.activeElement===dot(3,2),'ArrowDown did not follow the actor');
    assert(e.d.querySelectorAll('#plot .dot[tabindex="0"]').length===1,'Multiple chart tab stops');
    key(e.d.activeElement,'Enter'); key(e.d.activeElement,'Escape'); await wait(650);
    assert(e.d.getElementById('actor-selection').hidden,'Escape did not clear actor');
  });
  await check('Mobile layout fits the viewport and picker is not sticky',async function () {
    frame.style.width='390px'; await wait(100); var e=env();
    assert(e.d.documentElement.scrollWidth<=e.w.innerWidth+1,'Horizontal page overflow');
    assert(e.w.getComputedStyle(e.d.querySelector('.picker')).position==='static','Picker stays sticky');
    frame.style.width='1100px';
  });
  await check('Time zoom controls, keyboard playhead and reset',async function () {
    var e=env(); e.d.querySelector('[data-plot="time"]').click(); await wait(700);
    assert(e.d.querySelector('#time-overview .time-brush'),'Overview brush missing');
    e.d.getElementById('time-start').value='10'; e.d.getElementById('time-end').value='20'; e.d.getElementById('time-apply').click();
    var chart=e.d.getElementById('time-chart');
    assert(chart.getAttribute('aria-valuemin')==='10.0' && chart.getAttribute('aria-valuemax')==='20.0','Zoom domain not applied');
    key(chart,'End'); assert(Math.abs(+chart.getAttribute('aria-valuenow')-20)<0.11,'End ignores window');
    key(chart,'Home'); assert(+chart.getAttribute('aria-valuenow')===10,'Home ignores window');
    e.d.getElementById('time-play').click(); await wait(220); e.d.getElementById('time-play').click();
    assert(+chart.getAttribute('aria-valuenow')>10,'Playback did not advance');
    e.d.getElementById('time-reset').click(); assert(+chart.getAttribute('aria-valuemin')===0,'Reset failed');
  });
  await check('Dragging the overview selects a window',async function () {
    var e=env(), overlay=e.d.querySelector('#time-overview .overlay'), svg=e.d.getElementById('time-overview');
    var p=svg.createSVGPoint(); p.x=180; p.y=30; var a=p.matrixTransform(svg.getScreenCTM());
    p.x=330; var b=p.matrixTransform(svg.getScreenCTM());
    event(overlay,'mousedown',{bubbles:true,clientX:a.x,clientY:a.y,button:0,buttons:1});
    event(e.w,'mousemove',{bubbles:true,clientX:b.x,clientY:b.y,buttons:1});
    event(e.w,'mouseup',{bubbles:true,clientX:b.x,clientY:b.y,button:0}); await wait(150);
    assert(+e.d.getElementById('time-chart').getAttribute('aria-valuemin')>0,'Brush did not select a window');
  });
  await check('Changing followed actor preserves the zoom interval',async function () {
    var e=env(), chart=e.d.getElementById('time-chart'), min=chart.getAttribute('aria-valuemin'), select=e.d.getElementById('time-actor');
    select.value='8'; select.dispatchEvent(new e.w.Event('change')); await wait(650);
    assert(chart.getAttribute('aria-valuemin')===min,'Actor change lost zoom');
    assert(!e.d.querySelector('#time-chart path[stroke-dasharray="4 3"]'),'Catherine still has a special dash');
    assert(Array.from(select.options).every(function (o) { return !o.textContent.includes('%'); }),'Word percentages remain');
    assert(!e.d.querySelector('#time-chart path[d*="NaN"]'),'Invalid SVG coordinates');
  });
  await load('index.html#anger?view=face&chart=speed&with=sadness');
  await check('Face shares the emotion screen, absolute rows and actor hover',async function () {
    var e=env(), n=dot(3,2), chart=e.d.getElementById('plot');
    assert(e.d.getElementById('body-picker').hidden && !e.d.getElementById('face-picker').hidden,'Face picker not integrated');
    assert(!e.d.querySelector('[data-plot="time"]').hidden,'Face timeline not offered');
    assert(e.d.getElementById('home-intro').hidden,'Intro remains in Face');
    assert(chart.__rowsChart.cfg.axis.type==='linear','Face absolute values need a zero-based axis');
    event(n,'mouseenter'); assert(dot(3,2)===n,'Face hover replaced dot'); event(n,'mouseleave');
    assert(chart.__rowsChart.cfg.highlight==null,'Face highlight stuck');
    e.d.querySelector('[aria-label="Remove sadness"]').click(); await wait(650);
    assert(dot(3,2)===n && e.d.querySelectorAll('#plot .dot').length===20,'Face comparison filtering lost nodes');
    event(n,'click',{bubbles:true}); assert(!e.d.getElementById('recording-detail').hidden,'Face recordings not shown');
    assert(e.d.querySelectorAll('#plot .recording').length===32,'Expected 24 neutral + 8 emotional face recordings');
  });
  await check('Body/Face switching preserves emotion, actor and comparisons',async function () {
    var e=env(); e.d.querySelector('[data-view="body"]').click(); await wait(650);
    assert(!e.d.getElementById('body-picker').hidden && e.d.getElementById('face-picker').hidden,'Body picker missing');
    assert(e.d.getElementById('selected-actor').textContent==='solomon','Switch lost selected actor');
    assert(e.d.getElementById('emo-title').textContent==='anger','Switch lost emotion');
    assert(!e.d.querySelector('[data-plot="time"]').hidden,'Body timeline not restored');
    e.d.querySelector('[data-view="face"]').click(); await wait(650);
    assert(e.w.location.hash.includes('view=face'),'Face state not in shareable URL');
    e.d.getElementById('clear-actor').click();
  });
  await check('Face ratio baselines match exported neutral/other-emotion values',async function () {
    var e=env(); e.d.querySelector('[data-plot="ratio"]').click(); await wait(650);
    assert(Math.abs(dot(3,2).__data__.v-e.w.VIZ1_DATA.face.ratio.movement.neutral.smile[2][3])<1e-10,'Neutral ratio differs');
    var select=e.d.getElementById('face-baseline'); select.value='others'; select.dispatchEvent(new e.w.Event('change')); await wait(650);
    assert(Math.abs(dot(3,2).__data__.v-e.w.VIZ1_DATA.face.ratio.movement.others.smile[2][3])<1e-10,'Other-emotion ratio differs');
    assert(e.d.querySelector('[data-plot="ratio"]').textContent==='Ratio to other emotions','Baseline label not updated');
  });
  await check('Face feature/measure changes and low-reference ratios remain valid',async function () {
    var e=env(); e.d.querySelector('#zone-buttons [data-id="jaw"]').click();
    var measure=e.d.getElementById('face-measure'); measure.value='intensity'; measure.dispatchEvent(new e.w.Event('change')); await wait(650);
    var move=e.d.getElementById('face-move'); move.value='jaw_forward'; move.dispatchEvent(new e.w.Event('change')); await wait(650);
    var expected=Object.values(e.w.VIZ1_DATA.face.ratio.intensity.others.jaw_forward[2]).filter(function (v) { return v!=null && v>0; }).length;
    assert(e.d.querySelectorAll('#plot .dot').length===expected,'Low-baseline actors not omitted correctly');
    assert(!e.d.querySelector('#plot [transform*="NaN"]'),'Invalid face chart coordinates');
    e.d.querySelector('[data-plot="speed"]').click(); await wait(650);
    assert(e.d.querySelectorAll('#plot .dot').length===20,'Absolute view omits zero or small values');
    assert(e.d.querySelector('[data-plot="speed"]').textContent==='Intensity','Measure label not updated');
    assert(!e.d.querySelector('#plot .dot-circle[stroke-dasharray]'),'An actor still has a special dash');
  });
  await check('Face exclusions are preserved in individual recording details',async function () {
    var e=env(); dot(7,0).dispatchEvent(new e.w.MouseEvent('click',{bubbles:true})); await wait(650);
    var expected=e.w.VIZ1_DATA.face.recordings.intensity.jaw_forward[0][7].length+e.w.VIZ1_DATA.face.recordings.intensity.jaw_forward[2][7].length;
    assert(e.d.querySelectorAll('#plot .recording').length===expected,'Face excluded recordings returned');
    assert(e.w.VIZ1_DATA.face.recordings.intensity.jaw_forward[0][7].every(function (r) { return r.seq!==28 && r.seq!==31; }),'Frozen-face recordings included');
  });
  await load('index.html#anger?view=face&zone=mouth&move=smile&measure=intensity&ref=others&chart=time');
  await check('Face over time: aligned median/band, followed actor and reference label',async function () {
    var e=env(); await wait(900);
    assert(!e.d.getElementById('time-view').hidden,'Face time view not shown');
    assert(e.d.querySelectorAll('#time-chart path').length>=3,'Face time chart not drawn');
    assert(!e.d.querySelector('#time-chart path[d*="NaN"]'),'Invalid face time coordinates');
    assert(e.d.getElementById('time-legend').textContent.includes('×1 = other emotions'),'Reference not in the legend');
    var T=e.w.VIZ1_FACE_TIME.anger, a=T.actors['7'], ref=a.ref.intensity.smile.others;
    assert(ref>0 && a.intensity.smile.length===Math.round(e.w.VIZ1_TIME.anger.duration/T.dt),'Face series not on the body timeline');
  });
  await check('Voice volume strip: same time axis, reference switch, synced playhead',async function () {
    var e=env(), V=e.w.VIZ1_VOICE_TIME.anger;
    assert(e.d.querySelectorAll('#time-voice path').length>=3 && !e.d.querySelector('#time-voice path[d*="NaN"]'),'Voice strip not drawn');
    assert(V.actors['7'].rms.length===Math.round(e.w.VIZ1_TIME.anger.duration/V.dt),'Voice series not on the body timeline');
    var sel=e.d.getElementById('time-voice-ref'); sel.value='neutral'; sel.dispatchEvent(new e.w.Event('change')); await wait(200);
    assert(e.d.getElementById('time-legend').textContent.includes('neutral (voice)') && e.d.getElementById('time-voice').textContent.includes('Voice volume'),'Voice reference label not updated');
    key(e.d.getElementById('time-chart'),'End'); await wait(100);
    var heads=[e.d.querySelector('#time-chart line[stroke-opacity="0.8"]'),e.d.querySelector('#time-voice line[stroke-opacity="0.8"]')];
    assert(heads[0].getAttribute('x1')===heads[1].getAttribute('x1'),'Voice playhead not in sync with the chart');
    assert(e.d.querySelectorAll('#time-room path').length===2 && e.d.querySelector('#time-room circle') && !e.d.querySelector('#time-room [d*="NaN"]'),'Room view (pelvis seen from above) not drawn');
  });
  await check('Legacy face address redirects to the integrated view without old Body tab',async function () {
    await load('face.html'); var e=env();
    assert(e.w.location.pathname.endsWith('/index.html') && e.w.location.hash.includes('view=face'),'Legacy address did not redirect');
    assert(!e.d.getElementById('tab-body') && !e.d.getElementById('body-plot'),'Legacy Body page remains');
  });
  await load('index.html#menu?method=pca');
  await check('Movement profiles follow the home overview and use the same mean-speed metric',function () {
    var e=env(), panel=e.d.getElementById('screen-projections'), overview=e.d.getElementById('screen-overview');
    assert(!panel.parentElement.hidden && panel.previousElementSibling===overview,'Projections are not directly below the overview');
    assert(!panel.querySelector('iframe') && panel.querySelectorAll('.pca-point').length===70,'Profiles are not integrated in the home');
    assert(e.w.VIZ1_PCA.metric==='pos_norm_mean' && e.w.VIZ1_TSNE.metric==='pos_norm_mean','Projection inputs still use median speeds');
    var ids=Array.from(e.d.querySelectorAll('[id]')).map(function (n) { return n.id; });
    assert(new Set(ids).size===ids.length,'Duplicate DOM IDs after integration');
  });
  await check('PCA renders 70 profiles, two components and signed weights',function () {
    var e=env(), P=e.w.VIZ1_PCA;
    assert(!e.d.getElementById('pca-content').hidden,'PCA failed to load');
    assert(e.d.querySelectorAll('.pca-point').length===70 && !e.d.getElementById('pca-weights'),'Missing profiles or the old weights chart is still present');
    assert(e.d.querySelectorAll('#pca-weight-values tr').length===9,'Accessible weight values missing');
    assert(!e.d.querySelector('[transform*="NaN"]'),'Invalid coordinates');
    assert(P.explained.length===9 && P.components.length===2,'PCA dimensions differ from nine inputs and two outputs');
    assert(e.d.getElementById('pca-variance').textContent.includes((100*(P.explained[0]+P.explained[1])).toFixed(1)+'%'),'Variance label missing');
  });
  await check('PCA hover, selection and highlights keep every node and coordinate fixed',function () {
    var e=env(), n=e.d.querySelector('.pca-point'), position=n.getAttribute('transform');
    event(n,'mouseenter'); assert(e.d.querySelectorAll('.pca-point[opacity="1"]').length===7,'Hover did not follow seven emotions');
    event(n,'mouseleave'); assert(e.d.getElementById('projection-tip').hidden,'PCA tooltip stuck');
    event(n,'click',{bubbles:true});
    assert(!e.d.getElementById('pca-detail').hidden && e.d.querySelectorAll('#pca-values tr').length===9,'Profile detail missing');
    assert(e.w.location.hash.includes('actor=wayne') && e.w.location.hash.includes('point=happiness'),'Selection absent from URL');
    var select=e.d.getElementById('pca-emotion'); select.value='3'; select.dispatchEvent(new e.w.Event('change'));
    assert(e.d.querySelectorAll('.pca-point[opacity="1"]').length===10,'Emotion did not highlight all ten actors');
    assert(n===e.d.querySelector('.pca-point') || n.isConnected,'Node replaced');
    assert(n.getAttribute('transform')===position && e.d.querySelectorAll('.pca-point').length===70,'Highlight changed projection');
    var hash=e.w.location.hash;
    e.d.querySelector('.skip').click(); assert(e.w.location.hash===hash,'Skip link changed state');
    e.d.getElementById('pca-map').dispatchEvent(new e.w.MouseEvent('click',{bubbles:true}));
    assert(e.d.getElementById('pca-detail').hidden && e.d.getElementById('pca-actor').value==='','Background click did not clear');
    e.d.getElementById('pca-reset').click(); assert(e.d.getElementById('pca-detail').hidden,'Reset left details visible');
  });
  await check('PCA emotion selection keeps all ten actors highlighted after pin, hover and focus',function () {
    var e=env(), points=Array.from(e.d.querySelectorAll('.pca-point'));
    var positions=points.map(function (p) { return p.getAttribute('transform'); });
    var select=e.d.getElementById('pca-emotion'), actor=e.d.getElementById('pca-actor');
    event(points[0],'click',{bubbles:true});
    e.w.VIZ1_PCA.emotions.forEach(function (emotion) {
      select.value=String(emotion.code); select.dispatchEvent(new e.w.Event('change'));
      assert(actor.value==='' && e.d.getElementById('pca-detail').hidden,'Emotion retained a previous actor or profile');
      function checkHighlight() {
        var active=points.filter(function (p) { return p.getAttribute('opacity')==='1'; });
        assert(active.length===10 && active.every(function (p) { return +p.dataset.emotion===emotion.code; }),'Wrong highlighted profiles for '+emotion.name);
      }
      checkHighlight();
      var matching=points.find(function (p) { return +p.dataset.emotion===emotion.code; });
      var other=points.find(function (p) { return +p.dataset.emotion!==emotion.code; });
      [matching,other].forEach(function (p) {
        event(p,'mouseenter'); checkHighlight(); event(p,'mouseleave');
        p.focus(); checkHighlight(); p.blur();
      });
      event(matching,'click',{bubbles:true}); checkHighlight();
      assert(!e.d.getElementById('pca-detail').hidden,'Profile click lost details in emotion mode');
    });
    actor.value='7'; actor.dispatchEvent(new e.w.Event('change'));
    assert(select.value==='' && e.d.querySelectorAll('.pca-point[opacity="1"]').length===7,'Following an actor retained the emotion restriction');
    assert(points.every(function (p,i) { return p.getAttribute('transform')===positions[i]; }),'Highlighting moved PCA coordinates');
    e.d.getElementById('pca-reset').click();
  });
  await check('PCA keyboard selects, moves and clears; one point is in Tab order',function () {
    var e=env(), n=e.d.querySelector('.pca-point'); n.focus(); key(n,'ArrowRight');
    var focused=e.d.activeElement; assert(focused!==n && focused.matches('.pca-point'),'Arrow navigation did not move');
    key(focused,'Enter'); assert(!e.d.getElementById('pca-detail').hidden,'Enter did not select');
    assert(e.d.querySelectorAll('.pca-point[tabindex="0"]').length===1,'Multiple point tab stops');
    key(focused,'Escape'); assert(e.d.getElementById('pca-detail').hidden,'Escape did not clear'); focused.blur();
  });
  await check('PCA profile deep links survive reload',async function () {
    await load('index.html#menu?method=pca&actor=sophie&emotion=anger&point=anger'); var e=env();
    assert(e.d.getElementById('pca-actor').value==='7' && e.d.getElementById('pca-emotion').value==='2','Deep-link filters not restored');
    assert(e.d.getElementById('pca-selection').textContent.includes('sophie · anger'),'Selected point not restored');
    assert(e.d.getElementById('pca-open').getAttribute('href').includes('actor=sophie'),'Emotion detail link lost actor');
  });
  await check('PCA fits phone and desktop in light and dark themes',async function () {
    var e=env();
    for(var theme of ['light','dark'])for(var width of [320,390,1100]) {
      e.d.documentElement.dataset.theme=theme; frame.style.width=width+'px'; await wait(50);
      assert(e.d.documentElement.scrollWidth<=e.w.innerWidth+1,'Page overflow at '+width+'px in '+theme);
    }
    frame.style.width='1100px';
  });
  await check('t-SNE uses the same 70 profiles and keeps selections when switching projection',function () {
    var e=env(), method=e.d.getElementById('projection-method'), n=e.d.querySelector('.pca-point');
    event(n,'click',{bubbles:true});
    var original=n.getAttribute('transform');
    method.value='tsne'; method.dispatchEvent(new e.w.Event('change'));
    assert(e.d.querySelector('.pca-point')===n && n.getAttribute('transform')!==original,'Projection replaced points or did not change positions');
    assert(e.d.getElementById('pca-weights-panel').hidden && !e.d.getElementById('tsne-panel').hidden,'t-SNE shows component weights or hides diagnostics');
    assert(e.d.querySelectorAll('#tsne-runs tr').length===9,'Missing sensitivity runs');
    assert(!e.d.getElementById('pca-variance').textContent.includes('%'),'t-SNE claims explained variance');
    assert(e.d.getElementById('pca-selection').textContent.includes('t-SNE 1'),'Selected coordinates still use PCA');
    assert(e.w.location.hash.includes('method=tsne'),'Projection absent from URL');
    n.focus(); key(n,'ArrowRight');
    assert(e.d.activeElement.matches('.pca-point') && e.d.activeElement!==n,'t-SNE keyboard navigation failed');
    e.d.activeElement.blur();
  });
  await check('All 9 t-SNE maps use exported coordinates, preserve aspect and highlight ten actors per emotion',function () {
    var e=env(), T=e.w.VIZ1_TSNE, points=Array.from(e.d.querySelectorAll('.pca-point'));
    var p=e.d.getElementById('tsne-perplexity'), s=e.d.getElementById('tsne-seed'), emotion=e.d.getElementById('pca-emotion');
    T.runs.forEach(function (run) {
      p.value=String(run.perplexity); p.dispatchEvent(new e.w.Event('change'));
      s.value=String(run.seed); s.dispatchEvent(new e.w.Event('change'));
      var xy=points.map(function (n) { return n.getAttribute('transform').match(/translate\(([^,]+),([^\)]+)\)/).slice(1).map(Number); });
      var scale=(xy[1][0]-xy[0][0])/(run.coordinates[1][0]-run.coordinates[0][0]);
      points.forEach(function (n,i) {
        assert(n===e.d.querySelectorAll('.pca-point')[i],'Run replaced a point');
        assert(Math.abs((xy[i][0]-xy[0][0])-scale*(run.coordinates[i][0]-run.coordinates[0][0]))<1e-8,'Wrong t-SNE x coordinate');
        assert(Math.abs((xy[i][1]-xy[0][1])+scale*(run.coordinates[i][1]-run.coordinates[0][1]))<1e-8,'Wrong t-SNE y coordinate or stretched aspect');
      });
      emotion.value='3'; emotion.dispatchEvent(new e.w.Event('change'));
      event(points[0],'mouseenter');
      var active=points.filter(function (n) { return n.getAttribute('opacity')==='1'; });
      assert(active.length===10 && active.every(function (n) { return n.dataset.emotion==='3'; }),'t-SNE emotion selection reduced actors');
      assert(e.d.getElementById('tsne-quality').textContent.includes(run.trustworthiness.toFixed(3)),'Diagnostics do not follow the run');
      points.forEach(function (n,i) { assert(n.getAttribute('transform')==='translate('+xy[i][0]+','+xy[i][1]+')','Hover/filter moved the fit'); });
      event(points[0],'mouseleave');
    });
  });
  await check('t-SNE URL restores settings, profile and ten highlighted actors; reset preserves method',async function () {
    await load('index.html#menu?method=tsne&perplexity=5&seed=2&actor=sophie&emotion=anger&point=anger');
    var e=env();
    assert(e.d.getElementById('projection-method').value==='tsne' && e.d.getElementById('tsne-perplexity').value==='5' && e.d.getElementById('tsne-seed').value==='2','Run not restored');
    assert(e.d.getElementById('pca-selection').textContent.includes('sophie · anger | t-SNE 1'),'Profile not restored');
    assert(e.d.querySelectorAll('.pca-point[opacity="1"]').length===10,'URL narrowed emotion to one actor');
    e.d.getElementById('pca-reset').click();
    assert(e.d.getElementById('projection-method').value==='tsne' && e.w.location.hash.includes('seed=2'),'Reset changed projection');
    assert(e.d.getElementById('pca-detail').hidden && e.d.querySelectorAll('.pca-point[opacity="1"]').length===70,'Reset left selection active');
    var method=e.d.getElementById('projection-method'); method.value='pca'; method.dispatchEvent(new e.w.Event('change'));
    assert(!e.d.getElementById('pca-weights-panel').hidden && e.d.getElementById('tsne-panel').hidden,'Returning to PCA did not restore component panel');
  });
  await check('t-SNE handles invalid links and fits all viewports and themes',async function () {
    await load('index.html#menu?method=tsne&perplexity=999&seed=999'); var e=env();
    assert(e.d.getElementById('tsne-perplexity').value==='15' && e.d.getElementById('tsne-seed').value===String(e.w.VIZ1_TSNE.default.seed),'Invalid parameters did not fall back');
    e.d.querySelector('#tsne-panel details').open=true;
    for(var theme of ['light','dark'])for(var width of [320,390,1100]) {
      e.d.documentElement.dataset.theme=theme; frame.style.width=width+'px'; await wait(50);
      assert(e.d.documentElement.scrollWidth<=e.w.innerWidth+1,'t-SNE page overflow at '+width+'px in '+theme);
    }
    frame.style.width='1100px';
  });
  await check('Home projections survive opening emotion details and Escape there does not clear them',async function () {
    await load('index.html#menu?method=tsne&perplexity=5&seed=2&actor=sophie&emotion=anger&point=anger');
    var e=env(), panel=e.d.getElementById('screen-projections'), n=panel.querySelector('.pca-point');
    e.d.getElementById('pca-open').click(); await wait(650);
    assert(panel.parentElement.hidden && e.w.location.hash.includes('actor=sophie'),'Profile link did not open actor/emotion details');
    key(e.d.body,'Escape');
    e.d.getElementById('back').click();
    assert(!panel.parentElement.hidden && panel.querySelector('.pca-point')===n,'Returning home replaced or hid projections');
    assert(e.d.getElementById('projection-method').value==='tsne' && e.d.getElementById('tsne-seed').value==='2','Returning home lost run settings');
    assert(e.d.getElementById('pca-selection').textContent.includes('sophie · anger'),'Escape in another view cleared the home selection');
  });
  await check('Legacy PCA/t-SNE links redirect to the integrated home and preserve state',async function () {
    await load('pca.html#method=tsne&perplexity=30&seed=2&actor=wayne&point=happiness'); var e=env();
    assert(e.w.location.pathname.endsWith('/index.html') && !e.d.getElementById('home-analysis').hidden,'Legacy projection address did not redirect home');
    assert(e.d.getElementById('tsne-perplexity').value==='30' && e.d.getElementById('tsne-seed').value==='2','Legacy redirect lost settings');
    assert(e.d.getElementById('pca-selection').textContent.includes('wayne · happiness'),'Legacy redirect lost selection');
  });
  await check('No runtime errors or rejected data loads',function () { assert(errors.length===0,errors.join('; ')); });
  document.getElementById('status').textContent=failures ? failures+' checks failed' : 'All checks passed';
  document.title=failures ? 'FAIL · BEAT browser checks' : 'PASS · BEAT browser checks';
})();
