// One emotion screen for body and face; shared actor rows, comparisons and recording details (L3/L4).
(function () {
  var D = window.VIZ1_DATA, B = D.body, F = D.face;
  var PART_TEXT = {head:'neck and head', trunk:'spine and collarbones', arms:'shoulders and elbows', hands:'wrists and fingers', legs:'pelvis and legs'};
  var EMO = {};
  D.emotions.forEach(function (e) { EMO[e.code] = e; });
  var S = {screen:'menu', primary:null, compare:[], view:'body', part:'hands', plot:'speed', zone:'mouth', move:'smile', measure:'movement', baseline:'neutral', hover:null, pinned:null};
  var bodyPlot = 'speed';
  function color(code) { return code === 0 ? 'var(--emo-neutral)' : 'var(--emo-' + EMO[code].name + ')'; }
  function codes() { return [S.primary].concat(S.compare); }
  function el(id) { return document.getElementById(id); }
  function f2(v) { return v.toFixed(2); }
  function f3(v) { return v.toFixed(3); }
  function present(v) { return v != null && Number.isFinite(v); }
  function tip(ev, html) {
    var box = el('tip');
    if (html != null) box.innerHTML = html;
    box.hidden = false;
    var p = tipPoint(ev), x = p[0] + 14, y = p[1] + 14;
    if (x + box.offsetWidth > window.innerWidth - 8) x = p[0] - box.offsetWidth - 14;
    box.style.left = Math.max(8,x) + 'px'; box.style.top = Math.max(8,Math.min(y,window.innerHeight-box.offsetHeight-8)) + 'px';
  }
  function hideTip() { el('tip').hidden = true; }
  function clearActor() {
    S.hover = null; S.pinned = null; el('plot').__focusKey = null;
    hideTip(); if (S.screen === 'emotion' && S.plot !== 'time') renderPlot(); syncHash();
  }
  el('clear-actor').addEventListener('click',clearActor);
  document.addEventListener('keydown',function (ev) { if (ev.key === 'Escape' && S.screen === 'emotion' && S.plot !== 'time') clearActor(); });

  var menu = initMenu(el('cards'),function (code) {
    S.primary = code; S.compare = []; S.hover = null; S.pinned = null;
    S.view = 'body'; S.plot = bodyPlot; go('emotion'); window.scrollTo(0,0);
  });
  var homeStage=el('home-stage');
  function fitStickyMenu() {
    // Let a tall menu scroll into view before the analysis page covers it.
    var height=homeStage.offsetHeight;
    el('content').style.setProperty('--menu-screen-height', height+'px');
    homeStage.style.setProperty('--menu-sticky-top', Math.min(0, window.innerHeight-height)+'px');
  }
  new ResizeObserver(fitStickyMenu).observe(homeStage);
  window.addEventListener('resize',fitStickyMenu);

  var timeView = initTimeView(tip,hideTip);
  var projections = initMovementProfiles(el('screen-projections'), {onChange:function () { if(S.screen==='menu')syncHash(); }});
  initOverview(el('screen-overview'),{data:D,tip:tip,hideTip:hideTip,onOpen:function (code,part) {
    S.primary=code; S.compare=[]; S.hover=null; S.pinned=null;
    S.view='body'; S.part=part; S.plot='ratio'; bodyPlot='ratio'; go('emotion'); window.scrollTo(0,0);
  }});
  function setHash(h) { try { history.replaceState(null,'','#'+h); } catch (e) {} }
  function syncHash() {
    if (S.screen !== 'emotion') { var projectionQuery=projections.query(); setHash('menu'+(projectionQuery ? '?'+projectionQuery : '')); return; }
    var q = ['part='+S.part,'chart='+S.plot];
    if (S.view === 'face') q.push('view=face','zone='+S.zone,'move='+S.move,'measure='+S.measure,'ref='+S.baseline);
    if (S.compare.length) q.push('with='+S.compare.map(function (c) { return EMO[c].name; }).join(','));
    var actor = D.actors.find(function (a) { return a.id === S.pinned; });
    if (actor) q.push('actor='+actor.name);
    setHash(EMO[S.primary].name+'?'+q.join('&'));
  }
  function readHash() {
    var h;
    try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { return false; }
    var i = h.indexOf('?'), emotion = D.emotions.find(function (e) { return e.name === (i<0 ? h : h.slice(0,i)); });
    if (!emotion) {
      if (h === 'menu' || h.indexOf('menu?') === 0) {
        var projectionQuery=i<0 ? '' : h.slice(i+1);
        projections.readHash(projectionQuery); go('menu');
        if(new URLSearchParams(projectionQuery).has('method'))el('screen-projections').scrollIntoView({block:'start'});
        return true;
      }
      return false;
    }
    var q = {};
    (i<0 ? '' : h.slice(i+1)).split('&').forEach(function (kv) { var j=kv.indexOf('='); if(j>0)q[kv.slice(0,j)]=kv.slice(j+1); });
    S.primary=emotion.code; S.hover=null; S.view=q.view==='face' ? 'face' : 'body';
    S.part=B.parts.some(function (p) { return p.id===q.part; }) ? q.part : 'hands';
    S.plot=['speed','ratio','time'].indexOf(q.chart)>=0 ? q.chart : 'speed';
    if (S.view==='body') bodyPlot=S.plot;
    S.zone=F.zones.some(function (z) { return z.id===q.zone; }) ? q.zone : 'mouth';
    var moves=F.movements.filter(function (m) { return m.zone===S.zone; });
    S.move=moves.some(function (m) { return m.id===q.move; }) ? q.move : moves[0].id;
    S.measure=q.measure==='intensity' ? 'intensity' : 'movement'; S.baseline=q.ref==='others' ? 'others' : 'neutral';
    S.compare=[];
    (q['with'] || '').split(',').forEach(function (n) {
      var e=D.emotions.find(function (e) { return e.name===n; });
      if(e && e.code!==S.primary && S.compare.indexOf(e.code)<0)S.compare.push(e.code);
    });
    var actor=D.actors.find(function (a) { return a.name===q.actor; }); S.pinned=actor ? actor.id : null;
    go('emotion'); window.scrollTo(0,0); return true;
  }
  window.addEventListener('hashchange',function () { if(!readHash())go('menu'); });
  function go(screen) {
    if (coverFrame) stopCoverScroll();
    S.screen=screen; S.hover=null;
    el('screen-menu').hidden=screen!=='menu'; el('screen-emotion').hidden=screen!=='emotion';
    el('home-intro').hidden=screen!=='menu'; el('home-analysis').hidden=screen!=='menu';
    el('analysis-navigation').hidden=screen!=='menu';
    el('projection-tip').hidden=true;
    document.body.classList.toggle('home',screen==='menu');   // the home page is centered
    el('scroll-cue').hidden=screen!=='menu';
    if(screen!=='menu') document.documentElement.style.removeProperty('--cover-p'); else updateCover();
    if(screen==='menu') { fitStickyMenu(); menu.start(); timeView.hide(); } else menu.stop();
    closeAdd(); hideTip(); render(); syncHash();
  }
  el('back').addEventListener('click',function () { go('menu'); });
  var coverMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  var coverFrame;
  function stopCoverScroll() {
    if (!coverFrame) return;
    window.cancelAnimationFrame(coverFrame);
    coverFrame=null;
    document.documentElement.classList.remove('cover-scrolling');
  }
  function scrollCoverTo(top) {
    stopCoverScroll();
    if (coverMotion.matches) {
      window.scrollTo(0,top);
      return;
    }
    var start=window.scrollY, started=performance.now(), duration=950;
    document.documentElement.classList.add('cover-scrolling');
    function step(now) {
      var progress=Math.min(1,(now-started)/duration);
      var eased=progress*progress*(3-2*progress);
      window.scrollTo(0,start+(top-start)*eased);
      if (progress < 1) coverFrame=window.requestAnimationFrame(step);
      else stopCoverScroll();
    }
    coverFrame=window.requestAnimationFrame(step);
  }
  window.addEventListener('wheel',stopCoverScroll,{passive:true});
  window.addEventListener('touchstart',stopCoverScroll,{passive:true});
  el('show-analysis').addEventListener('click',function () {
    var analysis=el('home-analysis');
    analysis.focus({preventScroll:true});
    scrollCoverTo(window.scrollY+analysis.getBoundingClientRect().top);
  });
  el('show-menu').addEventListener('click',function () {
    el('menu-title').focus({preventScroll:true});
    scrollCoverTo(0);
  });

  // Scroll cue and cover transition: while the overview slides over the menu, the menu fades and blurs behind
  // a frosted-glass layer, so the overview feels like a new page. --cover-p goes from 0 (menu) to 1 (overview).
  var cue=el('scroll-cue');
  function updateCover() {
    if (S.screen!=='menu') return;
    var h=Math.max(1,el('home-analysis').getBoundingClientRect().top+window.scrollY-60);
    var p=Math.max(0,Math.min(1,window.scrollY/h));
    document.documentElement.style.setProperty('--cover-p',p.toFixed(3));
    var down=p<0.5;
    cue.classList.toggle('up',!down);
    cue.setAttribute('aria-label',down ? 'Scroll to the overview' : 'Back to the emotions');
  }
  window.addEventListener('scroll',updateCover,{passive:true});   // cheap: one layout read, two CSS updates
  cue.addEventListener('click',function () { el(cue.classList.contains('up') ? 'show-menu' : 'show-analysis').click(); });
  document.querySelector('.skip').addEventListener('click',function (ev) {
    ev.preventDefault(); el('content').focus(); el('content').scrollIntoView({block:'start'});
  });

  var setPart=initSkeleton(el('skeleton'),function (p) { S.part=p; render(); });
  B.parts.forEach(function (p) {
    var b=document.createElement('button'); b.type='button'; b.textContent=p.label; b.dataset.id=p.id;
    b.addEventListener('click',function () { S.part=p.id; render(); }); el('part-buttons').appendChild(b);
  });
  function chooseZone(z) { S.zone=z; S.move=F.movements.find(function (m) { return m.zone===z; }).id; render(); }
  var setZone=initFace(el('face'),chooseZone);
  F.zones.forEach(function (z) {
    var b=document.createElement('button'); b.type='button'; b.textContent=z.label; b.dataset.id=z.id;
    b.addEventListener('click',function () { chooseZone(z.id); }); el('zone-buttons').appendChild(b);
  });
  var viewButtons=document.querySelectorAll('[data-view]'), segButtons=document.querySelectorAll('#chart-types [data-plot]');
  viewButtons.forEach(function (b) { b.addEventListener('click',function () {
    if(S.view===b.dataset.view)return;
    if(S.view==='body')bodyPlot=S.plot;
    S.view=b.dataset.view;
    S.plot=S.view==='body' ? bodyPlot : S.plot;
    el('plot').__focusKey=null; render();
  }); });
  segButtons.forEach(function (b) { b.addEventListener('click',function () {
    S.plot=b.dataset.plot; if(S.view==='body')bodyPlot=S.plot; render();
  }); });
  el('face-measure').addEventListener('change',function (ev) { S.measure=ev.target.value; render(); });
  el('face-move').addEventListener('change',function (ev) { S.move=ev.target.value; render(); });
  el('face-baseline').addEventListener('change',function (ev) { S.baseline=ev.target.value; render(); });

  var addBtn=el('add'), addMenu=el('add-menu');
  function closeAdd() { addMenu.hidden=true; addBtn.setAttribute('aria-expanded','false'); }
  addBtn.addEventListener('click',function (ev) {
    ev.stopPropagation(); if(!addMenu.hidden) { closeAdd(); return; }
    addMenu.textContent='';
    D.emotions.filter(function (e) { return codes().indexOf(e.code)<0; }).forEach(function (e) {
      var b=document.createElement('button'); b.type='button';
      var i=document.createElement('i'); i.style.setProperty('--c',color(e.code)); b.appendChild(i); b.appendChild(document.createTextNode(e.name));
      b.addEventListener('click',function () { S.compare.push(e.code); closeAdd(); render(); }); addMenu.appendChild(b);
    });
    addMenu.hidden=false; addBtn.setAttribute('aria-expanded','true');
    var first=addMenu.querySelector('button'); if(first)first.focus();
  });
  document.addEventListener('click',function (ev) { if(!addMenu.hidden && !addMenu.contains(ev.target))closeAdd(); });
  document.addEventListener('keydown',function (ev) { if(ev.key==='Escape' && !addMenu.hidden) { closeAdd(); addBtn.focus(); } });
  function renderChips() {
    var box=el('chips'); box.textContent='';
    codes().forEach(function (code,k) {
      var chip=document.createElement('span'); chip.className='chip';
      var i=document.createElement('i'); i.style.setProperty('--c',color(code)); chip.appendChild(i); chip.appendChild(document.createTextNode(EMO[code].name));
      if(k>0) {
        var b=document.createElement('button'); b.type='button'; b.textContent='×'; b.setAttribute('aria-label','Remove '+EMO[code].name);
        b.addEventListener('click',function () { S.compare=S.compare.filter(function (c) { return c!==code; }); render(); }); chip.appendChild(b);
      }
      box.appendChild(chip);
    });
    addBtn.disabled=codes().length>=D.emotions.length;
  }

  function chartData() {
    if(S.view==='body') {
      var part=B.parts.find(function (p) { return p.id===S.part; });
      return {title:(S.part==='legs' ? 'Legs' : part.label)+' ('+PART_TEXT[S.part]+')', values:B.speed[S.part], ratios:B.ratio[S.part],
        recordings:B.recordings[S.part], unit:'arm lengths/s', label:'average speed (arm lengths/s, log scale)',
        reference:function (code,id) { return B.speed[S.part][0][id]; }};
    }
    var move=F.movements.find(function (m) { return m.id===S.move; });
    var values=F.values[S.measure][S.move];
    return {title:F.zones.find(function (z) { return z.id===S.zone; }).label+' ('+move.label.toLowerCase()+')', values:values,
      ratios:F.ratio[S.measure][S.baseline][S.move], recordings:F.recordings[S.measure][S.move],
      unit:S.measure==='intensity' ? 'weight' : 'weight change/s',
      label:S.measure==='intensity' ? 'intensity (mean weight, 0–1)' : 'movement (weight change/s)',
      reference:function (code,id) { return S.baseline==='neutral' ? values[0][id] : d3.mean(D.emotions.filter(function (e) { return e.code!==code; }),function (e) { return values[e.code][id]; }); }};
  }
  function valueAxis(info) {
    var all=[];
    for(var c=0;c<=7;c++)D.actors.forEach(function (a) { var v=info.values[c][a.id]; if(present(v))all.push(v); });
    if(S.pinned!=null)[0].concat(codes()).forEach(function (code) { info.recordings[code][S.pinned].forEach(function (r) { all.push(r.v); }); });
    if(S.view==='face') {
      var hi=d3.max(all) || 1, domain=[0,S.measure==='intensity' ? Math.min(1,hi*1.1) : hi*1.1];
      return {type:'linear', domain:domain, ticks:d3.ticks(0,domain[1],5), tickText:d3.format('.2~f'), ref:null, label:info.label};
    }
    var lo=d3.min(all)/1.15, hi=d3.max(all)*1.15;
    return {domain:[lo,hi],ticks:[0.01,0.02,0.05,0.1,0.2,0.5,1,2].filter(function (v) { return v>=lo && v<=hi; }),tickText:String,ref:null,label:info.label};
  }
  function renderRecordings(rows,info) {
    var selected=D.actors.find(function (a) { return a.id===S.pinned; });
    el('actor-selection').hidden=!selected; el('selected-actor').textContent=selected ? selected.name : '';
    el('recording-detail').hidden=!selected;
    if(!selected)return;
    rows.forEach(function (r) {
      var base=S.plot==='ratio' ? info.reference(r.key,selected.id) : 1;
      var valid=S.plot!=='ratio' || present(info.ratios[r.key][selected.id]);
      r.recordings=valid ? info.recordings[r.key][selected.id].map(function (v) { return {seq:v.seq,v:v.v/base}; }) : [];
    });
    el('recording-caption').textContent='Small ticks: '+selected.name+'’s individual recordings on the same axis.';
    var tbody=el('recording-values'); tbody.textContent='';
    rows.forEach(function (r) { r.recordings.forEach(function (v) {
      var tr=tbody.insertRow();
      [r.label,v.seq,S.plot==='ratio' ? '×'+f3(v.v) : f3(v.v)+' '+info.unit].forEach(function (t) { tr.insertCell().textContent=t; });
    }); });
  }
  function renderPlot() {
    var info=chartData(), valuesMode=S.plot==='speed', ref=S.view==='face' && S.baseline==='others' ? 'other emotions' : 'neutral';
    var conditionCodes=valuesMode ? [0].concat(codes()) : codes();
    var rows=conditionCodes.map(function (code) {
      var values=D.actors.map(function (a) {
        var v=(valuesMode ? info.values : info.ratios)[code][a.id], condition=code===0 ? 'neutral' : EMO[code].name;
        return {id:a.id,name:a.name,v:v,tip:'<b>'+a.name+'</b> · '+condition+'<br>'+(present(v) ? (valuesMode ? f3(v)+' '+info.unit : '×'+f2(v)+' vs '+ref) : 'No ratio available')};
      });
      var valid=values.filter(function (d) { return present(d.v); }), median=d3.median(valid,function (d) { return d.v; });
      var higher=code===0 ? null : D.actors.filter(function (a) { return present(info.ratios[code][a.id]) && info.ratios[code][a.id]>1; }).length;
      var n=code===0 ? valid.length : D.actors.filter(function (a) { return present(info.ratios[code][a.id]); }).length;
      return {key:code,label:code===0 ? 'neutral' : EMO[code].name,color:color(code),values:values,
        right:[present(median) ? (valuesMode ? 'median '+f3(median) : '×'+f2(median)) : '',
          code===0 ? n+' actors' : valuesMode ? (S.view==='body' ? higher+' of '+n+' faster than neutral' : D.actors.filter(function (a) { return info.values[code][a.id]>info.values[0][a.id]; }).length+' of '+valid.length+' higher than neutral') : higher+' of '+n+' actors above ×1']};
    });
    var axis=valuesMode ? valueAxis(info) : {domain:[Math.pow(2,-1.5),Math.pow(2,1.5)],ticks:[0.5,0.7,1,1.4,2],tickText:function (v) { return '×'+v; },
      ref:1,refText:'×1 = '+ref,label:'ratio to each actor’s '+ref+' (log scale)'};
    el('plot-title').textContent=info.title;
    renderRecordings(rows,info);
    drawRows(el('plot'),{rows:rows,axis:axis,highlight:S.hover!=null ? S.hover : S.pinned,pinned:S.pinned,tip:tip,hideTip:hideTip,
      recordingUnit:valuesMode ? info.unit : '× '+ref,onClear:clearActor,
      onHover:function (id) { if(S.hover===id)return; S.hover=id; renderPlot(); },
      onPick:function (id) { S.pinned=S.pinned===id ? null : id; S.hover=null; hideTip(); renderPlot(); syncHash(); }});
    var how='One dot = one actor; band = middle half of actors; thick line = median. Hover to follow; click for recordings.';
    if(!valuesMode)how+=' ×1 = reference, ×2 = twice as much, ×0.5 = half.';
    var measured=S.view==='body' ? 'Average joint speed over each recording (distance travelled per second), averaged across recordings.' : S.measure==='intensity' ? 'Average facial weight (0–1).' : 'How fast facial weights change.';
    if(!valuesMode && S.view==='face')measured+=' Actors with a near-zero reference are omitted.';
    el('plot-reading').textContent=how;
    el('how').innerHTML='<p><b>What is measured.</b> '+measured+'</p>';
  }
  function render() {
    S.hover=null; hideTip(); if(S.screen!=='emotion')return;
    var title=el('emo-title'); title.textContent=''; title.style.setProperty('--c',color(S.primary));
    var dot=document.createElement('span'); dot.className='dot'; title.appendChild(dot); title.appendChild(document.createTextNode(EMO[S.primary].name));
    var face=S.view==='face';
    el('body-picker').hidden=face; el('face-picker').hidden=!face; el('face-controls').hidden=!face;
    viewButtons.forEach(function (b) { b.setAttribute('aria-pressed',String(b.dataset.view===S.view)); });
    el('skeleton').style.setProperty('--pick',color(S.primary)); el('face').style.setProperty('--pick',color(S.primary));
    setPart(S.part); setZone(S.zone);
    el('part-buttons').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed',String(b.dataset.id===S.part)); });
    el('zone-buttons').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed',String(b.dataset.id===S.zone)); });
    el('face-measure').value=S.measure; el('face-baseline').value=S.baseline;
    d3.select(el('face-move')).selectAll('option').data(F.movements.filter(function (m) { return m.zone===S.zone; }),function (m) { return m.id; }).join('option')
      .attr('value',function (m) { return m.id; }).text(function (m) { return m.label; }); el('face-move').value=S.move;
    el('face-baseline-control').hidden=!face || S.plot==='speed';
    segButtons.forEach(function (b) {
      b.setAttribute('aria-pressed',String(b.dataset.plot===S.plot));
      if(b.dataset.plot==='speed')b.textContent=face ? (S.measure==='intensity' ? 'Intensity' : 'Movement') : 'Speed';
      if(b.dataset.plot==='ratio')b.textContent=face && S.baseline==='others' ? 'Ratio to other emotions' : 'Ratio to neutral';
    });
    var time=S.plot==='time'; el('compare').hidden=time; el('plot').toggleAttribute('hidden',time); el('time-view').hidden=!time;
    if(time) { closeAdd(); el('actor-selection').hidden=true; el('recording-detail').hidden=true; renderTime(); }
    else { timeView.hide(); renderChips(); renderPlot(); }
    syncHash();
  }
  function renderTime() {
    el('plot-title').textContent=chartData().title;
    var face=S.view==='face', ref=face && S.baseline==='others' ? 'other emotions' : 'neutral';
    var title=face ? F.movements.find(function (m) { return m.id===S.move; }).label+' · '+S.measure : 'Movement speed · '+B.parts.find(function (p) { return p.id===S.part; }).label;
    timeView.show(EMO[S.primary].name,face ? {view:'face',move:S.move,measure:S.measure,baseline:S.baseline,title:title} : {view:'body',part:S.part,title:title},color(S.primary));
    el('plot-reading').textContent='Same words aligned across actors. ×1 = '+(face ? (S.baseline==='others' ? 'the actor’s own level in the other emotions' : 'the actor’s own neutral level') : 'each actor’s neutral speed')+
      '. Play, click or use arrow keys to move.'+(face ? ' Actors with a near-zero reference are left out.' : '');
    el('how').innerHTML='<p><b>What is measured.</b> '+(face ? (S.measure==='intensity' ? 'Facial weight' : 'How fast the facial weight changes') : 'Joint speed')+
      ' with a centered average over ~1 s.</p><p><b>Voice volume (bottom chart).</b> How loud each actor speaks at every moment of the same text: 0 = silence (the pauses between words), ×1 = the actor’s usual loudness (in the other emotions, or in neutral: see the menu above), ×2 = twice as loud. Same lines as the chart above: colored = median of the 10 actors, shaded = middle half, black = the actor you follow. Each actor is compared only with themselves, because the microphone level was different for every actor.</p>';
  }
  if(!readHash())go('menu');
})();
