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
  function step(direction) {
    const current = Truchet.state;
    if (!current) return;
    const square = currentShape === 'square';
    const choices = square ? Truchet.squareGroups : Truchet.lists[currentShape];
    const groups = square ? choices.filter(g => g === current.group || !isImpossible(current.availability?.[g])) : choices;
    const group = groups[(groups.indexOf(current.group) + groups.length + direction) % groups.length];
    change(square ? {group, quarterSize:current.quarterSize || 2} : {group});
  }
  const isImpossible=reason=>reason==='fixed'||reason==='seam';
  const reasons={
    ok:'truchet.feasible', fixed:'truchet.fixed', seam:'truchet.seam', capacity:'truchet.capacity',
    nodes:'truchet.nodes', limit:'truchet.limit', composition:'truchet.composition', empty:'truchet.empty', curve:'truchet.curve'
  };
  element('choices').addEventListener('change',()=>change({group:element('choices').value}));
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
    const detected=quarter && !paused && !state.error && state.layer?.quarterResult?.detected;
    group.textContent = detected ? state.group+' → '+detected : state.group;
    const choices=element('choices');
    choices.hidden=!quarter;
    group.hidden=!!quarter;
    if(quarter){
      UI.name(choices,UI.t('truchet.choices'));
      if(!choices.options.length)for(const id of Truchet.squareGroups)choices.add(new Option(id,id));
      for(const option of choices.options){
        const reason=state.availability?.[option.value]||state.error;
        const text=option.value===state.group && detected ? state.group+' → '+detected : option.value;
        if(option.text!==text)option.text=text;
        option.disabled=!paused && isImpossible(reason);
        option.title=UI.t(reasons[reason]||'truchet.unverified');
      }
      choices.value=state.group;
      choices.title=choices.selectedOptions[0]?.title||'';
    }
    if(paused||state.error)status.classList.remove('budget-warning');
    let message = '';
    if (paused) message = UI.t('truchet.pause');
    else if (quarter && state.error==='composition') message=UI.t('truchet.composition');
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
    status.textContent = message;
  }
  UI.onSync(sync);
})();
