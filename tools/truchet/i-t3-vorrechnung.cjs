// Eingabe sind die vom App-Compiler gebildeten Zustände der fünf Testmotive.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'../..');
const ctx=vm.createContext({});
const source=fs.readFileSync(path.join(root,'core/truchet.js'),'utf8');
vm.runInContext(source.replace('return {lists,squareGroups,compile,','return {groupPhases,orbitDomains,fitsAt,orientedType,squareIsometries,lists,squareGroups,compile,'),ctx);
const api=vm.runInContext('Truchet',ctx);
const rows=fs.readFileSync(path.join(root,'reports/i-t3-vorrechnung.md'),'utf8').split('\n').filter(l=>/^\| p|^\| c/.test(l)).map(l=>l.split('|').slice(1,-1).map(s=>s.trim()));
const diffs=[];let checks=0;
for(const [m,name] of ['raute','65k','achteck','achse','frei'].entries()){
  const states=JSON.parse(fs.readFileSync(path.join(process.argv[2],name+'-states.json')));
  for(const s of states)s.corners=new Set(s.corners);
  for(const [id,...ref] of rows){
    const unique=new Map();
    for(const ops of api.groupPhases(id,2)){
      const domains=api.orbitDomains(states,ops,2,()=>0);
      if(!domains)continue;
      const board=Array(4);
      function visit(i){
        if(i===domains.length){unique.set(board.join(),board.slice());return;}
        for(const assignment of domains[i]){
          for(const [site,state] of assignment)board[site]=state;
          visit(i+1);
        }
      }
      visit(0);
    }
    const counts=[[0,0],[0,0]];
    for(const b of unique.values()){
      const exact=api.orientedType(api.squareIsometries(b,2,states.map(s=>s.turns)),2)===id;
      for(const row of b.every((v,i)=>api.fitsAt(b,i,states,2))?counts:counts.slice(1)){
        row[0]++;row[1]+=Number(exact);
      }
    }
    counts.forEach((v,i)=>{checks++;if(v.join('/')!==ref[2*m+i])diffs.push({name,id,free:!!i,value:v,expected:ref[2*m+i]});});
  }
}
assert.equal(checks,280);
console.log(JSON.stringify({checks,diffs},null,2));

assert.deepEqual(diffs,[],'Orientierte Vorrechnung und App-Zählung weichen ab');
