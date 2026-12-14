import test from 'node:test';
import assert from 'node:assert/strict';
import { tripPairs } from '../web/model.mjs';

const a = {year:2025,id:'82a3d3f5ee6e9cb8',kind:'fuel',fuel:'X',combined:7.4};
const b = {...a,id:'342f0a171150910c',combined:5.6};
const c = {...a,id:'1234567890abcdef',year:2040};
test('a pair link carries only public keys, even across years', () => {
  const pairs = tripPairs([{...a,cost:19999},b,c]);
  assert.equal(pairs.length,3);
  assert.equal(pairs[0].href,'../fuelwindow/#cars=2025.82a3d3f5ee6e9cb8,2025.342f0a171150910c');
  assert.equal(pairs[2].href,'../fuelwindow/#cars=2025.342f0a171150910c,2040.1234567890abcdef');
});
test('only compatible pairs are offered', () => {
  for (const change of [{fuel:'D'},{fuel:'Z'},{kind:'plugin'},{kind:'electric'},{combined:null},{id:'bad'}]) {
    assert.deepEqual(tripPairs([a,{...b,...change}]),[]);
  }
  assert.deepEqual(tripPairs([a,a]),[]);
  assert.equal(tripPairs([a,b,{...c,fuel:'D'}]).length,1);
  assert.equal(tripPairs([a,b].map(v=>({...v,fuel:'E'}))).length,0);
});
