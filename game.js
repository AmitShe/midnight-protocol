import {Run,UPGRADES,DURATION} from './core.js?v=20261211-2';
import {Practice,LESSONS} from './practice.js?v=20261211-2';
import {movement,dashDirection} from './controls.js?v=20261211-2';
import {World} from './world.js?v=20261211-2';
import {Sound} from './audio.js?v=20261211-2';
const $=id=>document.getElementById(id);
const touch=()=>matchMedia('(pointer:coarse)').matches;
const sound=new Sound();
let world,run=null,practice=null,mode='menu',last=0,toastLeft=0,flashLeft=0,uiClock=0,warningStage=0,guideReturn=null,collectLeft=0;
const keys=new Set();
let joy=null,input={x:0,z:0},lastDirection={x:0,z:-1};
let best={score:0,kills:0,win:false},soundPref=true;
try{
  best=JSON.parse(localStorage.getItem('midnight-best')||'null')||best;
  soundPref=localStorage.getItem('midnight-sound')!=='off';
}catch{}
if(!Number.isFinite(best.score))best={score:0,kills:0,win:false};
function updateBest(){
  $('best').textContent=best.score?`שיא אישי: ${best.score.toLocaleString('he-IL')} נקודות${best.win?' · חילוץ הושלם':''}`:'שיא אישי: טרם נקבע';
}
function soundLabel(){
  $('sound').textContent=sound.enabled?'צליל פעיל':'צליל כבוי';
  $('sound').setAttribute('aria-label',sound.enabled?'כיבוי צליל':'הפעלת צליל');
  $('sound').setAttribute('aria-pressed',String(sound.enabled));
}
$('sound').addEventListener('click',async()=>{
  try{await sound.toggle();soundPref=sound.enabled;try{localStorage.setItem('midnight-sound',soundPref?'on':'off');}catch{}}catch{}
  soundLabel();
});
function clearInput(){
  keys.clear();joy=null;input={x:0,z:0};$('stick').style.transform='';$('joystick').classList.remove('active');
}
function toast(text,seconds=3){$('toast').textContent=text;$('toast').style.opacity='1';toastLeft=seconds;}
function overlay(tag,title,copy){
  $('overlay-tag').textContent=tag;$('overlay-title').textContent=title;$('overlay-copy').textContent=copy;
  $('choices').replaceChildren();$('result-stats').replaceChildren();
  for(const id of ['resume','restart','home'])$(id).hidden=true;
  $('overlay').hidden=false;clearInput();
}
function onEvent(e){
  world.event(e);
  if(['shoot','kill','damage','dash','pulse','upgrade','chosen','heal','boss'].includes(e.type))sound.fx(e.type);
  if(e.type==='collect'){
    if(e.kind==='energy')sound.fx('collect');
    $('collect-feedback').textContent=e.kind==='energy'?`+${Number(e.value.toFixed(1))} אנרגיה · נאספה אוטומטית`:'+15 חיים · נאספו אוטומטית';
    $('collect-feedback').style.opacity='1';$('energy-track').classList.add('collected');collectLeft=1.4;updateHud();
  }
  if(e.type==='damage'){$('damage-flash').style.opacity='1';flashLeft=.18;}
  if(e.type==='boss'){sound.danger=true;toast('הבוס הגיע! המשיכו לזוז — הירי עליו אוטומטי.',5);}
  if(e.type==='bossDead'){toast('הבוס הובס. עכשיו שרדו עד שהספירה תסתיים.',5);sound.fx('upgrade');}
  if(e.type==='upgrade'){
    mode='upgrade';
    overlay(`דרגה ${run.level}`,'בחרו שדרוג אחד','מד האנרגיה התמלא. בחרו שדרוג אחד — המשחק ממתין לכם.');
    e.choices.forEach((u,i)=>{
      const b=document.createElement('button');b.className='upgrade';
      b.innerHTML=`<span class="upgrade-index">${i+1} / דרגה ${run.tier(u.id)+1}</span><span class="symbol" aria-hidden="true">${u.icon}</span><strong>${u.name}</strong><p>${u.text}</p>`;
      b.addEventListener('click',()=>choose(u.id));$('choices').append(b);
    });
    requestAnimationFrame(()=>$('choices').querySelector('button')?.focus({preventScroll:true}));
  }
  if(e.type==='end')finish(e.win);
}
function choose(id){
  if(!run?.choose(id))return;
  mode='playing';$('overlay').hidden=true;$('choices').replaceChildren();document.activeElement?.blur();updateLoadout();updateHud();
}
function updateLoadout(){
  $('loadout').replaceChildren();
  for(const [id,tier]of Object.entries(run.upgrades)){
    const u=UPGRADES.find(u=>u.id===id),el=document.createElement('span');el.textContent=`${u.icon} ${u.name} ${tier}`;$('loadout').append(el);
  }
}
function prepare(){
  world.reset();mode='playing';warningStage=0;sound.danger=false;clearInput();lastDirection={x:0,z:-1};
  $('menu').hidden=true;$('overlay').hidden=true;$('guide').hidden=true;guideReturn=null;
  $('hud').hidden=false;$('pause').hidden=false;$('boss-hud').hidden=true;$('loadout').replaceChildren();$('pause').textContent='השהיה';
  $('damage-flash').style.opacity='0';flashLeft=0;$('toast').style.opacity='0';toastLeft=0;
  $('touch-hint').hidden=false;collectLeft=0;$('collect-feedback').style.opacity='0';$('energy-track').classList.remove('collected');last=performance.now();
  if(soundPref&&!sound.enabled)sound.toggle().then(soundLabel).catch(()=>{});
  document.activeElement?.blur();
}
function startLive(){
  practice=null;prepare();run=new Run({onEvent});$('coach').hidden=true;$('pickup-marker').hidden=true;
  // The first opponent enters in front of the player, where it is visible on a phone.
  const first=run.spawn('basic');first.x=0;first.z=-8;run.spawnCd=2.5;
  toast('זוזו והתחמקו. הירי והאיסוף אוטומטיים.',5);updateHud();
}
function practiceStep(step){
  if(step===6){
    mode='practice-done';$('coach').hidden=true;$('pickup-marker').hidden=true;
    overlay('התרגול הושלם','מוכנים למשמרת','זזים ומתחמקים. הירי והאיסוף אוטומטיים. כשהמד מתמלא בוחרים שדרוג. שורדים 3 דקות ומביסים את הבוס כדי לנצח.');
    $('restart').textContent='למשחק האמיתי';$('restart').hidden=false;$('home').hidden=false;$('restart').focus();return;
  }
  const lesson=LESSONS[step];$('coach').hidden=false;$('coach-step').textContent=`תרגול ${step+1} מתוך ${LESSONS.length}`;
  $('coach-title').textContent=lesson.title;$('coach-copy').textContent=!touch()&&lesson.desktop?lesson.desktop:lesson.copy;
  $('pickup-marker').hidden=step!==1&&step!==2;
  $('pickup-marker').textContent=step===1?'אויב — הירי אוטומטי':'נאסף אוטומטית';
  $('pickup-marker').classList.toggle('enemy-marker',step===1);updateHud();
}
function startPractice(){
  prepare();practice=new Practice({onEvent,onStep:practiceStep});run=practice.run;practice.begin();updateHud();
}
$('start').addEventListener('click',startLive);
$('quick-start').addEventListener('click',startPractice);
$('skip-practice').addEventListener('click',startLive);
$('restart').addEventListener('click',startLive);
function pause(){
  if(!run)return;
  if(mode==='playing'){
    mode='paused';run.state='paused';updateHud();
    overlay('המשחק מושהה',practice?'התרגול ממתין לכם':'נחים לרגע','לחצו על ״ממשיכים״ כדי לחזור. אפשר לפתוח את ״איך משחקים?״ להסבר בכל רגע.');
    $('resume').hidden=false;$('home').hidden=false;$('resume').focus();$('pause').textContent='ממשיכים';
  }else if(mode==='paused'){
    mode='playing';run.state='playing';$('overlay').hidden=true;$('pause').textContent='השהיה';clearInput();last=performance.now();document.activeElement?.blur();
  }
}
$('pause').addEventListener('click',pause);$('resume').addEventListener('click',pause);
function home(){
  mode='menu';run=null;practice=null;world.reset();$('menu').hidden=false;$('hud').hidden=true;$('overlay').hidden=true;$('pause').hidden=true;
  $('guide').hidden=true;guideReturn=null;clearInput();updateBest();$('start').focus();
}
$('home').addEventListener('click',home);
function openGuide(){
  if(guideReturn)return;
  guideReturn={mode,state:run?.state};if(run?.state==='playing')run.state='paused';mode='help';clearInput();
  $('guide').hidden=false;$('guide-close').focus();
}
function closeGuide(){
  if(!guideReturn)return;
  mode=guideReturn.mode;if(run)run.state=guideReturn.state;guideReturn=null;$('guide').hidden=true;clearInput();last=performance.now();$('help').focus();
}
$('help').addEventListener('click',openGuide);$('guide-close').addEventListener('click',closeGuide);
$('guide-practice').addEventListener('click',startPractice);
function finish(win){
  mode=win?'won':'lost';clearInput();const score=run.kills*100+Math.floor(run.time)*10+(win?5000:0),record=score>best.score;
  if(record){best={score,kills:run.kills,win};try{localStorage.setItem('midnight-best',JSON.stringify(best));}catch{}}
  const lines=win?'החילוץ הגיע. שרדתם 3 דקות והבסתם את הבוס!':run.time<35?'החיים נגמרו. זוזו כדי להתחמק. הירי והאנרגיה אוטומטיים; ההדף עוזר כשאויבים קרובים.':run.time<150?'החיים נגמרו לפני החילוץ. ההתקדמות והאיסוף אוטומטיים. נסו שילוב שדרוגים אחר והשתמשו בזינוק כדי לצאת מסכנה.':'הייתם קרובים. כדי לנצח צריך גם לשרוד עד סוף הספירה וגם להביס את הבוס. זוזו בין הקליעים והשתמשו בהדף לפינוי שטח.';
  overlay(win?'חילוץ הושלם':'החיים נגמרו',win?'ניצחתם!':'ננסה שוב?',lines+(record?' שיא אישי חדש.':''));
  $('result-stats').innerHTML=`<div><b>${score.toLocaleString('he-IL')}</b><span>נקודות</span></div><div><b>${run.kills}</b><span>נטרולים</span></div><div><b dir="ltr">${formatTime(Math.floor(run.time))}</b><span>זמן הישרדות</span></div>`;
  $('restart').textContent='משחק חדש';$('restart').hidden=false;$('home').hidden=false;$('pause').hidden=true;
  if(win)sound.fx('win');$('restart').focus();updateBest();updateHud();
}
function formatTime(seconds){const n=Math.max(0,Math.ceil(seconds));return `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;}
function updateHud(){
  if(!run)return;const p=run.player;
  $('pause').hidden=!['playing','paused'].includes(mode);
  $('health-text').textContent=`${Math.ceil(p.hp)} / ${p.maxHp}`;$('health-bar').style.width=`${p.hp/p.maxHp*100}%`;$('health-bar').style.background=p.hp<30?'#ff5185':'#70fbe7';
  $('timer').textContent=practice?'תרגול':formatTime(DURATION-run.time);$('kills').textContent=run.kills;$('level').textContent=`דרגה ${run.level}`;
  $('xp-bar').style.width=`${Math.min(100,run.xp/run.xpNeed*100)}%`;
  $('xp-text').innerHTML=`לשדרוג הבא: <bdi dir="ltr">${Math.floor(run.xp)} / ${run.xpNeed}</bdi> · איסוף אוטומטי`;
  $('energy-fill').style.width=`${Math.min(100,run.xp/run.xpNeed*100)}%`;$('energy-track').setAttribute('aria-valuenow',String(Math.floor(run.xp)));$('energy-track').setAttribute('aria-valuemax',String(run.xpNeed));
  $('phase').textContent=practice?'לומדים לשחק':run.time>=180?'הביסו את הבוס':'זמן לחילוץ';
  $('objective').textContent=practice?'המטרה במשחק: לשרוד 3 דקות ולנצח את הבוס.':run.bossDead?'הבוס הובס — שרדו עד סוף הספירה.':run.time>=180?'הספירה הסתיימה — הביסו את הבוס כדי לנצח.':run.bossSpawned?'הבוס הגיע — זוזו והביסו אותו בירי האוטומטי.':'המטרה: לשרוד 3 דקות ולנצח את הבוס.';
  const boss=run.enemies.find(e=>e.type==='boss'&&!e.dead);$('boss-hud').hidden=!boss;
  if(boss)$('boss-bar').style.width=`${Math.max(0,boss.hp/boss.maxHp*100)}%`;
  for(const [id,cd,max]of [['dash',p.dashCd,run.dashMax],['pulse',p.pulseCd,run.pulseMax]]){
    const b=$(id),locked=practice&&practice.step<(id==='dash'?4:5);
    b.disabled=cd>0||locked;b.querySelector('i').style.height=`${cd/max*100}%`;
    b.querySelector('small').textContent=locked?'עוד מעט':cd>0?`${Math.ceil(cd)} שנ׳`:touch()?'מוכן':id==='dash'?'רווח · מוכן':'E · מוכן';
    b.setAttribute('aria-label',`${id==='dash'?'זינוק':'פעימת הדף'}${locked?' בהמשך התרגול':cd>0?` בעוד ${Math.ceil(cd)} שניות`:' מוכן'}`);
  }
}
function doDash(){
  if(mode!=='playing'||practice&&practice.step<4)return;
  const d=dashDirection(keys,joy,lastDirection);run.dash(d.x,d.z);updateHud();
}
function doPulse(){if(mode==='playing'&&(!practice||practice.step>=5)){run.pulse();updateHud();}}
for(const [id,action]of [['dash',doDash],['pulse',doPulse]]){
  $(id).addEventListener('pointerdown',e=>{e.preventDefault();action();});
  $(id).addEventListener('click',e=>{if(e.detail===0)action();});
}
addEventListener('keydown',e=>{
  const codes=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyE','Escape','Digit1','Digit2','Digit3'];
  if(!codes.includes(e.code))return;
  if(e.code==='Escape'&&!e.repeat){if(mode==='help')closeGuide();else pause();return;}
  if(mode==='menu'||mode==='help'||mode==='lost'||mode==='won'||mode==='practice-done')return;
  e.preventDefault();
  if(mode==='upgrade'&&!e.repeat&&['Digit1','Digit2','Digit3'].includes(e.code)){
    const u=run.choices[Number(e.code.slice(-1))-1];if(u)choose(u.id);return;
  }
  if(mode!=='playing')return;
  keys.add(e.code);if(e.code==='Space'&&!e.repeat)doDash();if(e.code==='KeyE'&&!e.repeat)doPulse();
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('pointerdown',e=>{
  if(mode!=='playing'||e.pointerType==='mouse'||e.target.closest('button,a')||joy||e.clientX>innerWidth*.54||e.clientY<innerHeight*.3)return;
  e.preventDefault();joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dz:0};$('joystick').classList.add('active');
  e.target.setPointerCapture?.(e.pointerId);
},{passive:false});
addEventListener('pointermove',e=>{
  if(!joy||e.pointerId!==joy.id)return;
  e.preventDefault();const dx=e.clientX-joy.x,dy=e.clientY-joy.y,n=Math.max(38,Math.hypot(dx,dy));
  joy.dx=dx/n;joy.dz=dy/n;$('stick').style.transform=`translate(${joy.dx*31}px,${joy.dz*31}px)`;
},{passive:false});
function endJoy(e){if(joy&&e.pointerId===joy.id){joy=null;$('stick').style.transform='';$('joystick').classList.remove('active');}}
addEventListener('pointerup',endJoy);addEventListener('pointercancel',endJoy);
addEventListener('blur',()=>{if(mode==='playing')pause();clearInput();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='playing')pause();clearInput();}last=performance.now();});
function positionMarkers(){
  const active=run&&mode!=='menu'&&mode!=='help'&&mode!=='lost'&&mode!=='won';
  $('player-marker').hidden=!active;if(!active)return;
  const p=world.project(run.player.x,run.player.z,2.3);
  $('player-marker').style.left=`${p.x}px`;$('player-marker').style.top=`${p.y}px`;
  if(practice?.step===1||practice?.step===2){const target=practice.step===1?run.enemies.find(e=>!e.dead):run.drops.find(d=>!d.heal);if(target){const q=world.project(target.x,target.z,practice.step===1?2:1);$('pickup-marker').style.left=`${q.x}px`;$('pickup-marker').style.top=`${q.y}px`;}}
}
function frame(now){
  // Low frame rates must not turn the three-minute countdown into a much longer run.
  const dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
  if(mode==='playing'){
    input=movement(keys,joy);if(Math.hypot(input.x,input.z)>.1)lastDirection={...input};
    let left=dt;while(left>0&&mode==='playing'){
      const step=Math.min(left,1/60);if(practice)practice.tick(step,input);else run.tick(step,input);left-=step;
    }
    if(!practice){
      if(warningStage===0&&run.time>40){toast('רובוטים יורים מצטרפים. התחמקו מהקליעים הוורודים.');warningStage++;}
      if(warningStage===1&&run.time>100){toast('האנרגיה נאספת לבד. כשהמד מלא, בוחרים שדרוג.');warningStage++;}
      if(warningStage===2&&run.time>145){toast('הבוס מגיע בעוד רגע. צריך להביס אותו כדי לנצח.');warningStage++;}
    }
  }
  sound.tick(dt,mode==='playing');
  if(toastLeft>0){toastLeft-=dt;if(toastLeft<=0)$('toast').style.opacity='0';}
  if(collectLeft>0){collectLeft-=dt;if(collectLeft<=0){$('collect-feedback').style.opacity='0';$('energy-track').classList.remove('collected');}}
  if(flashLeft>0){flashLeft-=dt;if(flashLeft<=0)$('damage-flash').style.opacity='0';}
  uiClock+=dt;if(uiClock>.08){updateHud();uiClock=0;}
  if(mode!=='menu'){world.render(Math.min(dt,.05),run,mode,input);positionMarkers();}
  requestAnimationFrame(frame);
}
try{
  world=new World($('world'));world.camera.position.set(0,36,29);world.render(0,null,'menu');updateBest();soundLabel();
  $('loading').hidden=true;last=performance.now();requestAnimationFrame(frame);
}catch(error){console.error(error);$('loading').hidden=true;$('fatal').hidden=false;}
$('world').addEventListener('webglcontextlost',e=>{
  e.preventDefault();if(mode==='playing')pause();$('fatal').hidden=false;
  $('fatal').querySelector('p').textContent='החיבור הגרפי הופסק. רעננו את העמוד כדי להתחיל מחדש.';
});
