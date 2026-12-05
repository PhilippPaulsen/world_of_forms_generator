const test = require('node:test');
const assert = require('node:assert/strict');
const { read, makeContext } = require('../session/fixtures.js');

test('Die 19 Gruppen verwenden dieselben Rotationen und Spiegelungen wie vor der Korrektur', () => {
    const ctx = makeContext({state:true});
    // Nur in dieser VM die tatsächlich enumerierten Zustände beobachten.
    const source = read('core/truchet.js');
    const site = 'const orbitStates=';
    assert.equal(source.split(site).length, 2);
    ctx.run(source.replace(site, 'globalThis.enumerated = states;\n' + site));
    const previous = {triangle:3, square:4, hex:6};
    let count = 0;
    for (const [shape, groups] of Object.entries(ctx.get('Truchet.lists'))) {
        for (const group of groups) {
            const states = ctx.sb.enumerated({shape,order:2,connections:[]});
            const wanted = Array.from({length:previous[shape]}, (_, r) => r);
            for (const m of [0, 1]) {
                assert.deepEqual(Array.from(states.filter(s => s.m === m), s => s.r), wanted, shape + '/' + group);
            }
            count++;
        }
    }
    assert.equal(count, 19);
});
