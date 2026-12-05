import test from 'node:test';import assert from 'node:assert/strict';import {normalizePrediction as n} from '../inference.mjs';
test('empty is not healthy',()=>assert.equal(n({predictions:[]}).disease,'None'));
test('low score is not inflated',()=>{const r=n({predictions:[{class:'Ringworm',confidence:.42}]});assert.equal(r.disease,'None');assert.equal(r.confidence,.42)});
test('actual healthy class only',()=>assert.equal(n({top:'Healthy Skin',confidence:.91}).disease,'Healthy Skin'));
test('unknown label rejected',()=>assert.equal(n({top:'unknown',confidence:.99}).disease,'None'));
test('actual box geometry',()=>assert.deepEqual(n({image:{width:100,height:100},predictions:[{class:'Acne',confidence:.88,x:50,y:50,width:20,height:40}]}).box,{x:40,y:30,width:20,height:40}));
test('conflicting labels',()=>assert.equal(n({predictions:[{class:'Acne',confidence:.9},{class:'Psoriasis',confidence:.8}]}).disease,'None'));
