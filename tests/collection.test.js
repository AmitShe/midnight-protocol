import test from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../core.js';
function tick(r,n=120){for(let i=0;i<n&&r.state==='playing';i++)r.tick(1/60,{x:0,z:0});}
test('purple energy reaches a stationary player after an offscreen kill',()=>{
 const r=new Run({random:()=>.5});r.spawnCd=999;r.shotCd=999;const e=r.spawn('basic');e.x=11;e.z=2;r.hit(e,999);tick(r);
 assert.equal(r.kills,1);assert.equal(r.xp,1);assert.equal(r.drops.length,0);assert.equal(r.player.x,0);assert.equal(r.player.z,2);
});
test('offscreen rewards trigger a real upgrade without chasing coordinates',()=>{
 const r=new Run({random:()=>.5});r.spawnCd=999;r.shotCd=999;for(let i=0;i<7;i++){const e=r.spawn('basic');e.x=12+i;e.z=12;r.hit(e,999);}tick(r);
 assert.equal(r.state,'upgrade');assert.equal(r.level,2);assert.equal(r.choices.length,3);
});
test('collection grants each purple reward exactly once and emits feedback',()=>{
 const events=[],r=new Run({onEvent:e=>events.push(e)});r.spawnCd=999;r.drop(18,-15,3);tick(r);tick(r);
 assert.equal(r.xp,3);const collect=events.filter(e=>e.type==='collect');assert.equal(collect.length,1);assert.equal(collect[0].value,3);assert.equal(collect[0].kind,'energy');
});
