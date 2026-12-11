import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const {webkit}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.env.QA_OUT||'/private/tmp/midnight-review';await mkdir(out,{recursive:true});
const b=await webkit.launch({headless:true});
const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.route('**/core.js*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('this.random=random;','globalThis.__auditRun=this;this.random=random;')});});
try{
 await p.goto(process.env.GAME_URL||'http://127.0.0.1:4187');await p.locator('#start').waitFor();assert.equal(await p.locator('#fatal').isVisible(),false);
 await p.locator('#start').tap();await p.keyboard.down('KeyD');await p.waitForTimeout(420);await p.keyboard.up('KeyD');await p.waitForFunction(()=>document.getElementById('coach-title').textContent==='אוספים כדי להתחזק');
 // WebKit's Playwright driver exposes tap, but no continuous touch gesture API.
 // Movement is real keyboard input; UI and ability activation use real taps.
 for(let i=0;i<20&&await p.locator('.upgrade:visible').count()===0;i++){
  const d=await p.evaluate(()=>{const r=__auditRun,d=r.drops.find(d=>!d.heal);return d?{x:d.x-r.player.x,z:d.z-r.player.z}:null;});if(!d)break;
  const keys=[];if(Math.abs(d.x)>.25)keys.push(d.x>0?'KeyD':'KeyA');if(Math.abs(d.z)>.25)keys.push(d.z>0?'KeyS':'KeyW');for(const key of keys)await p.keyboard.down(key);await p.waitForTimeout(120);for(const key of keys)await p.keyboard.up(key);
 }
 await p.locator('.upgrade:visible').first().tap();await p.waitForTimeout(150);await p.locator('#dash').tap();await p.waitForFunction(()=>document.getElementById('coach-title').textContent==='הדף כשמקיפים אתכם');await p.locator('#pulse').tap();await p.locator('#restart').waitFor();await p.locator('#restart').tap();
 await p.locator('#help').tap();const t=await p.evaluate(()=>__auditRun.time);await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>__auditRun.time),t);await p.locator('#guide-close').tap();
 await p.locator('#dash').tap();await p.locator('#pulse').tap();await p.waitForTimeout(500);await p.screenshot({path:out+'/webkit-phone.png'});assert.match(await p.locator('#objective').textContent(),/3 דקות/);assert.equal(await p.locator('#fatal').isVisible(),false);assert.deepEqual(errors,[]);
 console.log('PASS WebKit: rendering, full practice, touch buttons, help and live game');
}finally{await b.close();}
