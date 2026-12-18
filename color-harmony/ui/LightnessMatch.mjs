import Engine from '../../core/farborgel-engine.mjs'; // Group D Phase B4: see core/farborgel-engine.mjs's own docblock
import {fromLch,mapToGamut} from './FullColorCalibration.mjs';

// Task 327: "helligkeitsgleich" (equal lightness). A pure post-processing step on a finished HarmonySelection (version 1):
// every member except the reference (the anchor) takes the Oklab lightness L of the reference's DISPLAYED color, keeps its hue h,
// and keeps its chroma C unless that does not fit the sRGB gamut at the new L - then only C is cut (mapToGamut, radial, no channel
// clipping). It changes display bytes only: w/s/v, labels, identity, classification and provenance stay as they are. Contemporary
// screen policy, not a historical measure, and NOT Ostwald's "Wertgleiche" (equal white and black content, harmony type V).
export const LIGHTNESS_MATCH_TYPES=Object.freeze(['2','3','4','V']); // the harmony types it makes sense for (B, W and S ARE lightness series)
export const PALE_KEPT_FRACTION=.30; // a member that keeps less than this share of its chroma ...
export const PALE_MIN_CHROMA=.04;    // ... and had at least this much before, counts as "too pale" (near grays do not)
const GRAY_EPSILON=1e-9;
const copy=value=>JSON.parse(JSON.stringify(value));
const lch=([L,a,b])=>[L,Math.hypot(a,b),Math.atan2(b,a)*180/Math.PI];

/** True when the harmony type may be matched (2, 3, 4, V). */
export const lightnessMatchApplies=type=>LIGHTNESS_MATCH_TYPES.includes(String(type));

/** Match the lightness of every member to the reference member. Pure: the input is not changed.
 * @param {object} selection HarmonySelection version 1 (members[].displayOklab, srgb, displayColor required).
 * @param {number} [refIndex] reference member, default selection.activeMemberIndex (the anchor).
 * @returns {{selection:object, report:{reference:number, L:number, chromaBefore:number[], chromaAfter:number[], kept:number[], pale:number[]}}}
 */
export function matchLightness(selection,refIndex=selection?.activeMemberIndex) {
  if(selection?.version!==1||!Array.isArray(selection.members)||!selection.members.length)throw new TypeError('Expected HarmonySelection version 1');
  if(!Number.isInteger(refIndex)||refIndex<0||refIndex>=selection.members.length)throw new RangeError('Invalid reference member');
  const members=selection.members,La=members[refIndex].displayOklab[0];
  const out=copy(selection),chromaBefore=[],chromaAfter=[],kept=[],pale=[];
  members.forEach((member,i)=>{
    const [,C,h]=lch(member.displayOklab);
    chromaBefore.push(C);
    if(i===refIndex){chromaAfter.push(C);kept.push(1);return;}
    let lab,gamutMapped;
    if(C<GRAY_EPSILON){lab=[La,0,0];gamutMapped=false;}
    else{const mapped=mapToGamut(fromLch(La,C,h));lab=mapped.lab;gamutMapped=mapped.gamutMapped;}
    const rgb=Engine.mix(lab,0,0).rgb,C2=Math.hypot(lab[1],lab[2]);
    const target=out.members[i];
    target.displayOklab=lab.slice();target.srgb=rgb.slice();
    target.displayColor={space:'srgb',channels:rgb.slice()};target.gamutMapped=gamutMapped;
    out.displayColors[i]=rgb.slice();
    const share=C<GRAY_EPSILON?1:C2/C;
    chromaAfter.push(C2);kept.push(share);
    if(C>=PALE_MIN_CHROMA&&share<PALE_KEPT_FRACTION)pale.push(i);
  });
  return {selection:out,report:{reference:refIndex,L:La,chromaBefore,chromaAfter,kept,pale}};
}

// Browser bridge for the generator (ui-farbe.js is a classic script): the same pattern as core/farborgel-selection.mjs. Guarded so Node
// (tools/color/test-lightness-match.js) never touches `window`. The event fires once; ui-farbe.js unlocks its switch on it.
if(typeof window!=='undefined'){
  window.farborgelMatchLightness=matchLightness;
  window.farborgelLightnessApplies=lightnessMatchApplies;
  window.dispatchEvent(new Event('farborgel-lightness-ready'));
}
