export class Sound {
  constructor(){this.enabled=false;this.ctx=null;this.step=0;this.acc=0;this.danger=false;}
  async toggle(){
    if(!this.ctx){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;this.ctx=new Audio();this.master=this.ctx.createGain();this.master.gain.value=.22;this.master.connect(this.ctx.destination);}
    this.enabled=!this.enabled;if(this.enabled)await this.ctx.resume();else await this.ctx.suspend();return this.enabled;
  }
  tone(freq,length=.1,type='sine',gain=.12,slide=0,delay=0){
    if(!this.enabled||!this.ctx)return;const c=this.ctx,t=c.currentTime+delay,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq+slide),t+length);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.006);g.gain.exponentialRampToValueAtTime(.001,t+length);o.connect(g);g.connect(this.master);o.start(t);o.stop(t+length+.02);
  }
  fx(name){
    if(name==='shoot')this.tone(780,.055,'triangle',.08,-500);
    if(name==='kill')this.tone(160,.09,'sawtooth',.035,-100);
    if(name==='collect')this.tone(880,.07,'sine',.07,330);
    if(name==='damage'){this.tone(70,.21,'sawtooth',.3,-35);this.tone(47,.2,'square',.1);}
    if(name==='dash')this.tone(130,.16,'sawtooth',.07,700);
    if(name==='pulse'){this.tone(180,.6,'sine',.7,-150);this.tone(600,.4,'sawtooth',.06,-500);}
    if(name==='upgrade'||name==='chosen'||name==='heal'){[330,440,660,880].forEach((f,i)=>this.tone(f,.22,'sine',.12,0,i*.08));}
    if(name==='boss'){[65,69,62].forEach((f,i)=>this.tone(f,.8,'sawtooth',.14,0,i*.4));}
    if(name==='win'){[262,330,392,523,659].forEach((f,i)=>this.tone(f,.55,'triangle',.18,0,i*.14));}
  }
  tick(dt,playing){
    if(!playing||!this.enabled)return;this.acc+=dt;if(this.acc<.158)return;this.acc-=.158;const s=this.step++%32;
    if(s%4===0){this.tone(110,.17,'sine',.42,-80);this.tone(45,.15,'sine',.3);}
    if(s%8===4)this.tone(165,.08,'triangle',.12,-100);
    if(s%2===0)this.tone(3300,.025,'square',.018,-1200);
    const bass=[55,55,65.41,49][Math.floor(s/8)];if(s%2===0)this.tone(bass,.13,'sawtooth',.07);
    const notes=[220,330,440,523.25,440,330,261.63,392];if(s%2===1)this.tone(notes[Math.floor(s/2)%8]*(this.danger?2:1),.2,'triangle',.055);
  }
}
