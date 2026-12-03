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
  await check('No runtime errors or rejected data loads',function () { assert(errors.length===0,errors.join('; ')); });
  document.getElementById('status').textContent=failures ? failures+' checks failed' : 'All checks passed';
  document.title=failures ? 'FAIL · BEAT browser checks' : 'PASS · BEAT browser checks';
})();
