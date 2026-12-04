// Eigener Rechenauftrag je Worker. Alle geometrischen Entscheidungen trifft der gemeinsame Compiler.
const version=self.location.search;
importScripts('forms.js'+version,'faces.js'+version,'truchet.js'+version);
self.onmessage=({data})=>{
  const {sheet,size,geometryKey,globals}=data;
  Object.assign(self,globals);
  const availability=data.availability;
  try{
    const layer=Truchet.solveJob(sheet,size,geometryKey,data,phase=>self.postMessage({phase}));
    availability[data.group]='ok';
    self.postMessage({layer,availability});
  }catch(error){
    if(error instanceof ReferenceError || error instanceof TypeError){
      self.postMessage({failed:true});return;
    }
    availability[data.group]=error.message;
    self.postMessage({error:error.message,availability});
  }
};
