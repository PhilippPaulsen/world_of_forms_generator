import Engine, {ColorSpace} from '../../core/farborgel-engine.mjs'; // Group D Phase B4: see core/farborgel-engine.mjs's own docblock
// Task 326: 'ostwaldK' is the default full-color calibration (ring K: exact Ostwald opposites, yellow 107 deg, red 27 deg).
// 'gamutAware' (the earlier default) stays for the comparison on ?calibration=1.
export const HUE_MAPPINGS = Object.freeze(['current','fixedHigh','gamutAware','ostwaldK']);
const BASE_MAPPINGS = Object.freeze(['current','fixedHigh','gamutAware']);
export const DEFAULT_HUE_MAPPING = 'ostwaldK';
export const GAMUT_EPSILON = 1e-9;
const GAMUT_FRACTION = .92;
const old = Engine.hueCircle();
const printed = ['00','04','08','13','17','21','25','29','33','38','42','46','50','54','58','63','67','71','75','79','83','88','92','96'];
const names = ['yellow','orange','red','violet','blue','iceBlue','seaGreen','leafGreen'];
/** Verified 1921 p.32 (PDF 50). Names denote groups of three, not singled-out primaries. */
export function hueIdentity(index) {
  if(!Number.isInteger(index)||index<1||index>24)throw new RangeError('Hue index must be 1..24');
  return {index,printed:printed[index-1],nameKey:names[Math.floor((index-1)/3)],ordinal:(index-1)%3+1,
    sourceStatus:'primary-1921-p32',sourcePage:32};
}
export function fromLch(L,C,h) {
  if(![L,C,h].every(Number.isFinite)||L<0||L>1||C<0)throw new RangeError('Invalid Oklch');
  return [L,C*Math.cos(h*Math.PI/180),C*Math.sin(h*Math.PI/180)];
}
export function inGamut(lab) {
  if(!Array.isArray(lab)||lab.length!==3||!lab.every(Number.isFinite))throw new TypeError('Expected finite Oklab triplet');
  return ColorSpace.oklabToLinear(lab).every(x=>x>=-GAMUT_EPSILON&&x<=1+GAMUT_EPSILON);
}
/** Radial gamut boundary at fixed L/h; 32 deterministic bisections, no channel clipping. */
export function maxChroma(L,h) {
  fromLch(L,0,h);
  let low=0,high=1;
  for(let i=0;i<32;i++){const middle=(low+high)/2;if(inGamut(fromLch(L,middle,h)))low=middle;else high=middle;}
  return low;
}
/** Preserve L/h, reduce only chroma when necessary; final encoder clamps numerical residue only. */
export function mapToGamut(lab) {
  if(!Array.isArray(lab)||lab.length!==3||!lab.every(Number.isFinite)||lab[0]<0||lab[0]>1)throw new RangeError('Invalid display Oklab');
  const rawInGamut=inGamut(lab);
  if(rawInGamut)return {lab:lab.slice(),gamutMapped:false,rawInGamut};
  const [L,a,b]=lab,h=Math.atan2(b,a)*180/Math.PI,C=maxChroma(L,h)*(1-1e-7);
  return {lab:fromLch(L,C,h),gamutMapped:true,rawInGamut};
}
const angles=old.map((_,i)=>(115-i*15+360)%360);
// Maximize chroma on a bounded L grid, then smooth neighboring cusp lightness.
// The L range, grid and smoothing are contemporary screen policy, not historical measures.
const cusps=angles.map(h=>{
  let best={L:.45,C:0};
  for(let i=0;i<=100;i++){const L=.45+i*.005,C=maxChroma(L,h);if(C>best.C)best={L,C};}
  return best.L;
});
const cache=Object.fromEntries(BASE_MAPPINGS.map(mapping=>[mapping,angles.map((h,i)=>{
  const L=mapping==='gamutAware'?(cusps[(i+23)%24]+2*cusps[i]+cusps[(i+1)%24])/4:.72;
  const C=mapping==='current'?.10:mapping==='fixedHigh'?.20:GAMUT_FRACTION*maxChroma(L,h);
  const lab=mapping==='current'?old[i].lab.slice():fromLch(L,C,h);
  return {...hueIdentity(i+1),mapping,lab,oklch:[L,C,h],rgb:ColorSpace.oklabToRgb(lab),
    inGamut:inGamut(lab),linearRgb:ColorSpace.oklabToLinear(lab),calibrated:false,source:'reference'};
})]));
// ---- Task 326: ring K. Ostwald's opposite rule (no. i and i+12 mix to gray as discs, i.e. in linear light) fixes the
// second half of the circle from the first; only the yellow and the red anchor are free. Full colors sit at the sRGB
// cusp of their hue (largest chroma, L from the cusp), at 92 % of it - the same policy as gamutAware, without its
// L smoothing, because a smoothed L would move the exact opposites. Contemporary screen policy, no historical measure.
export const K_YELLOW_DEG=107, K_RED_DEG=27, K_CHROMA_FRACTION=.92;
const norm360=h=>((h%360)+360)%360;
function linearToOklab([r,g,b]) {
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return [.2104542553*l+.7936177850*m-.0040720468*s,1.9779984951*l-2.4285922050*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];
}
const PHI=(Math.sqrt(5)-1)/2;
/** Golden-section minimum of f on [a,b]; returns the argument. */
function golden(f,a,b,n) {
  let c=b-PHI*(b-a),d=a+PHI*(b-a),fc=f(c),fd=f(d);
  for(let i=0;i<n;i++){if(fc<fd){b=d;d=c;fd=fc;c=b-PHI*(b-a);fc=f(c);}else{a=c;c=d;fc=fd;d=a+PHI*(b-a);fd=f(d);}}
  return (a+b)/2;
}
const cuspMemo=new Map();
/** Lightness of the largest sRGB chroma at hue h (degrees), by golden section over L; C is the radial limit there. */
export function cuspAt(h) {
  h=norm360(h);const key=h.toFixed(9);let hit=cuspMemo.get(key);
  if(!hit){const L=golden(l=>-maxChroma(l,h),.3,.98,42);hit={L,C:maxChroma(L,h)};cuspMemo.set(key,hit);}
  return hit;
}
/** Full color of ring K at hue h: cusp lightness, 92 % of the cusp chroma. */
export function fullColorK(h) {
  h=norm360(h);const {L,C}=cuspAt(h);return {L,C:K_CHROMA_FRACTION*C,h,lab:fromLch(L,K_CHROMA_FRACTION*C,h)};
}
/** Smallest Oklab chroma on the straight line between two colors in linear light (a disc mixture). */
export function minDiscChroma(labA,labB) {
  const a=ColorSpace.oklabToLinear(labA),b=ColorSpace.oklabToLinear(labB);
  const at=t=>{const [,x,y]=linearToOklab(a.map((v,i)=>(1-t)*v+t*b[i]));return Math.hypot(x,y);};
  let bestT=0,best=Infinity;for(let k=0;k<=100;k++){const c=at(k/100);if(c<best){best=c;bestT=k/100;}}
  const t=golden(at,Math.max(0,bestT-.01),Math.min(1,bestT+.01),40);return {chroma:at(t),t};
}
const opposite=new Map();
/** The hue (degrees) whose ring-K full color is the exact disc opposite of ring K's color at hue h. */
export function oppositeHueK(h) {
  h=norm360(h);const key=h.toFixed(9);let hit=opposite.get(key);
  if(hit===undefined){
    const A=fullColorK(h).lab,f=x=>minDiscChroma(A,fullColorK(x).lab).chroma;
    let best=Infinity,at=h+180;for(let d=150;d<=210;d+=2){const c=f(h+d);if(c<best){best=c;at=h+d;}}
    hit=norm360(golden(f,at-2,at+2,42));opposite.set(key,hit);
  }
  return hit;
}
// Hues 1..12 in degrees (unwrapped, decreasing): 1 = yellow and 7 = red are the two free anchors; 2..6 and 8..12 come from a descent
// that minimises the spread of the 24 neighbour distances in Oklab (326-messung/opt.mjs <worktree> 107; stored, not recomputed).
const K_WARM=Object.freeze([107,101.82,93.3,79.91,61.73,43.08,27,-1.56,-21.91,-38.82,-52.73,-71.17]);
/** The 24 hue angles of ring K in degrees: 1..12 from K_WARM, 13 = exact opposite of 1, 14..24 = exact opposites of 2..12. */
export function ostwaldKAngles() {
  const H=K_WARM.slice();H[12]=oppositeHueK(K_YELLOW_DEG);
  for(let i=1;i<=11;i++)H[i+12]=oppositeHueK(H[i]);
  return H.map(norm360);
}
function buildRingK(mapping) {
  const hues=ostwaldKAngles();
  return hues.map((h,i)=>{const {L,C,lab}=fullColorK(h);
    return {...hueIdentity(i+1),mapping,lab,oklch:[L,C,h],rgb:ColorSpace.oklabToRgb(lab),inGamut:inGamut(lab),linearRgb:ColorSpace.oklabToLinear(lab),calibrated:false,source:'reference'};});
}
/** Fresh records; historical index identity is independent of replaceable display anchors. */
export function fullColorAnchors(mapping=DEFAULT_HUE_MAPPING) {
  if(!HUE_MAPPINGS.includes(mapping))throw new RangeError('Unknown hue calibration');
  const list=cache[mapping]||(cache[mapping]=buildRingK(mapping));
  return list.map(x=>({...x,lab:x.lab.slice(),oklch:x.oklch.slice(),rgb:x.rgb.slice(),linearRgb:x.linearRgb.slice()}));
}
