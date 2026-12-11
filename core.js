export const DURATION = 180;
export const FIRE_RANGE = 12;
export const BOUNDS = { x: 20, z: 16 };
export const UPGRADES = [
  { id:'power', icon:'⌁', name:'ויכוח משכנע', text:'עוד 35% נזק לכל ירייה. לפעמים צריך להסביר בקול רם.' },
  { id:'rapid', icon:'ϟ', name:'אספרסו כפול', text:'קצב הירי עולה ב־22%. השינה בוטלה ממילא.' },
  { id:'multi', icon:'⋔', name:'השב לכולם', text:'עוד קליע בכל מטח. סוף סוף שימוש מוצדק בכפתור הזה.' },
  { id:'orbit', icon:'◉', name:'מרחב אישי', text:'להב אנרגיה מסתובב מסביבך ופוגע בכל מי שמתקרב. כל בחירה מוסיפה להב.' },
  { id:'speed', icon:'»', name:'יציאת חירום', text:'עוד 15% מהירות תנועה וזינוק שנטען מהר יותר.' },
  { id:'repair', icon:'✚', name:'ימי מחלה', text:'תיקון של 40 נקודות, עוד 20 לשלמות המרבית והתחדשות אטית קבועה.' },
  { id:'magnet', icon:'⊕', name:'שואב אבק ארגוני', text:'עוד 15% אנרגיה מכל אויב ואיסוף אוטומטי מהיר ב־25%.' },
  { id:'pulse', icon:'◎', name:'פגישה שהתבטלה', text:'ההדף חזק ב־60%, מגיע רחוק יותר ונטען מהר יותר.' },
  { id:'drone', icon:'◇', name:'המתמחה', text:'רחפן מלווה שיורה באויבים. לא צריך לשלם לו, הוא קוד.' },
  { id:'pierce', icon:'↯', name:'חוצה מחלקות', text:'כל קליע חודר אויב נוסף וגורם עוד 12% נזק.' }
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Run {
  constructor({random=Math.random,onEvent=()=>{},practice=false}={}) {
    this.random=random;this.onEvent=onEvent;this.practice=practice;this.time=0;this.state='playing';this.id=0;
    this.player={x:0,z:2,hp:100,maxHp:100,invuln:1,dashTime:0,dashX:0,dashZ:-1,dashCd:0,pulseCd:0};
    this.enemies=[];this.bullets=[];this.drops=[];this.hostile=[];this.kills=0;this.level=1;this.xp=0;this.xpNeed=7;
    this.upgrades={};this.shotCd=.3;this.droneCd=1;this.spawnCd=1.2;this.bossSpawned=false;this.bossDead=false;this.orbitCd=0;this.damageTaken=0;this.choices=[];
  }
  emit(type,data={}) {this.onEvent({...data,type});}
  tier(id){return this.upgrades[id]||0;}
  get damage(){return 11*(1+.35*this.tier('power'))*(1+.12*this.tier('pierce'));}
  get speed(){return 6.4*(1+.15*this.tier('speed'));}
  get dashMax(){return 2.6/(1+.17*this.tier('speed'));}
  get pulseMax(){return 10/(1+.18*this.tier('pulse'));}
  dash(dx,dz) {
    if(this.state!=='playing'||this.player.dashCd>0)return false;
    const n=Math.hypot(dx,dz)||1,p=this.player;
    p.dashX=dx/n;p.dashZ=dz/n;if(!dx&&!dz)p.dashZ=-1;
    p.dashTime=.21;p.invuln=Math.max(p.invuln,.36);p.dashCd=this.dashMax;this.emit('dash',{x:p.x,z:p.z});return true;
  }
  pulse() {
    const p=this.player;if(this.state!=='playing'||p.pulseCd>0)return false;
    p.pulseCd=this.pulseMax;const r=7+this.tier('pulse')*1.2;
    this.emit('pulse',{x:p.x,z:p.z,r});
    for(const e of [...this.enemies])if(dist(e,p)<r){const n=dist(e,p)||1;e.x=clamp(e.x+(e.x-p.x)/n*3,-BOUNDS.x,BOUNDS.x);e.z=clamp(e.z+(e.z-p.z)/n*3,-BOUNDS.z,BOUNDS.z);this.hit(e,35*(1+.6*this.tier('pulse')));}
    this.hostile=this.hostile.filter(b=>dist(b,p)>r);return true;
  }
  spawn(type) {
    const edge=Math.floor(this.random()*4),r=this.random();let x,z;
    if(edge<2){x=(edge===0?-1:1)*19.3;z=(r*2-1)*15;}else{x=(r*2-1)*19;z=(edge===2?-1:1)*15.3;}
    if(dist({x,z},this.player)<10){x=-x;z=-z;}
    const t=type==='boss'?{hp:1450,speed:1.7,r:1.6,damage:22}:type==='tank'?{hp:65+this.time*.12,speed:1.65,r:.85,damage:16}:type==='shooter'?{hp:25+this.time*.05,speed:2.3,r:.55,damage:10}:type==='runner'?{hp:14+this.time*.06,speed:4.1,r:.43,damage:9}:{hp:20+this.time*.07,speed:2.65,r:.56,damage:11};
    const e={id:++this.id,type,x,z,...t,maxHp:t.hp,shotCd:1.5,hit:0,age:0,dead:false};
    this.enemies.push(e);this.emit('spawn',{enemy:e});return e;
  }
  fire(x,z,damage=this.damage,drone=false) {
    let target=null,best=FIRE_RANGE;for(const e of this.enemies){if(e.dead)continue;const d=Math.hypot(e.x-x,e.z-z);if(d<best){best=d;target=e;}}
    if(!target)return false;
    const angle=Math.atan2(target.x-x,target.z-z),count=drone?1:1+this.tier('multi');
    // Extra shots supplement the aimed shot; even-sized volleys must not lose it.
    for(let i=0;i<count;i++){const offset=i===0?0:Math.ceil(i/2)*.13*(i%2?1:-1),a=angle+offset;this.bullets.push({id:++this.id,x,z,dx:Math.sin(a)*27,dz:Math.cos(a)*27,life:1.45,damage,pierce:this.tier('pierce'),hits:new Set(),drone});}
    this.emit('shoot',{x,z,angle,drone});return true;
  }
  hit(e,damage) {
    if(e.dead)return;e.hp-=damage;e.hit=.12;
    this.emit('hit',{x:e.x,z:e.z,color:e.type==='boss'?0xff5185:0x65ffe3});
    if(e.hp<=0){e.dead=true;this.kills++;this.emit('kill',{x:e.x,z:e.z,enemyType:e.type});
      if(e.type==='boss'){this.bossDead=true;this.emit('bossDead');for(let i=0;i<15;i++)this.drop(e.x+(this.random()-.5)*5,e.z+(this.random()-.5)*5,2);}
      else {this.drop(e.x,e.z,e.type==='tank'?3:1);if(!this.practice&&this.random()<.045)this.drops.push({id:++this.id,x:e.x,z:e.z,heal:true,value:15});}
    }
  }
  drop(x,z,value){this.drops.push({id:++this.id,x,z,value:value*(1+.15*this.tier('magnet'))});}
  hurt(amount) {
    const p=this.player;if(this.practice||p.invuln>0||this.state!=='playing')return;
    p.hp=Math.max(0,p.hp-amount);this.damageTaken+=amount;p.invuln=.8;this.emit('damage',{amount});
    if(p.hp<=0){this.state='lost';this.emit('end',{win:false});}
  }
  offerUpgrade() {
    if(this.state!=='playing')return;
    const pool=UPGRADES.filter(u=>this.tier(u.id)<(u.id==='multi'||u.id==='drone'?3:4));
    if(!pool.length){this.player.hp=Math.min(this.player.maxHp,this.player.hp+30);return;}
    this.state='upgrade';this.choices=[];while(this.choices.length<3&&pool.length){this.choices.push(pool.splice(Math.floor(this.random()*pool.length),1)[0]);}
    this.emit('upgrade',{choices:this.choices});
  }
  choose(id) {
    if(this.state!=='upgrade'||!this.choices.some(c=>c.id===id))return false;
    this.upgrades[id]=this.tier(id)+1;
    if(id==='repair'){this.player.maxHp+=20;this.player.hp=Math.min(this.player.maxHp,this.player.hp+40);}
    this.state='playing';this.choices=[];this.player.invuln=Math.max(this.player.invuln,.9);this.emit('chosen',{id});return true;
  }
  tick(dt,input={x:0,z:0}) {
    if(this.state!=='playing')return;
    dt=clamp(dt,0,.05);this.time+=dt;const p=this.player;
    p.invuln=Math.max(0,p.invuln-dt);p.dashCd=Math.max(0,p.dashCd-dt);p.pulseCd=Math.max(0,p.pulseCd-dt);
    p.hp=Math.min(p.maxHp,p.hp+this.tier('repair')*.35*dt);
    let ix=input.x||0,iz=input.z||0,n=Math.hypot(ix,iz);if(n>1){ix/=n;iz/=n;}
    if(p.dashTime>0){p.dashTime-=dt;ix=p.dashX;iz=p.dashZ;}
    const speed=p.dashTime>0?29:this.speed;
    p.x=clamp(p.x+ix*speed*dt,-BOUNDS.x+.75,BOUNDS.x-.75);p.z=clamp(p.z+iz*speed*dt,-BOUNDS.z+.75,BOUNDS.z-.75);
    this.shotCd-=dt;if(this.shotCd<=0){if(this.fire(p.x,p.z))this.shotCd=.42/Math.pow(1.22,this.tier('rapid'));else this.shotCd=.1;}
    if(this.tier('drone')){this.droneCd-=dt;if(this.droneCd<=0){for(let i=0;i<this.tier('drone');i++){const a=this.time*1.6+i*2.4;this.fire(p.x+Math.cos(a)*2,p.z+Math.sin(a)*2,this.damage*.7,true);}this.droneCd=.8;}}
    this.spawnCd-=dt;if(!this.practice&&this.spawnCd<=0&&this.time<180&&this.enemies.length<85){
      const r=this.random();this.spawn(this.time>60&&r<.16?'tank':this.time>40&&r<.34?'shooter':this.time>15&&r<.58?'runner':'basic');
      this.spawnCd=Math.max(.24,1.1-this.time*.0048);}
    if(!this.practice&&this.time>=150&&!this.bossSpawned){this.bossSpawned=true;this.spawn('boss');this.emit('boss');}
    this.orbitCd-=dt;const doOrbit=this.orbitCd<=0;if(doOrbit)this.orbitCd=.28;
    for(const e of this.enemies){
      if(e.dead)continue;e.age+=dt;e.hit=Math.max(0,e.hit-dt);
      const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz)||.01;
      let factor=1;if(e.type==='shooter'&&d<9)factor=d<7?-.55:0;
      e.x+=dx/d*e.speed*dt*factor;e.z+=dz/d*e.speed*dt*factor;
      e.x=clamp(e.x,-BOUNDS.x,BOUNDS.x);e.z=clamp(e.z,-BOUNDS.z,BOUNDS.z);
      if(d<e.r+.58)this.hurt(e.damage);
      if(this.state!=='playing')return;
      if((e.type==='shooter'||e.type==='boss')&&(e.shotCd-=dt)<=0){
        e.shotCd=e.type==='boss'?1.55:2.6;
        if(e.type==='boss'){for(let i=0;i<12;i++){const a=i/12*Math.PI*2+e.age*.2;this.hostile.push({id:++this.id,x:e.x,z:e.z,dx:Math.sin(a)*6,dz:Math.cos(a)*6,life:7});}}
        else this.hostile.push({id:++this.id,x:e.x,z:e.z,dx:dx/d*7,dz:dz/d*7,life:6});
        this.emit('enemyShoot',{x:e.x,z:e.z});
      }
      if(doOrbit&&this.tier('orbit'))for(let i=0;i<this.tier('orbit');i++){const a=this.time*2.8+i/this.tier('orbit')*Math.PI*2;if(Math.hypot(e.x-p.x-Math.cos(a)*3,e.z-p.z-Math.sin(a)*3)<e.r+.9)this.hit(e,16*(1+this.tier('power')*.2));}
    }
    // Spatial separation keeps the crowd readable without an all-pairs pass.
    const cells=new Map();for(const e of this.enemies){if(e.dead)continue;const cx=Math.floor(e.x/2),cz=Math.floor(e.z/2);for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)for(const o of cells.get(`${x},${z}`)||[]){const dx=e.x-o.x,dz=e.z-o.z,d=Math.hypot(dx,dz),min=(e.r+o.r)*.8;if(d>0&&d<min){const push=(min-d)*.5;e.x+=dx/d*push;e.z+=dz/d*push;o.x-=dx/d*push;o.z-=dz/d*push;}}const key=`${cx},${cz}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(e);}
    for(const b of this.bullets){b.life-=dt;const ox=b.x,oz=b.z;b.x+=b.dx*dt;b.z+=b.dz*dt;
      for(const e of this.enemies){if(e.dead||b.hits.has(e.id))continue;const vx=b.x-ox,vz=b.z-oz,t=clamp(((e.x-ox)*vx+(e.z-oz)*vz)/(vx*vx+vz*vz||1),0,1);if(Math.hypot(e.x-ox-vx*t,e.z-oz-vz*t)<e.r+.2){b.hits.add(e.id);this.hit(e,b.damage);if(b.pierce--<=0){b.life=0;break;}}}}
    for(const b of this.hostile){b.life-=dt;b.x+=b.dx*dt;b.z+=b.dz*dt;if(dist(b,p)<.7){this.hurt(12);b.life=0;if(this.state!=='playing')return;}}
    // Phone viewports can hide the enemy's death position. Rewards always return
    // to the player, so an offscreen kill cannot strand progression offscreen.
    for(const d of this.drops){
      d.age=(d.age||0)+dt;
      if(d.age>.22){const pull=Math.min(1,dt*8*(1+.25*this.tier('magnet')));d.x+=(p.x-d.x)*pull;d.z+=(p.z-d.z)*pull;}
      if(dist(d,p)<.8){
        if(d.heal){p.hp=Math.min(p.maxHp,p.hp+15);this.emit('heal');}else this.xp+=d.value;
        d.collected=true;this.emit('collect',{kind:d.heal?'health':'energy',value:d.heal?15:d.value,x:p.x,z:p.z});
      }
    }
    this.enemies=this.enemies.filter(e=>!e.dead);this.bullets=this.bullets.filter(b=>b.life>0);this.hostile=this.hostile.filter(b=>b.life>0&&Math.abs(b.x)<23&&Math.abs(b.z)<19);this.drops=this.drops.filter(d=>!d.collected);
    if(!this.practice&&this.state==='playing'&&this.time>=180&&this.bossDead){this.state='won';this.emit('end',{win:true});return;}
    if(!this.practice&&this.state==='playing'&&this.xp>=this.xpNeed){this.xp-=this.xpNeed;this.level++;this.xpNeed=Math.round(7+this.level*2.5);this.offerUpgrade();}
  }
}
