// Vergleich der bisherigen 2×2-Belegungen mit allen affinen Gleitklassen.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = vm.createContext({});
const source = fs.readFileSync(path.join(__dirname, '../../core/truchet.js'), 'utf8');
vm.runInContext(source.replace('return {lists,squareGroups,compile,',
  'return {groupPhases,squareGlideGenerators,squareOrbitGroup,orbitDomains,fitsAt,orientedType,squareIsometries,lists,squareGroups,compile,'), ctx);
const api = vm.runInContext('Truchet', ctx);
function arrangements(states, phases) {
  const boards = new Map(), seen = new Set();
  for (const ops of phases) {
    const key = ops.map(op => op.join()).sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);
    const domains = api.orbitDomains(states, ops, 2, () => 0);
    if (!domains) continue;
    const board = new Array(4);
    function assign(i) {
      if (i === domains.length) { boards.set(board.join(), board.slice()); return; }
      for (const choice of domains[i]) {
        for (const [site, state] of choice) board[site] = state;
        assign(i + 1);
      }
    }
    assign(0);
  }
  return boards;
}
for (const motif of ['raute','65k','achteck','achse','frei']) {
  const states = JSON.parse(fs.readFileSync(path.join(process.argv[2], motif+'-states.json')));
  for (const s of states) s.corners = new Set(s.corners);
  for (const id of api.squareGroups) {
    const old = arrangements(states, api.groupPhases(id, 2));
    const extra = /^(pg|pmg|pgg|cm|p4g)_/.test(id)
      ? arrangements(states, Array.from(api.squareGlideGenerators(id, 2), g => api.squareOrbitGroup(g, 2))) : new Map();
    for (const free of [false,true]) {
      const allowed = b => free || b.every((_,i) => api.fitsAt(b,i,states,2));
      const count = boards => [...boards.values()].filter(allowed).length;
      console.log(JSON.stringify({motif,id,free,alt:count(old),neu:count(new Map([...old,...extra]))}));
    }
  }
}
