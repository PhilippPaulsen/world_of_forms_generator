// Die Leiste bedient dieselbe Ergebnisebene in allen drei Ebenenansichten.
(function () {
  'use strict';
  const bar = document.getElementById('truchet-bar');
  const element = name => document.getElementById('truchet-' + name);
  const toggle = element('toggle'), seed = element('seed'), group = element('group');
  const status = element('status'), settings = bar.querySelector('.truchet-settings');
  const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12a9 9 0 0 0 9-9m0 18a9 9 0 0 1 9-9"/></svg>';
  let opener, countedEdges, budget = '';

  function change(patch) {
    Truchet.configure(patch);
    redraw();
  }
  let lastAxis='';
  const families=Truchet.squareOrientations;
  const isImpossible=reason=>['even','fixed','diagonal','seam','composition'].includes(reason);
  const reasons={
    ok:'truchet.feasible', fixed:'truchet.fixed', seam:'truchet.seam', capacity:'truchet.capacity',
    partition:'truchet.partition', diagonal:'truchet.diagonal', even:'truchet.even', nodes:'truchet.nodes', limit:'truchet.limit', composition:'truchet.composition',
    empty:'truchet.empty', curve:'truchet.curve'
  };
  const makeId=(family,axis)=>axis?family+'_'+axis:family;
  const reason=id=>Truchet.state.availability?.[id]||Truchet.state.error;
  function best(family,preferred){
    const axes=families[family],start=Math.max(0,axes.indexOf(preferred));
    const ordered=axes.slice(start).concat(axes.slice(0,start)).map(axis=>makeId(family,axis));
    return ordered.find(id=>reason(id)==='ok')||ordered.find(id=>!isImpossible(reason(id)))||ordered[0];
  }
  function selectFamily(family){
    const id=best(family,lastAxis);
    if(id.includes('_'))lastAxis=id.split('_')[1];
    change({group:id,quarterSize:Truchet.state.quarterSize||2});
  }
  function selectAxis(axis){
    lastAxis=axis;
    change({group:makeId(Truchet.state.group.split('_')[0],axis)});
  }
  function step(direction,axis=false){
    const current=Truchet.state;
    if(!current)return;
    const square=currentShape==='square', [family,orientation]=current.group.split('_');
    const choices=axis?families[family]:square?Object.keys(families):Truchet.lists[currentShape];
    const value=axis?orientation:family;
    const allowed=choices.filter(v=>!square||v===value||!isImpossible(reason(axis?makeId(family,v):best(v,lastAxis))));
    const next=allowed[(allowed.indexOf(value)+direction+allowed.length)%allowed.length];
    if(axis)selectAxis(next);else if(square)selectFamily(next);else change({group:next});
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
    const [g,a]=id.split('_'),point=({p1:'C1',p2:'C2',p4:'C4',p4m:'D4',p4g:'D4',pm:'D1',pg:'D1',cm:'D1'})[g]||'D2';
    const dirs=g==='p4m'?['h','v','d1','d2'].map(d=>[d,false]):axesFor(g,a);
    const parts=[id,point,...dirs.map(([d,glide])=>UI.t(glide?'truchet.glideAxis':'truchet.mirrorAxis')+' '+UI.t(axisText[d]))];
    if(dirs.some(([,glide])=>glide))parts.push(UI.t('truchet.evenSize'));
    parts.push(UI.t(reasons[reason(id)]||'truchet.unverified'));
    return parts.join(' · ');
  }
  function drawAxes(g,a){
    const paths={h:'M2 12h20',v:'M12 2v20',d1:'M2 2l20 20',d2:'M2 22L22 2'};
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="2" width="20" height="20"/>'+
      axesFor(g,a).map(([d,glide])=>'<path stroke-width="2" '+(glide?'stroke-dasharray="3 2" ':'')+'d="'+paths[d]+'"/>').join('')+'</svg>';
  }
  function updateOptions(select,values,current,idFor,availableId=idFor){
    if(select.length!==values.length||select.options[0]?.value!==values[0])select.replaceChildren(...values.map(v=>new Option(v,v)));
    for(const o of select.options){
      const id=idFor(o.value);
      o.disabled=isImpossible(reason(availableId(o.value)));o.title=description(id);
    }
    select.value=current;select.title=select.selectedOptions[0]?.title||'';
  }
  element('choices').addEventListener('change',e=>selectFamily(e.target.value));
  element('axis').addEventListener('change',e=>selectAxis(e.target.value));
  for(const [side,sign] of [['prev',-1],['next',1]]){
    const button=element('axis-'+side);
    button.innerHTML=pairingStepIcon(sign<0?'left':'right');
    button.addEventListener('click',()=>step(sign,true));
  }
  element('prev').innerHTML = pairingStepIcon('left');
  element('next').innerHTML = pairingStepIcon('right');
  element('prev').addEventListener('click', () => step(-1));
  element('next').addEventListener('click', () => step(1));
  element('dice').addEventListener('click', () => {
    let value;
    do { value = crypto.getRandomValues(new Uint32Array(1))[0]; } while (value === Truchet.state.seed);
    change({seed:value});
  });
  element('size').addEventListener('change', () => {
    const field=element('size'), value=field.valueAsNumber;
    if(Number.isSafeInteger(value)&&value>=2)change({quarterSize:value});
    field.value=Truchet.state.quarterSize||2;
  });
  element('match').addEventListener('change',()=>change({free:element('match').value==='free'}));
  function applySeed() {
    if (!Truchet.state) return;
    const value = seed.valueAsNumber;
    if (Number.isSafeInteger(value) && value !== Truchet.state.seed) change({seed:value});
    seed.value = Truchet.state.seed;
  }
  seed.addEventListener('change', applySeed);
  seed.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    applySeed();
  });
  toggle.addEventListener('click', () => { change({enabled:false}); opener?.focus(); });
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
        const x=i*u.x+j*v.x, y=i*u.y+j*v.y;
        if (spans.every(([axis,cellSpan,screen]) => {
          const shift=x*axis.x+y*axis.y;
          return cellSpan[1]+shift > screen[0]+1e-7 && cellSpan[0]+shift < screen[1]-1e-7;
        })) count++;
      }
    }
    return count;
  }
  function sync() {
    const state = Truchet.state;
    const paused = !!state && spatialMorph.enabled;
    for (const morph of document.querySelectorAll('.lt-morph')) {
      let b = morph.nextElementSibling;
      if (!b || !b.classList.contains('lt-truchet')) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'icon-btn lt-truchet nav-more';
        b.setAttribute('aria-controls', 'truchet-bar');
        b.innerHTML = icon;
        b.addEventListener('click', () => { opener = b; change({enabled:!Truchet.state, quarterOnSquare:true}); });
        morph.after(b);
      }
      UI.name(b, paused ? UI.t('truchet.pausedButton') : UI.t('truchet.name'));
      b.classList.toggle('has-state', !!state);
      b.classList.toggle('is-paused', paused);
      b.setAttribute('aria-expanded', String(!!state));
    }
    bar.hidden = !state;
    if (!state) return;
    UI.name(element('toggle'), UI.t('truchet.toggle'));
    UI.name(element('prev'), UI.t('truchet.prev'));
    UI.name(element('next'), UI.t('truchet.next'));
    UI.name(element('dice'), UI.t('truchet.dice'));
    toggle.setAttribute('aria-pressed', String(!!state));
    toggle.classList.toggle('active', !!state);
    settings.hidden = false;
    element('quarter').hidden = currentShape !== 'square';
    if (currentShape === 'square') {
      const label = element('quarter').querySelector('[data-i18n]');
      label.textContent = state.quarterSize ? UI.t('truchet.source') : UI.t('truchet.legacySource');
      element('size').value = state.quarterSize ? String(state.quarterSize) : '';
    }
    if (document.activeElement !== seed) seed.value = state.seed;
    const quarter=currentShape==='square' && state.quarterSize;
    element('match').value=state.free?'free':'closed';
    const detected=quarter && !paused && !state.error && state.layer?.quarterResult?.variant;
    const [family,axis]=state.group.split('_');
    const choices=element('choices'),orientation=element('orientation');
    choices.hidden=!quarter;
    group.hidden=!!quarter;
    group.textContent=state.group;
    orientation.hidden=!quarter||families[family]?.length<=1;
    if(quarter){
      UI.name(choices,UI.t('truchet.choices'));
      updateOptions(choices,Object.keys(families),family,g=>g===family?state.group:best(g,lastAxis),g=>best(g,lastAxis));
      if(axis)lastAxis=axis;
      if(!orientation.hidden){
        const picker=element('axis');
        UI.name(picker,UI.t('truchet.orientation'));
        updateOptions(picker,families[family],axis,d=>makeId(family,d));
        element('axis-icon').innerHTML=drawAxes(family,axis);
        for(const side of ['prev','next']){
          const button=element('axis-'+side);
          UI.name(button,UI.t(side==='prev'?'truchet.prevAxis':'truchet.nextAxis'));
          button.title=picker.title;
        }
      }
      element('prev').title=choices.title;element('next').title=choices.title;
    }
    if(paused||state.error)status.classList.remove('budget-warning');
    let message = '';
    if (paused) message = UI.t('truchet.pause');
    else if (quarter && state.error==='composition') message=UI.t('truchet.composition');
    else if (quarter && state.error==='partition') message=UI.t('truchet.partition');
    else if (quarter && state.error==='even') message=UI.t('truchet.even');
    else if (quarter && state.error==='diagonal') message=UI.t('truchet.diagonal');
    else if (quarter && state.error==='fixed') message=UI.t('truchet.fixed');
    else if (quarter && state.error==='seam') message=UI.t('truchet.seam');
    else if (quarter && state.error==='limit') message=UI.t('truchet.limit');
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
    }
    group.title=quarter?message:'';
    status.textContent = (detected ? state.group+' → '+detected+' · ' : '')+message;
  }
  UI.onSync(sync);
})();
