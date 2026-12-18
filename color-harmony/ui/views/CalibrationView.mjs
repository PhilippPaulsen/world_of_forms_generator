import {el,svg} from '../components/dom.mjs';
import {t} from '../i18n.mjs';
import {fieldAt,atlas,letters} from '../state.mjs';
import {fullColorAnchors,HUE_MAPPINGS} from '../FullColorCalibration.mjs';
import {MAPPINGS,grayDiagnostic,historicalToDisplay} from '../DisplayCalibration.mjs';

const K_COMPARE=['ostwaldKbalanced','ostwaldKbalanced105','gamutAware'];
const point=(angle,r)=>[160+Math.sin(angle)*r,160-Math.cos(angle)*r];
/** Task 326 S1: circle and triangles in the three full-color calibrations, as the studio draws them (drafts only). */
function ringChart(mapping,locale) {
  const anchors=fullColorAnchors(mapping);
  const ring=svg('svg',{viewBox:'0 0 320 320',class:'k-ring','aria-label':t(mapping,locale)});
  anchors.forEach((a,i)=>{
    const angle=i*Math.PI/12,s=angle-Math.PI/24+.012,e=angle+Math.PI/24-.012,[p1,p2,p3,p4]=[point(s,148),point(e,148),point(e,112),point(s,112)];
    ring.append(svg('path',{d:`M${p1}A148 148 0 0 1 ${p2}L${p3}A112 112 0 0 0 ${p4}Z`,fill:`rgb(${a.rgb.join(' ')})`}));
    const [x,y]=point(angle,96);ring.append(svg('text',{x,y:y+4,'text-anchor':'middle',class:'k-num'},String(i+1)));
  });
  return ring;
}
function ringComparison(locale) {
  const section=el('section',{class:'k-compare'},el('h2',{},t('kCompare',locale)),el('p',{},t('kCompareNote',locale)));
  const columns=el('div',{class:'k-compare-columns'});
  for(const mapping of K_COMPARE) {
    const ring=ringChart(mapping,locale);
    const triangles=el('div',{class:'k-triangles'});
    for(const hue of [1,7,13,19]) {
      const chart=svg('svg',{viewBox:'85 10 550 525',class:'k-triangle','aria-label':`${t(mapping,locale)} · ${hue}`});
      for(const field of atlas[hue-1]) {
        const pair=field.label.replace(/^\d+/,''),white=letters.indexOf(pair[0]),black=letters.indexOf(pair[1]);
        const row=6-(white-black-1),cx=360+(black-row/2)*79,cy=65+row*70,rgb=historicalToDisplay(field,'endpoint',mapping).rgb;
        chart.append(svg('circle',{cx,cy,r:30,fill:`rgb(${rgb.join(' ')})`}));
      }
      chart.append(svg('text',{x:110,y:40,class:'k-num'},String(hue)));
      triangles.append(chart);
    }
    columns.append(el('div',{},el('h3',{},t(mapping,locale)),ring,triangles));
  }
  section.append(columns,el('div',{class:'k-compare-columns'},el('div',{},el('h3',{},t('ostwaldKbalanced110',locale)),ringChart('ostwaldKbalanced110',locale))));return section;
}

/** Development-only side-by-side display diagnostic, with original field identities. */
export function CalibrationView(state) {
  const locale=state.locale;
  const root=el('main',{class:'calibration'},el('header',{},el('h1',{},t('calibration',locale)),el('a',{href:'./'},t('back',locale))),
    el('p',{},t('calibrationNote',locale)));
  root.append(el('h2',{},t('grayMappings',locale)));
  const comparisons=el('div',{class:'calibration-columns'});
  for(const mapping of MAPPINGS) {
    const rows=grayDiagnostic(mapping);
    const section=el('section',{},el('h2',{},t(mapping,locale)));
    section.append(el('div',{class:'calibration-grays'},rows.map(row=>el('div',{},
      el('div',{class:'calibration-tile',style:`background:rgb(${row.rgb.join(' ')})`}),el('span',{},row.letter)))));
    const table=el('table',{},el('thead',{},el('tr',{},['gray','historicalValue','displayL','deltaL','deltaE'].map(key=>el('th',{scope:'col'},t(key,locale))))));
    table.append(el('tbody',{},rows.map(row=>el('tr',{},[row.letter,row.historicalValue.toFixed(4),row.lab[0].toFixed(4),row.deltaL?.toFixed(4)??'—',row.deltaE?.toFixed(4)??'—'].map(value=>el('td',{},value))))));
    section.append(table,el('h3',{},t('chromaticComparison',locale)));
    for(const hue of [1,5,9,13,17,21])section.append(el('div',{class:'calibration-chromatic'},['ca','ic','nl','pn'].map(register=>{
      const field=fieldAt(hue,register),display=historicalToDisplay(field,mapping,'gamutAware');
      return el('div',{},el('div',{class:'calibration-tile',style:`background:rgb(${display.rgb.join(' ')})`}),
        el('span',{},field.label),el('span',{class:'status'},`${t('displayL',locale)} ${display.lab[0].toFixed(4)} · ${t(display.gamutMapped?'mapped':'inGamut',locale)}`));
    })));
    comparisons.append(section);
  }
  root.append(comparisons);
  const anchors=el('section',{class:'anchor-comparison'},el('h2',{},t('anchors',locale)));
  const table=el('table',{},el('thead',{},el('tr',{},el('th',{},t('hueName',locale)),HUE_MAPPINGS.map(m=>el('th',{},t(m==='current'?'anchorCurrent':m,locale))))));
  const candidates=HUE_MAPPINGS.map(m=>fullColorAnchors(m));
  table.append(el('tbody',{},candidates[0].map((identity,i)=>el('tr',{},
    el('th',{scope:'row'},`${identity.index} · ${t(identity.nameKey,locale)} ${identity.ordinal} / ${identity.printed}`),
    candidates.map(list=>{const anchor=list[i];return el('td',{},
      el('span',{class:'anchor-preview',style:`background:rgb(${anchor.rgb.join(' ')})`}),
      el('span',{},t(anchor.inGamut?'inGamut':'clipped',locale)),
      el('span',{class:'anchor-data'},`${t('lab',locale)} ${anchor.lab.map(x=>x.toFixed(4)).join(' / ')}`),
      el('span',{class:'anchor-data'},`${t('lch',locale)} ${anchor.oklch.map(x=>x.toFixed(4)).join(' / ')}`),
      el('span',{class:'anchor-data'},`${t('rgb',locale)} ${anchor.rgb.join(' / ')}`));})))));
  anchors.append(table);root.append(ringComparison(locale),anchors);return root;
}
