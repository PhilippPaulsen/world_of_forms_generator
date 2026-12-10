// Die Leiste bedient dieselbe Ergebnisebene in allen drei Ebenenansichten.
(function () {
  'use strict';
  const bar = document.getElementById('truchet-bar');
  const element = name => document.getElementById('truchet-' + name);
  const toggle = element('toggle'), seed = element('seed'), group = element('group');
  const status = element('status');
  const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12a9 9 0 0 0 9-9m0 18a9 9 0 0 1 9-9"/></svg>';
  let opener, countedEdges, budget = '';

  // task 194: the steppers (seed, size, group, orientation) collect their steps in `pending` and apply them ONCE, DEBOUNCE_MS after the last step; the display reads the pending values (cur) at once. Rules: switching on, export, session save, layer change, undo/redo (any control outside the bar) and every immediate control flush first; switching off and Cancel discard.
  const DEBOUNCE_MS = 200, SLOW_MS = 2000;
  let pending = null, pendingTimer = 0;
  const cur = () => pending && Truchet.state ? {...Truchet.state, ...pending} : Truchet.state;
  function flush() {
    clearTimeout(pendingTimer); pendingTimer = 0;
    if (!pending) return;
    const patch = pending; pending = null;
    if (!Truchet.state) { sync(); return; }
    try { Truchet.configure({...patch,useWorker:true}); redraw(); }
    finally { sync(); }   // a rejected patch: the display jumps back to the real state
  }
  function discard() {
    clearTimeout(pendingTimer); pendingTimer = 0;
    if (pending) { pending = null; sync(); }
  }
  function change(patch, defer) {
    if (defer && Truchet.state) {
      pending = {...pending, ...patch};
      clearTimeout(pendingTimer); pendingTimer = setTimeout(flush, DEBOUNCE_MS);
      sync();
      return;
    }
    const merged = {...pending, ...patch}; pending = null;
    clearTimeout(pendingTimer); pendingTimer = 0;
    Truchet.configure({...merged,useWorker:true});
    redraw();
  }
  // Every control outside the bar's steppers flushes before it acts (capture phase: before the control's own handler).
  const flushOutside = e => { if (pending && !(e.target instanceof Element && e.target.closest('#truchet-bar'))) flush(); };
  for (const type of ['pointerdown', 'keydown', 'click', 'change']) document.addEventListener(type, flushOutside, true);
  window.TruchetUI = {flush, discard, hasPending: () => !!pending};
  element('cancel').addEventListener('click',()=>{discard();Truchet.cancel();});
  let lastAxis='';
  const families=()=>currentShape==='triangle'?Truchet.triangleFamilies:currentShape==='hex'?Truchet.hexFamilies:Truchet.squareOrientations;
  const isImpossible=reason=>['even','fixed','norotile','diagonal','seam','composition'].includes(reason);
  const reasons={
    faceMap:'truchet.hexFaceMap',ok:'truchet.feasible', fixed:'truchet.fixed', seam:'truchet.seam', capacity:'truchet.capacity',
    partition:'truchet.partition', diagonal:'truchet.diagonal', even:'truchet.even', nodes:'truchet.nodes', limit:'truchet.limit', norotile:'truchet.norotile', composition:'truchet.composition',
    empty:'truchet.empty', curve:'truchet.curve'
  };
  const makeId=(family,axis)=>axis?family+'_'+axis:family;
  const reason=id=>Truchet.state.availability?.[id]||(currentShape!=='square'&&id!==Truchet.state.group?'':Truchet.state.error);
  function best(family,preferred){
    const axes=families()[family],start=Math.max(0,axes.indexOf(preferred));
    const ordered=axes.slice(start).concat(axes.slice(0,start)).map(axis=>makeId(family,axis));
    return ordered.find(id=>reason(id)==='ok')||ordered.find(id=>!isImpossible(reason(id)))||ordered[0];
  }
  function hexReason(code){return ({limit:'truchet.hexSearchLimit',composition:'truchet.hexComposition',seam:'truchet.hexSeam',capacity:'truchet.hexCapacity'})[code]||reasons[code]||'truchet.unverified';}
  function selectFamily(family,defer){
    const id=best(family,lastAxis), s=cur();
    if(id.includes('_'))lastAxis=id.split('_')[1];
    change(currentShape==='triangle'?{group:id,triangleSize:s.triangleSize||1}:currentShape==='hex'?{group:id,hexSize:s.hexSize||1}:{group:id,quarterSize:s.quarterSize||2},defer);
  }
  function selectAxis(axis,defer){
    lastAxis=axis;
    change({group:makeId(cur().group.split('_')[0],axis)},defer);
  }
  // nextOf: the value a step would select (null: no other value to step to); apply: selects it; step: both. The steppers ask nextOf (UI.stepper compute), apply runs after the step.
  function nextOf(direction,axis=false){
    const current=cur();
    if(!current)return null;
    const square=currentShape==='square'||currentShape==='hex'&&current.hexSize||currentShape==='triangle'&&current.triangleSize, [family,orientation='']=current.group.split('_');
    const choices=axis?families()[family]:square?Object.keys(families()):Truchet.lists[currentShape];
    const value=axis?orientation:family;
    const allowed=choices.filter(v=>!square||v===value||!isImpossible(reason(axis?makeId(family,v):best(v,lastAxis))));
    const next=allowed[(allowed.indexOf(value)+direction+allowed.length)%allowed.length];
    if(allowed.length<2||next===undefined||next===value)return null;
    return {axis,square:!!square,value:next};
  }
  function apply(target){
    if(target.axis)selectAxis(target.value,true);else if(target.square)selectFamily(target.value,true);else change({group:target.value},true);
  }
  function step(direction,axis=false){
    const target=nextOf(direction,axis);
    if(target)apply(target);
  }
  const perpendicular={h:'v',v:'h',d1:'d2',d2:'d1'};
  function axesFor(family,axis){
    const pair=axis==='s'?['h','v']:axis==='d'?['d1','d2']:[axis];
    if(family==='p4g')return [...pair.map(d=>[d,false]),...(axis==='s'?['d1','d2']:['h','v']).map(d=>[d,true])];
    if(family==='pmg')return [[axis,false],[perpendicular[axis],true]];
    return pair.filter(Boolean).map(d=>[d,family==='pg'||family==='pgg']);
  }
  const axisText={h:'truchet.horizontal',v:'truchet.vertical',d1:'truchet.downRight',d2:'truchet.upRight'};
  function description(id){
    const [g,a]=id.split('_');
    if(currentShape!=='square'){
      const point=({p1:'C1',p2:'C2',p3:'C3',p6:'C6',pm:'D1',pg:'D1',cm:'D1',p3m1:'D3',p31m:'D3',p6m:'D6'})[g]||'D2';
      const text=[id,point,...hexAxes(g,a).map(([dir,glide])=>
        UI.t(glide?'truchet.glideAxis':'truchet.mirrorAxis')+' '+hexAxis(dir)),UI.t(hexReason(reason(id)))];
      const s=Truchet.state, result=s.group===id && !s.error && s.layer?.quarterResult;
      // Mit Ergebnis nennen die Zeilen unten den tatsächlich verwendeten Anker; ohne Ergebnis gilt die allgemeine Regel.
      if(currentShape==='triangle'&&!result)text.push(UI.t('truchet.triangleAnchor'));
      if(currentShape==='triangle'&&['pm_a0','pm_b30','pm_a60','pm_b90','pm_a120','pm_b150','p3m1_A','p31m_B'].includes(id))text.push(UI.t('truchet.triangleSubgroup'));
      if(['pm','pg','pmm','pmg','pgg'].includes(g))text.push(UI.t('truchet.hexSubgroup'));
      if(result){
        text.push(id+' → '+result.variant);
        if(result.offset>0)text.push(UI.t('truchet.hexOffset',{value:+result.offset.toFixed(2)}));
        const anchor=Truchet.viewAnchor();
        if(anchor)text.push(UI.t(anchor.kind==='centroid'?'truchet.viewCentroid':anchor.kind==='cell'?'truchet.viewCell':'truchet.viewElement',{value:anchor.shift?Math.round(anchor.shift.x*100)/100+' / '+Math.round(anchor.shift.y*100)/100:'0 / 0'}));
        if(result.shiftedExact>0)text.push(UI.t('truchet.hexShiftedExact',{value:+result.shiftedExact.toFixed(2)}));
      }
      return text.join(' · ');
    }
    const point=({p1:'C1',p2:'C2',p4:'C4',p4m:'D4',p4g:'D4',pm:'D1',pg:'D1',cm:'D1'})[g]||'D2';
    const dirs=g==='p4m'?['h','v','d1','d2'].map(d=>[d,false]):axesFor(g,a);
    const parts=[id,point,...dirs.map(([d,glide])=>UI.t(glide?'truchet.glideAxis':'truchet.mirrorAxis')+' '+UI.t(axisText[d]))];

    parts.push(UI.t(reasons[reason(id)]||'truchet.unverified'));
    return parts.join(' · ');
  }
  // Die erste Speiche liegt bei 240° im Canvas. Ungerichtete Achsen werden modulo 180° benannt.
  function hexAngle(a){
    const c=Truchet.state.layer?.centroid||centroid,p=outerCorners[0];
    const base=Math.round(Math.atan2(p.y-c.y,p.x-c.x)*180/Math.PI);
    if(currentShape==='triangle'){
      const [u,v]=outerCorners;
      const direction=Math.atan2(v.y-u.y,v.x-u.x)*180/Math.PI;
      return ((Math.round(direction)-Number(a.slice(1)))%180+180)%180;
    }
    return ((base+Number(a.slice(1)))%180+180)%180;
  }
  function hexAxis(a){return UI.t('truchet.hexDirection',{value:hexAngle(a)});}
  function hexAxes(family,axis){
    const dirs=Truchet.hexFamilies.pm, k=dirs.indexOf(axis);
    if(family==='p6m')return dirs.map(d=>[d,false]);
    if(family==='p3m1'||family==='p31m')return dirs.filter((_,i)=>i%2===Number(axis==='B')).map(d=>[d,false]);
    if(k<0)return [];
    const result=[[axis,family==='pg'||family==='pgg']];
    if(['pmm','pmg','pgg','cmm'].includes(family))result.push([dirs[(k+3)%6],family==='pmg'||family==='pgg']);
    return result;
  }
  // Angle (degrees, clockwise from horizontal, modulo 180) and tooltip of the FIRST axis of an orientation; the same geometry as the icon (drawAxes).
  const squareAngle={h:0,v:90,d1:45,d2:135};
  function axisList(family,axis){
    return currentShape==='square'?axesFor(family,axis).map(([d,glide])=>[squareAngle[d],glide]):hexAxes(family,axis).map(([dir,glide])=>[hexAngle(dir),glide]);
  }
  function axisAngle(family,axis){const first=axisList(family,axis)[0];return first?first[0]:null;}
  // The display name of a group id: the family, plus the angle of its first axis where the group has an orientation (the triangle's p1 has none: C1/C2 is a point group, see the Winkel field).
  function displayName(id){
    const [family,axis='']=String(id).split('_'), axes=families()[family];
    if(!axes||!axis||axes.length<2||currentShape==='triangle'&&family==='p1'||!axes.includes(axis))return family&&axes?family:String(id);
    const angle=axisAngle(family,axis);
    return angle===null?family:family+' '+angle+'°';
  }
  const axisKindKey={sides:'truchet.axes.sides',diagonals:'truchet.axes.diagonals',corners:'truchet.axes.corners',edges:'truchet.axes.edges',side:'truchet.axes.side',height:'truchet.axes.height'};   // whole keys, so the key scan of test-i18n finds them
  function axisTip(family,axis){
    let kind='';
    if(currentShape==='square')kind=axis==='s'?'sides':axis==='d'?'diagonals':'';
    else{
      const a=(family==='p3m1'||family==='p31m')?(axis==='A'?'a':'b'):axis[0];
      kind=currentShape==='hex'?(a==='a'?'corners':'edges'):(a==='a'?'side':'height');
    }
    const lines=axisList(family,axis).map(([angle,glide])=>UI.t(glide?'truchet.glideAxis':'truchet.mirrorAxis')+' '+UI.t('truchet.hexDirection',{value:angle}));
    return (kind?UI.t(axisKindKey[kind])+' · ':'')+lines.join(' · ');
  }
  function drawAxes(g,a){
    if(currentShape!=='square')return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="'+(currentShape==='triangle'?'M12 2L23 21H1z':'M7 3h10l5 9-5 9H7l-5-9z')+'"/>'+
      hexAxes(g,a).map(([dir,glide])=>'<path stroke-width="2" '+(glide?'stroke-dasharray="3 2" ':'')+'d="M2 12h20" transform="rotate('+hexAngle(dir)+' 12 12)"/>').join('')+'</svg>';
    const paths={h:'M2 12h20',v:'M12 2v20',d1:'M2 2l20 20',d2:'M2 22L22 2'};
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="2" width="20" height="20"/>'+
      axesFor(g,a).filter(([d])=>paths[d]).map(([d,glide])=>'<path stroke-width="2" '+(glide?'stroke-dasharray="3 2" ':'')+'d="'+paths[d]+'"/>').join('')+'</svg>';
  }
  function updateOptions(select,values,current,idFor,availableId=idFor,labelFor=v=>v){
    if(select.length!==values.length||select.options[0]?.value!==values[0])select.replaceChildren(...values.map(v=>new Option(labelFor(v),v)));
    for(const o of select.options){
      const id=idFor(o.value);
      o.textContent=labelFor(o.value);
      o.disabled=isImpossible(reason(availableId(o.value)));o.title=description(id);
    }
    select.value=current;select.title=select.selectedOptions[0]?.title||'';
  }
  element('choices').addEventListener('change',e=>selectFamily(e.target.value));
  element('axis').addEventListener('change',e=>selectAxis(e.target.value));
  // Group and orientation: UI.stepper around a hidden carrier (the step only writes a counter; the target comes from nextOf and is applied on the carrier's change event).
  let target=null,counter=0;
  function makeStepper(root,carrier,display,axis){
    carrier.addEventListener('change',()=>{const t=target;target=null;if(t)apply(t);});
    return UI.stepper(root,{input:carrier,noTyping:true,keyEl:display,compute:dir=>{
      target=nextOf(dir,axis);
      return target?{to:++counter}:{to:null,reason:UI.t(axis?'truchet.axes.none':'truchet.choices')};
    }});
  }
  const groupStepper=makeStepper(element('family'),element('group-value'),group,false);
  const axisStepper=makeStepper(element('orientation'),element('axis-value'),element('axis-display'),true);
  element('size').addEventListener('change', () => {
    const field=element('size'), value=field.valueAsNumber;
    const key=currentShape==='triangle'?'triangleSize':currentShape==='hex'?'hexSize':'quarterSize';
    if(Number.isSafeInteger(value)&&value>=(currentShape==='square'?2:1))change({[key]:value},true);
    field.value=cur()[key];
  });
  // Masche: UI.stepper around the hidden number carrier #truchet-size (its change handler above is unchanged); the display span shows the value.
  const sizeStepper=UI.stepper(element('size-stepper'),{input:element('size'),noTyping:true,keyEl:element('size-display'),compute:dir=>{
    const field=element('size'), min=Number(field.min)||1;
    let cur=field.valueAsNumber; if(!Number.isFinite(cur))cur=min;
    return cur+dir<min?{to:null,reason:UI.t('common.atMin')}:{to:cur+dir};
  }});
  element('match').addEventListener('click',()=>{ if(Truchet.state)change({free:!cur().free}); });
  toggle.innerHTML = icon;
  function applySeed(immediate) {
    if (!Truchet.state) return;
    const value = seed.valueAsNumber;
    if (Number.isSafeInteger(value) && value !== cur().seed) change({seed:value}, immediate !== true);
    seed.value = cur().seed;
  }
  seed.addEventListener('change', () => applySeed());
  seed.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    applySeed(true);
  });
  // Seed: the typable number field inside a stepper (+-1, hold repeats). applySeed is registered FIRST, so it sees the raw typed text; the stepper's own change listener runs after it.
  UI.stepper(element('seed-stepper'),{input:seed,step:1,min:-Number.MAX_SAFE_INTEGER,max:Number.MAX_SAFE_INTEGER,noTyping:false,readonly:false});
  toggle.addEventListener('click', () => { discard(); change({enabled:false}); opener?.focus(); });
  bar.addEventListener('keydown', e => {
    if (e.key === 'Escape') opener?.focus();
  });

  // Für die Budgetanzeige zählen nur Zellen mit positiver Schnittfläche im Canvas.
  // Die Trennachsen des Rechtecks und des konvexen Zellpolygons genügen dafür.
  function visibleCells(layer) {
    const p = layer.outerCorners, shape = layer.shape, ctr = layer.centroid;
    const sub = (a,b) => ({x:a.x-b.x, y:a.y-b.y});
    const u = shape === 'triangle' ? sub(p[2],p[1]) : sub(p[shape === 'hex' ? 2 : 1],p[0]);
    const v = sub(p[shape === 'hex' ? 4 : shape === 'square' ? 3 : 2],p[0]);
    const rect = [{x:0,y:0},{x:canvasW,y:0},{x:canvasW,y:canvasH},{x:0,y:canvasH}];
    const bounds = latticeIJBounds(u,v,ctr,rect,2);
    const axes = [{x:1,y:0},{x:0,y:1}];
    p.forEach((a,i) => { const d = sub(p[(i+1)%p.length],a); axes.push({x:-d.y,y:d.x}); });
    function projections(poly,axis) {
      const values = poly.map(q => q.x*axis.x + q.y*axis.y);
      return [Math.min(...values),Math.max(...values)];
    }
    const cells = [p];
    if (shape === 'triangle') cells.push(p.map(q => ({
      x:2*ctr.x + (2*v.x-u.x)/3 - q.x, y:2*ctr.y + (2*v.y-u.y)/3 - q.y
    })));
    let count = 0;
    for (const cell of cells) {
      const spans = axes.map(axis => [axis,projections(cell,axis),projections(rect,axis)]);
      for (let i=bounds.iMin;i<=bounds.iMax;i++) for (let j=bounds.jMin;j<=bounds.jMax;j++) {
        const x=i*u.x+j*v.x+(layer.offsetX||0), y=i*u.y+j*v.y+(layer.offsetY||0);
        if (spans.every(([axis,cellSpan,screen]) => {
          const shift=x*axis.x+y*axis.y;
          return cellSpan[1]+shift > screen[0]+1e-7 && cellSpan[0]+shift < screen[1]-1e-7;
        })) count++;
      }
    }
    return count;
  }
  // task 194: a computation that runs longer than SLOW_MS gets a hint (no percentage: the worker only reports phase names). The timer is cleared at a result, a cancel, an error and a new attempt.
  let slowTimer = 0, slowAttempt = null, slow = false;
  function slowTrack(state, running) {
    if (!running) { clearTimeout(slowTimer); slowTimer = 0; slowAttempt = null; slow = false; return; }
    if (slowAttempt !== state.attempt) { clearTimeout(slowTimer); slow = false; slowAttempt = state.attempt; slowTimer = 0; }
    if (!slow && !slowTimer) slowTimer = setTimeout(() => { slowTimer = 0; slow = true; sync(); }, SLOW_MS);
  }
  function sync() {
    const real = Truchet.state;
    const state = cur();
    const paused = !!state && spatialMorph.enabled;
    for (const morph of document.querySelectorAll('.lt-morph')) {
      let b = morph.nextElementSibling;
      if (!b || !b.classList.contains('lt-truchet')) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'icon-btn lt-truchet nav-more';
        b.setAttribute('aria-controls', 'truchet-bar');
        b.innerHTML = icon;
        b.addEventListener('click', () => { opener = b; change(Truchet.state ? {enabled:false, quarterOnSquare:true} : {enabled:true, quarterOnSquare:true, free:true}); });
        morph.after(b);
      }
      UI.name(b, paused ? UI.t('truchet.pausedButton') : UI.t('truchet.name'));
      b.classList.toggle('has-state', !!state);
      b.classList.toggle('is-paused', paused);
      b.setAttribute('aria-expanded', String(!!state));
    }
    bar.hidden = !state;
    if (!state) { slowTrack(null, false); return; }
    UI.name(element('prev'), UI.t('truchet.prev'));
    UI.name(element('next'), UI.t('truchet.next'));
    UI.name(element('cancel'), UI.t('truchet.cancel'));
    UI.name(element('size-next'), UI.t('truchet.size.more'));
    UI.name(element('size-prev'), UI.t('truchet.size.less'));
    UI.name(element('seed-next'), UI.t('truchet.seed.more'));
    UI.name(element('seed-prev'), UI.t('truchet.seed.less'));
    toggle.setAttribute('aria-pressed', String(!!state));
    toggle.classList.toggle('active', !!state);
    const hex=currentShape==='hex'&&state.hexSize;
    const triangle=currentShape==='triangle'&&state.triangleSize;
    const showQuarter = currentShape === 'square' || !!hex || !!triangle;
    element('size-stepper').hidden = !showQuarter;
    element('match').hidden = !showQuarter;
    element('size').min=hex||triangle?'1':'2';
    // The source of the motif ("Basis + Truchet · ...") is the tooltip of the Truchet switch, not a text in the row.
    let sourceText = '';
    if(triangle){sourceText=UI.t('truchet.triangleSource');element('size').value=state.triangleSize;}
    if(hex){sourceText=UI.t('truchet.hexSource');element('size').value=state.hexSize;}
    if (currentShape === 'square') {
      sourceText = state.quarterSize ? UI.t('truchet.source') : UI.t('truchet.legacySource');
      element('size').value = state.quarterSize ? String(state.quarterSize) : '';
    }
    const sizeText = element('size').value || '–', sizeName = UI.t('truchet.size');
    if (element('size-display').textContent !== sizeText) element('size-display').textContent = sizeText;
    element('size-display').setAttribute('aria-valuenow', element('size').value || '');
    UI.name(element('size-display'), sizeName);
    element('size-stepper').setAttribute('aria-label', sizeName);
    sizeStepper.refresh();
    const seedName = UI.t('truchet.seed');
    seed.setAttribute('aria-label', seedName);
    seed.title = seedName + ': ' + state.seed;
    element('seed-stepper').setAttribute('aria-label', seedName);
    const toggleName = UI.t('truchet.toggle'), toggleTitle = toggleName + (sourceText ? ' · ' + sourceText : '');
    if (toggle.getAttribute('aria-label') !== toggleName) toggle.setAttribute('aria-label', toggleName);
    if (toggle.getAttribute('title') !== toggleTitle) toggle.setAttribute('title', toggleTitle);
    if (document.activeElement !== seed) seed.value = state.seed;
    const quarter=triangle||hex||currentShape==='square' && state.quarterSize;
    const closed = !state.free, matchName = UI.t(closed ? 'truchet.match.on' : 'truchet.match.off'), match = element('match');
    const matchTitle = UI.t('truchet.match') + ': ' + matchName + ' – ' + UI.t(closed ? 'truchet.closedTip' : 'truchet.freeTip');
    if (match.getAttribute('aria-pressed') !== String(closed)) match.setAttribute('aria-pressed', String(closed));
    match.classList.toggle('active', closed);
    if (match.getAttribute('aria-label') !== matchName) match.setAttribute('aria-label', matchName);
    if (match.getAttribute('title') !== matchTitle) match.setAttribute('title', matchTitle);
    const detected=quarter && !pending && !state.phase && !paused && !state.error && state.layer?.quarterResult?.variant;
    const [family,axis]=state.group.split('_');
    const choices=element('choices'),orientation=element('orientation');
    const setText=(e,t)=>{if(e.textContent!==t)e.textContent=t;};
    const groupText=quarter?family:state.group;
    setText(group,groupText);group.setAttribute('aria-valuetext',groupText);
    const hasAxes=!!quarter&&families()[family]?.length>1;
    orientation.hidden=!quarter;
    UI.setDisabled(orientation,hasAxes?null:UI.t('truchet.axes.none'));
    if(quarter){
      UI.name(choices,UI.t('truchet.choices'));
      updateOptions(choices,Object.keys(families()),family,g=>g===family?state.group:best(g,lastAxis),g=>best(g,lastAxis));
      if(axis)lastAxis=axis;
      element('family').title=choices.title;
      UI.name(group,UI.t('truchet.choices'));
      const picker=element('axis');
      UI.name(picker,UI.t('truchet.orientation'));
      UI.name(element('axis-display'),UI.t('truchet.orientation'));
      // p1 im Dreieck: '' = bisheriges p1 (Halbdrehung erzwungen), 'u' = echtes p1 (frei).
      if(hasAxes){
        updateOptions(picker,families()[family],axis||'',d=>makeId(family,d),undefined,d=>currentShape==='triangle'&&family==='p1'?UI.t(d==='u'?'truchet.p1Free':'truchet.p1Half'):d);
        const angle=axisAngle(family,axis),axisText=currentShape==='triangle'&&family==='p1'?(axis==='u'?'C1':'C2'):angle===null?axis:angle+'°';
        setText(element('axis-display'),axisText);element('axis-display').setAttribute('aria-valuetext',axisText);
        orientation.title=currentShape==='triangle'&&family==='p1'?UI.t(axis==='u'?'truchet.p1Free':'truchet.p1Half'):axisTip(family,axis);
      }else{
        setText(element('axis-display'),'–');element('axis-display').setAttribute('aria-valuetext','–');
        orientation.title=UI.t('truchet.axes.none');
      }
      const iconHtml=drawAxes(family,axis);
      if(element('axis-icon').innerHTML!==iconHtml)element('axis-icon').innerHTML=iconHtml;
      for(const side of ['prev','next']){
        const button=element('axis-'+side);
        UI.name(button,UI.t(side==='prev'?'truchet.prevAxis':'truchet.nextAxis'));
      }
      element('prev').title=choices.title;element('next').title=choices.title;
    }
    if(paused||state.error)status.classList.remove('budget-warning');
    let message = '', quiet = false;
    const phaseText={prepare:'truchet.prepare',catalogue:'truchet.catalogue',search:'truchet.search',cancelled:'truchet.cancelled'};
    element('cancel').classList.toggle('is-idle',!state.phase||state.phase==='cancelled');
    slowTrack(real, !!real && !paused && !!real.phase && real.phase !== 'cancelled');
    if (!paused && phaseText[state.phase]) message=UI.t(phaseText[state.phase])+(slow&&state.phase!=='cancelled'?' · '+UI.t('truchet.slow'):'');
    else if (paused) message = UI.t('truchet.pause');
    else if ((triangle||hex) && state.error) message=UI.t(hexReason(state.error));
    else if (quarter && state.error==='composition') message=UI.t('truchet.composition');
    else if (quarter && state.error==='partition') message=UI.t('truchet.partition');
    else if (quarter && state.error==='even') message=UI.t('truchet.even');
    else if (quarter && state.error==='diagonal') message=UI.t('truchet.diagonal');
    else if (quarter && state.error==='fixed') message=UI.t('truchet.fixed');
    else if (quarter && state.error==='seam') message=UI.t('truchet.seam');
    else if (quarter && state.error==='limit') message=UI.t('truchet.limit');
    else if (quarter && state.error==='norotile') message=UI.t('truchet.norotile');
    else if (quarter && state.error==='nodes') message=UI.t('truchet.nodes');
    else if (quarter && state.error==='capacity') message=UI.t('truchet.capacity');
    else if (state.error === 'empty') message = UI.t('truchet.empty');
    else if (state.error === 'curve') message = UI.t('truchet.curve');
    else if (state.error) message = quarter ? UI.t('truchet.unverified') : UI.t('truchet.noFit');
    else if (state.layer) {
      const layer = state.layer;
      if (countedEdges !== layer.connections) {
        const faces = layer.quarterFaces?.faces.length ?? computeCellFaces(layer.connections,layer.nodes,null,null,faceSheetOverrideOfLayer(layer)).faces.length;
        const cells = visibleCells(layer);
        budget = faces + ' × ' + cells + ' = ' + (faces*cells);
        status.classList.toggle('budget-warning', faces*cells >= 8000);
        countedEdges = layer.connections;
      }
      message = (quarter ? UI.t('truchet.feasible')+' · ' : '') + UI.t('truchet.budget', {value:budget});
      // Mitte der Ausgangsmasche belegt, aber nicht Teil dieser Kachelung: nie stilles Verschwinden. Eingebunden oder unbelegt: kein Text.
      if (triangle && layer.quarterResult?.centre?.belegt && !layer.quarterResult.centre.used) message += ' · ' + UI.t('truchet.centreNotUsed');
      else quiet = !status.classList.contains('budget-warning');   // task 193: the idle text alone (phone: no strip on the canvas for it)
    }
    const display=detected==='continuous-line'?UI.t('truchet.continuousLine'):detected==='continuous-plane'?UI.t('truchet.continuousPlane'):detected;
    // The visible text names the group and the detected variant as a family plus its angle ("pmm 45° → pmm 45°"); the title keeps the full text with the internal ids.
    const lead = state.fallback ? UI.t('truchet.syncFallback') + ' · ' : '';
    const statusText = lead + (display ? displayName(state.group) + ' → ' + displayName(display) + ' · ' : '') + message;
    const statusTitle = lead + (display ? state.group + ' → ' + display + ' · ' : '') + message;
    if (status.textContent !== statusText) status.textContent = statusText;
    status.classList.toggle('is-quiet', quiet && !lead);
    if (status.title !== statusTitle) status.title = statusTitle;
    groupStepper.refresh();
    axisStepper.refresh();
  }
  document.addEventListener('truchet-status',sync);
  UI.onSync(sync);
})();
