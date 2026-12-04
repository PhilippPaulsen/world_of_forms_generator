// Dauerhafter Rechenauftrag: ein Worker bedient mehrere Versuche nacheinander und behält das Problemobjekt
// (und damit die Zwischenergebnisse je Gruppe), solange die Geometrie gleich bleibt. Alle geometrischen
// Entscheidungen trifft der gemeinsame Compiler; die Hauptseite beendet den Worker bei Abbruch, Truchet aus,
// restore() und nach 60 s Leerlauf.
const version=self.location.search;
importScripts('forms.js'+version,'faces.js'+version,'truchet.js'+version);
const job={},CACHE_ENTRY_LIMIT=2000;
// Reine Zwischenspeicher des Problemobjekts: Verwerfen ändert nie ein Ergebnis, nur die Rechenzeit.
function trim(){
  const p=job.problem;
  if(!p)return;
  const maps=[p.ranks,p.imageTypes,p.types].filter(Boolean);
  if(maps.reduce((n,m)=>n+m.size,0)>CACHE_ENTRY_LIMIT)maps.forEach(m=>m.clear());
}
self.onmessage=({data})=>{
  const {sheet,size,geometryKey,globals,seq}=data;
  Object.assign(self,globals);
  if(job.geometryKey!==geometryKey)job.problem=null;
  job.group=data.group;job.seed=data.seed;job.free=data.free;job.availability=data.availability;
  const availability=job.availability;
  try{
    const layer=Truchet.solveJob(sheet,size,geometryKey,job,phase=>self.postMessage({phase,seq}));
    availability[data.group]='ok';
    self.postMessage({layer,availability,seq});
  }catch(error){
    if(error instanceof ReferenceError || error instanceof TypeError){
      job.problem=null;
      self.postMessage({failed:true,seq});return;
    }
    availability[data.group]=error.message;
    self.postMessage({error:error.message,availability,seq});
  }
  trim();
};
