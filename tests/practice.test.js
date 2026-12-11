import test from 'node:test';
import assert from 'node:assert/strict';
import {Practice} from '../practice.js';
import {dashDirection} from '../controls.js';
const advance=(p,n,input={x:0,z:0})=>{for(let i=0;i<n;i++)p.tick(1/60,input);};
test('practice teaches the real move, shoot, collect, upgrade, dash and pulse actions',()=>{
 const steps=[],p=new Practice({onStep:s=>steps.push(s)});p.begin();advance(p,25,{x:1,z:0});assert.equal(p.step,1);
 advance(p,200);assert.equal(p.step,2);assert.equal(p.run.drops.length,1);
 const d=p.run.drops[0];for(let i=0;i<200&&p.step===2;i++){const x=d.x-p.run.player.x,z=d.z-p.run.player.z,n=Math.hypot(x,z)||1;p.tick(1/60,{x:x/n,z:z/n});}
 assert.equal(p.step,3);assert.equal(p.run.state,'upgrade');assert.ok(p.run.choose(p.run.choices[0].id));advance(p,1);assert.equal(p.step,4);
 assert.equal(p.run.dash(1,0),true);advance(p,1);assert.equal(p.step,4,'the pulse lesson should wait for the dash to finish');advance(p,20);assert.equal(p.step,5);
 assert.equal(p.run.pulse(),true);advance(p,1);assert.equal(p.step,6);assert.equal(p.run.state,'complete');assert.deepEqual(steps,[0,1,2,3,4,5,6]);
});
test('practice cannot kill the player or spawn normal waves',()=>{const p=new Practice();p.run.hurt(1000);assert.equal(p.run.player.hp,100);advance(p,600);assert.equal(p.run.enemies.length,0);assert.equal(p.run.bossSpawned,false);});
test('dash uses keys pressed this frame instead of the previous direction',()=>{assert.deepEqual(dashDirection(new Set(['KeyD']),null,{x:0,z:-1}),{x:1,z:0});assert.deepEqual(dashDirection(new Set(),{dx:-.8,dz:.2},{x:0,z:-1}),{x:-.8,z:.2});});
