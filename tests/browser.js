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
    assert(e.d.querySelector('#time-chart path[stroke-dasharray="4 3"]'),'Catherine line is not dashed');
    assert(!e.d.querySelector('#time-chart path[d*="NaN"]'),'Invalid SVG coordinates');
  });
  await load('face.html');
  await check('Face hover clears and filtering preserves keyed nodes',async function () {
    var e=env(), n=dot(3,1,'#face-plot'), chart=e.d.getElementById('face-plot');
    event(n,'mouseenter'); assert(dot(3,1,'#face-plot')===n,'Face dot replaced on hover');
    event(n,'mouseleave'); assert(chart.__rowsChart.cfg.highlight==null,'Face highlight stuck');
    e.d.getElementById('emo-3').click(); await wait(650);
    assert(dot(3,1,'#face-plot')===n,'Other emotion filtering replaced node');
    e.d.getElementById('emo-3').click(); await wait(650);
    assert(e.d.querySelectorAll('#face-plot .dot').length===70,'Face rows not restored');
    event(n,'click',{bubbles:true}); assert(!e.d.getElementById('actor-selection').hidden,'Face pin missing');
    e.d.getElementById('clear-actor').click(); assert(chart.__rowsChart.cfg.highlight==null,'Face pin stuck');
  });
  await check('Face supports zero selected emotions and rapid re-add',async function () {
    var e=env(); e.d.querySelectorAll('.boxes input').forEach(function (n) { if(n.checked)n.click(); }); await wait(650);
    assert(e.d.querySelectorAll('#face-plot .dot').length===0,'Dots remain with no emotions');
    assert(e.d.querySelector('#face-plot .empty-chart'),'Empty-state message missing');
    e.d.getElementById('emo-1').click(); e.d.getElementById('emo-1').click(); e.d.getElementById('emo-1').click(); await wait(650);
    assert(e.d.querySelectorAll('#face-plot .dot').length===10,'Rapid filtering duplicates dots');
    assert(!dot(3,1,'#face-plot').hasAttribute('aria-hidden'),'Re-added face dot is inaccessible');
  });
  await check('No runtime errors or rejected data loads',function () { assert(errors.length===0,errors.join('; ')); });
  document.getElementById('status').textContent=failures ? failures+' checks failed' : 'All checks passed';
  document.title=failures ? 'FAIL · BEAT browser checks' : 'PASS · BEAT browser checks';
})();
