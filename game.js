import {Run,UPGRADES,DURATION} from './core.js';
import {World} from './world.js';
import {Sound} from './audio.js';
const $=id=>document.getElementById(id);
const sound=new Sound();let world,run=null,mode='menu',last=0,toastLeft=0,flashLeft=0,uiClock=0,warningStage=0;
const keys=new Set();let joy=null,input={x:0,z:0},lastDirection={x:0,z:-1};
let best={score:0,kills:0,win:false};let soundPref=true;
try{best=JSON.parse(localStorage.getItem('midnight-best')||'null')||best;soundPref=localStorage.getItem('midnight-sound')!=='off';}catch{}
if(!Number.isFinite(best.score))best={score:0,kills:0,win:false};
function updateBest(){ $('best').textContent=best.score?`שיא אישי: ${best.score.toLocaleString('he-IL')} נקודות${best.win?' · חילוץ הושלם':''}`:'שיא אישי: טרם נקבע';}
function soundLabel(){$('sound').textContent=sound.enabled?'צליל פעיל':'צליל כבוי';$('sound').setAttribute('aria-label',sound.enabled?'כיבוי צליל':'הפעלת צליל');$('sound').setAttribute('aria-pressed',String(sound.enabled));}
$('sound').addEventListener('click',async()=>{try{await sound.toggle();soundPref=sound.enabled;try{localStorage.setItem('midnight-sound',soundPref?'on':'off');}catch{}}catch{}soundLabel();});
function clearInput(){keys.clear();joy=null;input={x:0,z:0};$('stick').style.transform='';$('joystick').style.left='';$('joystick').style.top='';$('joystick').style.bottom='';}
function toast(text,seconds=3){$('toast').textContent=text;$('toast').style.opacity='1';toastLeft=seconds;}
function overlay(tag,title,copy){$('overlay-tag').textContent=tag;$('overlay-title').textContent=title;$('overlay-copy').textContent=copy;$('choices').replaceChildren();$('result-stats').replaceChildren();for(const id of ['resume','restart','home'])$(id).hidden=true;$('overlay').hidden=false;clearInput();}
function onEvent(e){
  world.event(e);
  if(['shoot','kill','damage','dash','pulse','upgrade','chosen','heal','boss'].includes(e.type))sound.fx(e.type);
  if(e.type==='damage'){$('damage-flash').style.opacity='1';flashLeft=.18;}
  if(e.type==='boss'){sound.danger=true;toast('המנהל הגיע. הוא רוצה לדבר על הביצועים שלך.',5);}
  if(e.type==='bossDead'){toast('המנהל נוטרל. תחזיקו מעמד עד החילוץ.',5);sound.fx('upgrade');}
  if(e.type==='upgrade'){
    mode='upgrade';overlay(`SYSTEM UPGRADE / LEVEL ${run.level}`,'קידום בלי העלאה בשכר','בחרו שדרוג. המשחק ממתין לכם.');
    e.choices.forEach((u,i)=>{const b=document.createElement('button');b.className='upgrade';b.innerHTML=`<span class="upgrade-index">${i+1} / דרגה ${run.tier(u.id)+1}</span><span class="symbol" aria-hidden="true">${u.icon}</span><strong>${u.name}</strong><p>${u.text}</p>`;b.addEventListener('click',()=>choose(u.id));$('choices').append(b);});
    requestAnimationFrame(()=>$('choices').querySelector('button')?.focus({preventScroll:true}));
  }
  if(e.type==='end')finish(e.win);
}
function choose(id){if(!run?.choose(id))return;mode='playing';$('overlay').hidden=true;document.activeElement?.blur();updateLoadout();}
function updateLoadout(){$('loadout').replaceChildren();for(const [id,tier]of Object.entries(run.upgrades)){const u=UPGRADES.find(u=>u.id===id),el=document.createElement('span');el.textContent=`${u.icon} ${u.name} ${tier}`;$('loadout').append(el);}}
function start(){
  world.reset();run=new Run({onEvent});mode='playing';warningStage=0;sound.danger=false;clearInput();$('menu').hidden=true;$('overlay').hidden=true;$('hud').hidden=false;$('pause').hidden=false;$('boss-hud').hidden=true;$('loadout').replaceChildren();$('pause').textContent='השהיה';
  if(soundPref&&!sound.enabled)sound.toggle().then(soundLabel).catch(()=>{});
  toast(matchMedia('(pointer:coarse)').matches?'גוררים משמאל לתנועה. הירי אוטומטי.':'WASD או חצים לתנועה · רווח לזינוק · E להדף',5);updateHud();document.activeElement?.blur();
}
$('start').addEventListener('click',start);$('restart').addEventListener('click',start);
function pause(){
  if(!run)return;
  if(mode==='playing'){mode='paused';run.state='paused';updateHud();overlay('SHIFT ON HOLD','הקפה יכול לחכות','המשחק מושהה. הנשימה על חשבוננו.');$('resume').hidden=false;$('resume').focus();$('pause').textContent='ממשיכים';}
  else if(mode==='paused'){mode='playing';run.state='playing';$('overlay').hidden=true;$('pause').textContent='השהיה';clearInput();document.activeElement?.blur();}
}
$('pause').addEventListener('click',pause);$('resume').addEventListener('click',pause);
$('home').addEventListener('click',()=>{mode='menu';run=null;world.reset();$('menu').hidden=false;$('hud').hidden=true;$('overlay').hidden=true;$('pause').hidden=true;clearInput();updateBest();$('start').focus();});
function finish(win){
  mode=win?'won':'lost';clearInput();const score=run.kills*100+Math.floor(run.time)*10+(win?5000:0);const record=score>best.score;
  if(record){best={score,kills:run.kills,win};try{localStorage.setItem('midnight-best',JSON.stringify(best));}catch{}}
  const lines=win?'החילוץ הגיע. העיר עדיין דפוקה, אבל לפחות המשמרת נגמרה.':run.time<35?'תזוזה היא ביטוח הבריאות שלכם. השתמשו בזינוק כדי לעבור דרך סכנה ובהדף כשהם קרובים.':run.time<150?'מחלקת משאבי אנוש מגדירה את זה כ״הזדמנות לצמיחה״. עוד ניסיון, ובנייה אחרת של שדרוגים?':'המנהל רשם הערה בתיק. נסו לשמור הדף לרגעים צפופים ולחמוק בין הקליעים.';
  overlay(win?'EXTRACTION COMPLETE':'EMPLOYEE DISCONNECTED',win?'שרדתם את המשמרת.':'המשמרת הסתיימה מוקדם.',lines+(record?' שיא אישי חדש.':''));
  $('result-stats').innerHTML=`<div><b>${score.toLocaleString('he-IL')}</b><span>נקודות</span></div><div><b>${run.kills}</b><span>נטרולים</span></div><div><b dir="ltr">${formatTime(Math.floor(run.time))}</b><span>זמן הישרדות</span></div>`;
  $('restart').hidden=false;$('home').hidden=false;$('pause').hidden=true;if(win)sound.fx('win');$('restart').focus();updateBest();
}
function formatTime(seconds){const n=Math.max(0,Math.ceil(seconds));return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;}
function updateHud(){
  if(!run)return;const p=run.player;$('health-text').textContent=`${Math.ceil(p.hp)} / ${p.maxHp}`;$('health-bar').style.width=`${p.hp/p.maxHp*100}%`;$('health-bar').style.background=p.hp<30?'#ff5185':'#70fbe7';$('timer').textContent=formatTime(DURATION-run.time);$('kills').textContent=run.kills;$('level').textContent=`דרגה ${run.level}`;$('xp-bar').style.width=`${Math.min(100,run.xp/run.xpNeed*100)}%`;
  $('phase').textContent=run.time>=180?'נטרלו את המנהל לחילוץ':'חילוץ בעוד';
  const boss=run.enemies.find(e=>e.type==='boss');$('boss-hud').hidden=!boss;if(boss)$('boss-bar').style.width=`${Math.max(0,boss.hp/boss.maxHp*100)}%`;
  for(const [id,cd,max]of [['dash',p.dashCd,run.dashMax],['pulse',p.pulseCd,run.pulseMax]]){const b=$(id);b.disabled=cd>0;b.querySelector('i').style.height=`${cd/max*100}%`;b.querySelector('small').textContent=cd>0?`${cd.toFixed(1)}s`:id==='dash'?'רווח':'E';b.setAttribute('aria-label',`${id==='dash'?'זינוק':'פעימת הדף'}${cd>0?` בעוד ${Math.ceil(cd)} שניות`:' מוכן'}`);}
}
function doDash(){if(mode==='playing')run.dash(input.x||input.z?input.x:lastDirection.x,input.x||input.z?input.z:lastDirection.z);}
function doPulse(){if(mode==='playing')run.pulse();}
$('dash').addEventListener('pointerdown',e=>{e.preventDefault();doDash();});$('pulse').addEventListener('pointerdown',e=>{e.preventDefault();doPulse();});
$('dash').addEventListener('click',e=>{if(e.detail===0)doDash();});$('pulse').addEventListener('click',e=>{if(e.detail===0)doPulse();});
addEventListener('keydown',e=>{
  const codes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyE','Escape','Digit1','Digit2','Digit3'];if(!codes.includes(e.code))return;
  if(mode!=='menu')e.preventDefault();
  if(e.code==='Escape'&&!e.repeat){pause();return;}
  if(mode==='upgrade'&&!e.repeat&&['Digit1','Digit2','Digit3'].includes(e.code)){const u=run.choices[Number(e.code.slice(-1))-1];if(u)choose(u.id);return;}
  if(mode!=='playing')return;keys.add(e.code);if(e.code==='Space'&&!e.repeat)doDash();if(e.code==='KeyE'&&!e.repeat)doPulse();
});addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('pointerdown',e=>{
  if(mode!=='playing'||e.pointerType==='mouse'||e.target.closest('button,a')||joy||e.clientX>innerWidth*.56||e.clientY<innerHeight*.3)return;
  e.preventDefault();joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dz:0};$('joystick').style.left=`${e.clientX-55}px`;$('joystick').style.top=`${e.clientY-55}px`;$('joystick').style.bottom='auto';$('touch-hint').hidden=true;e.target.setPointerCapture?.(e.pointerId);
},{passive:false});
addEventListener('pointermove',e=>{if(!joy||e.pointerId!==joy.id)return;e.preventDefault();const dx=e.clientX-joy.x,dy=e.clientY-joy.y,n=Math.max(44,Math.hypot(dx,dy));joy.dx=dx/n;joy.dz=dy/n;$('stick').style.transform=`translate(${joy.dx*35}px,${joy.dz*35}px)`;},{passive:false});
const endJoy=e=>{if(joy&&e.pointerId===joy.id){joy=null;$('stick').style.transform='';$('joystick').style.left='';$('joystick').style.top='';$('joystick').style.bottom='';}};
addEventListener('pointerup',endJoy);addEventListener('pointercancel',endJoy);
addEventListener('blur',()=>{if(mode==='playing')pause();clearInput();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='playing')pause();clearInput();}last=performance.now();});
function frame(now){
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  if(mode==='playing'){
    input={x:(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+(joy?.dx||0),z:(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)+(joy?.dz||0)};
    if(Math.hypot(input.x,input.z)>.1)lastDirection={...input};
    // Fixed substeps prevent fast projectiles and dash movement from tunnelling.
    let left=dt;while(left>0&&mode==='playing'){const step=Math.min(left,1/60);run.tick(step,input);left-=step;}
    if(warningStage===0&&run.time>45){toast('האבטחה הזמינה תגבורת. זה כנראה באג, לא תכונה.');warningStage++;}
    if(warningStage===1&&run.time>100){toast('עוד קצת. כן, זה מה שהם תמיד אומרים.');warningStage++;}
    if(warningStage===2&&run.time>175){toast('החילוץ מתקרב. המנהל חייב להישאר כאן.');warningStage++;}
  }
  sound.tick(dt,mode==='playing');
  if(toastLeft>0){toastLeft-=dt;if(toastLeft<=0)$('toast').style.opacity='0';}if(flashLeft>0){flashLeft-=dt;if(flashLeft<=0)$('damage-flash').style.opacity='0';}
  uiClock+=dt;if(uiClock>.08){updateHud();uiClock=0;}
  if(mode!=='menu')world.render(dt,run,mode,input);requestAnimationFrame(frame);
}
try{world=new World($('world'));world.camera.position.set(4,36,29);world.render(0,null,'menu');updateBest();soundLabel();$('loading').hidden=true;last=performance.now();requestAnimationFrame(frame);}catch(error){console.error(error);$('loading').hidden=true;$('fatal').hidden=false;}
$('world').addEventListener('webglcontextlost',e=>{e.preventDefault();if(mode==='playing')pause();$('fatal').hidden=false;$('fatal').querySelector('p').textContent='החיבור הגרפי הופסק. רעננו את העמוד כדי להתחיל מחדש.';});
