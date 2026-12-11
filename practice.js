import {Run,BOUNDS,UPGRADES} from './core.js?v=20261211-2';

export const LESSONS=[
  {title:'זו הדמות שלכם',copy:'גררו את עיגול התנועה שמשמאל כדי לזוז על הגג.',desktop:'זוזו בעזרת החצים או WASD. הדמות הבהירה המסומנת ״אתם״ היא שלכם.'},
  {title:'הנשק יורה לבד',copy:'הרובוט הוורוד הוא אויב. שימו לב: הדמות מכוונת ויורה עליו לבד. לא צריך ללחוץ כדי לירות.'},
  {title:'האנרגיה מגיעה אליכם',copy:'הגביש הסגול עף אליכם לבד וממלא את מד השדרוג. אין צורך לרדוף אחריו. בתרגול מספיק גביש אחד.'},
  {title:'בוחרים שדרוג',copy:'כשמד האנרגיה מתמלא, המשחק עוצר. בחרו כרטיס שדרוג אחד.'},
  {title:'זינוק דרך סכנה',copy:'לחצו על ״זינוק״ מימין. זו קפיצה מהירה בכיוון התנועה, עם הגנה קצרה.',desktop:'לחצו רווח לזינוק בכיוון התנועה, עם הגנה קצרה.'},
  {title:'הדף כשמקיפים אתכם',copy:'לחצו על ״הדף״ מימין. הפעימה פוגעת ברובוטים הקרובים ומרחיקה אותם.',desktop:'לחצו E לפעימת הדף שפוגעת ברובוטים הקרובים ומרחיקה אותם.'}
];

export class Practice {
  constructor({onEvent=()=>{},onStep=()=>{}}={}){
    this.step=0;this.pending=null;this.onStep=onStep;this.origin={x:0,z:2};
    this.run=new Run({practice:true,onEvent:e=>{
      if(e.type==='kill'&&this.step===1)this.pending=2;
      if(e.type==='chosen'&&this.step===3)this.pending=4;
      if(e.type==='dash'&&this.step===4)this.pending=5;
      if(e.type==='pulse'&&this.step===5)this.pending=6;
      onEvent(e);
    }});
    this.run.shotCd=999;this.run.player.invuln=0;this.run.xpNeed=1;
  }
  begin(){this.onStep(0);}
  enter(step){
    this.step=step;this.pending=null;const r=this.run,p=r.player;
    if(step===1){const e=r.spawn('basic');e.x=Math.max(-BOUNDS.x+2,Math.min(BOUNDS.x-2,p.x+4));e.z=p.z-3;e.hp=55;e.maxHp=55;e.speed=0;r.shotCd=.2;}
    if(step===2)r.shotCd=999;
    if(step===3){r.xp-=r.xpNeed;r.xpNeed=7;r.level=2;r.state='upgrade';r.choices=UPGRADES.filter(u=>['power','rapid','orbit'].includes(u.id));r.emit('upgrade',{choices:r.choices});}
    if(step===4){r.player.dashCd=0;r.shotCd=999;}
    if(step===5){r.player.pulseCd=0;for(let i=0;i<3;i++){const e=r.spawn('basic'),a=i/3*Math.PI*2;e.x=p.x+Math.cos(a)*2.5;e.z=p.z+Math.sin(a)*2.5;e.speed=0;e.hp=200;}}
    if(step===6)r.state='complete';
    this.onStep(step);
  }
  tick(dt,input){
    if(this.run.state!=='playing')return;
    this.run.tick(dt,input);
    if(this.pending!==null){if(this.pending===5&&this.run.player.dashTime>0)return;this.enter(this.pending);return;}
    if(this.step===0&&Math.hypot(this.run.player.x-this.origin.x,this.run.player.z-this.origin.z)>2)this.enter(1);
    else if(this.step===2&&this.run.xp>0)this.enter(3);
  }
}
