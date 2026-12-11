import * as T from './vendor/three.module.js';
const TAU=Math.PI*2;
const rand=(a,b)=>a+Math.random()*(b-a);
export class World {
  constructor(canvas){
    this.canvas=canvas;this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;this.mobile=matchMedia('(pointer:coarse)').matches;
    this.renderer=new T.WebGLRenderer({canvas,antialias:!this.mobile,powerPreference:'high-performance',alpha:false});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.mobile?1.35:1.6));
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.scene=new T.Scene();this.scene.background=new T.Color('#070d20');this.scene.fog=new T.FogExp2('#070d20',.013);
    this.camera=new T.OrthographicCamera(-30,30,22,-22,.1,250);
    this.scene.add(new T.HemisphereLight(0x88bbff,0x243955,3));
    const light=new T.DirectionalLight(0xbcdfff,4);light.position.set(-15,25,15);this.scene.add(light);
    const pink=new T.DirectionalLight(0xff3686,1.3);pink.position.set(15,8,-20);this.scene.add(pink);
    this.materials={};this.geos={box:new T.BoxGeometry(1,1,1),sphere:new T.IcosahedronGeometry(1,1),diamond:new T.OctahedronGeometry(1),cylinder:new T.CylinderGeometry(1,1,1,10),ring:new T.TorusGeometry(1,.025,5,48)};
    this.metal=this.mat('#35465d');this.dark=this.mat('#152133');this.white=this.mat('#d4e9ed');this.cyan=this.glow('#64ffe4',2.2);this.pink=this.glow('#ff3f84',2);this.orange=this.glow('#ffb35d',1.5);this.violet=this.glow('#ad7dff',1.8);
    this.makeCity();this.makeArena();this.player=this.makePlayer();this.scene.add(this.player);this.enemyMeshes=new Map();
    this.player.scale.setScalar(1.12);
    this.shield=this.ring(0,.12,0,1.12,this.cyan);this.shield.visible=false;
    this.makeParticles();this.makeRain();this.dummy=new T.Object3D();
    this.bulletMesh=this.instances(this.geos.box,this.cyan,300);this.hostileMesh=this.instances(this.geos.sphere,this.pink,450);this.dropMesh=this.instances(this.geos.diamond,this.violet,500);this.healMesh=this.instances(this.geos.diamond,this.glow('#64ff92',2),80);
    this.orbits=[];this.drones=[];this.pulses=[];this.shake=0;this.time=0;
    this.attract=new T.Group();for(let i=0;i<7;i++){const e=this.makeEnemy({type:i===0?'tank':i%3===0?'shooter':'basic'});this.scene.remove(e);e.position.set(11+Math.cos(i/7*TAU)*6,0,2+Math.sin(i/7*TAU)*6);e.rotation.y=Math.atan2(10-e.position.x,2-e.position.z);this.attract.add(e);}this.scene.add(this.attract);
    this.makePost();this.resize();addEventListener('resize',()=>this.resize());
  }
  mat(color){return new T.MeshStandardMaterial({color,roughness:.48,metalness:.25});}
  glow(color,power=1){return new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:power,roughness:.3,metalness:.3});}
  mesh(geo,mat,x,y,z,sx=1,sy=1,sz=1,parent=this.scene){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;}
  box(x,y,z,sx,sy,sz,mat=this.metal,parent=this.scene){return this.mesh(this.geos.box,mat,x,y,z,sx,sy,sz,parent);}
  ring(x,y,z,r,mat,parent=this.scene){const m=this.mesh(this.geos.ring,mat,x,y,z,r,r,r,parent);m.rotation.x=Math.PI/2;return m;}
  instances(geo,mat,max){const m=new T.InstancedMesh(geo,mat,max);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;this.scene.add(m);return m;}
  makeCity(){
    const buildings=[],windows=[],trims=[];
    for(let i=0;i<110;i++){
      let x=rand(-80,80),z=rand(-65,42);if(Math.abs(x)<25&&Math.abs(z)<22){x=(x>0?1:-1)*rand(28,55);}
      const w=rand(3,7),d=rand(3,7),h=rand(4,25),base=-17;
      buildings.push([x,base+h/2,z,w,h,d]);
      for(let row=0;row<h/1.4;row++)for(let col=0;col<Math.floor(w/.9);col++)if(Math.random()>.35)windows.push([x-w/2+.6+col*.9,base+.8+row*1.4,z+d/2+.015,.28,.6,.03,Math.random()>.72]);
      if(i%3===0){trims.push([x,base+h+.05,z+d/2,w+.05,.08,.07,i%2===0]);trims.push([x+w/2,base+h+.05,z,.07,.08,d+.05,i%2===0]);}
    }
    const matrix=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),s=new T.Vector3();
    const make=(items,mat)=>{const m=new T.InstancedMesh(this.geos.box,mat,items.length);items.forEach((a,i)=>{p.set(a[0],a[1],a[2]);s.set(a[3],a[4],a[5]);matrix.compose(p,q,s);m.setMatrixAt(i,matrix);});this.scene.add(m);return m;};
    make(buildings,this.mat('#10182c'));make(windows.filter(a=>!a[6]),this.glow('#174c64',.5));make(windows.filter(a=>a[6]),this.glow('#8d426a',.5));make(trims.filter(a=>a[6]),this.glow('#1ea1b8',1));make(trims.filter(a=>!a[6]),this.glow('#b34899',1));
    this.box(0,-13,0,210,.5,160,this.mat('#060b17'));
    // A moon and layered skyline remain visible beyond the roof.
    const moon=this.mesh(new T.CircleGeometry(7,64),new T.MeshBasicMaterial({color:0x8392c7}),-33,26,-65);moon.rotation.x=-.1;
    const halo=this.mesh(new T.RingGeometry(7.3,7.35,64),new T.MeshBasicMaterial({color:0x53699a,side:T.DoubleSide}),-33,26,-65.1);halo.rotation.x=-.1;
    this.traffic=[];for(let i=0;i<14;i++){const car=this.box(rand(-75,75),rand(-9,-4),i%2?-29:29,1.4,.09,.16,i%2?this.cyan:this.pink);this.traffic.push(car);}
  }
  label(text,color='#70fbe7',w=1024,h=160){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.fillStyle='#07111d';ctx.fillRect(0,0,w,h);ctx.strokeStyle=color;ctx.lineWidth=3;ctx.strokeRect(5,5,w-10,h-10);ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`900 ${h*.53}px Arial`;ctx.fillText(text,w/2,h/2);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshBasicMaterial({map:t,side:T.DoubleSide});}
  makeArena(){
    this.arena=new T.Group();this.scene.add(this.arena);
    this.box(0,-.7,0,43,1.2,35,this.mat('#102235'));
    this.box(0,-.07,0,42,.2,34,this.mat('#304457'));
    const floorLine=this.glow('#1c4960',.28);
    for(let x=-20;x<=20;x+=2)this.box(x,.045,0,.018,.008,32,floorLine);
    for(let z=-16;z<=16;z+=2)this.box(0,.046,z,40,.008,.018,floorLine);
    for(const z of [-16.6,16.6]){this.box(0,.12,z,42,.12,.15,this.cyan);this.box(0,.4,z,42,.13,.12,this.dark);for(let x=-20;x<=20;x+=4)this.box(x,.2,z,.18,.7,.18,this.metal);}
    for(const x of [-20.6,20.6]){this.box(x,.12,0,.15,.12,33,this.pink);this.box(x,.4,0,.12,.13,33,this.dark);for(let z=-16;z<=16;z+=4)this.box(x,.2,z,.18,.7,.18,this.metal);}
    this.ring(0,.07,0,5.8,this.glow('#287b8a',.4));this.ring(0,.08,0,5.3,this.glow('#22505b',.2));this.ring(0,.09,0,1.4,this.glow('#285663',.25));
    this.box(0,.07,0,3.7,.025,.12,floorLine);this.box(0,.071,0,.12,.025,3.7,floorLine);
    for(let i=0;i<8;i++){const a=i/8*TAU;const m=this.box(Math.cos(a)*5.8,.08,Math.sin(a)*5.8,.16,.025,.6,this.cyan);m.rotation.y=-a;}
    const puddle=new T.MeshStandardMaterial({color:'#527087',metalness:.2,roughness:.25,transparent:true,opacity:.2,depthWrite:false});
    for(let i=0;i<18;i++){const m=this.mesh(new T.CircleGeometry(rand(.5,2.5),20),puddle,rand(-19,19),.057,rand(-15,15),1,rand(.25,.65),1);m.rotation.x=-Math.PI/2;}
    for(let i=0;i<12;i++){const x=i%2?-19:19,z=-14+Math.floor(i/2)*5.4;this.box(x,.3,z,1.3,.5,1.3,this.dark);this.box(x,.56,z,1.4,.07,1.4,this.metal);for(let j=0;j<4;j++)this.box(x-.42+j*.28,.6,z,.08,.035,1,this.glow('#344c65',.1));}
    for(const x of [-15,15]){
      this.box(x,1.2,-17,3.3,2.4,1.3,this.dark);this.box(x,2.45,-17,3.5,.12,1.5,this.pink);
      const sign=this.mesh(new T.PlaneGeometry(9,1.4),this.label(x<0?'NO SIGNAL':'HUMAN RESOURCES',x<0?'#70fbe7':'#ff5185'),x,3.5,-17);sign.rotation.x=-.12;
    }
    this.floorTag=this.mesh(new T.PlaneGeometry(8,1.25),this.label('SECTOR 07 / EXTRACTION','#426475'),0,.063,9);this.floorTag.rotation.x=-Math.PI/2;
    // Warm landing lights contrast with the cold arena floor.
    for(let x=-18;x<=18;x+=3){this.box(x,.1,-15.7,.7,.04,.13,this.orange);this.box(x,.1,15.7,.7,.04,.13,this.orange);}
    this.extraction=this.ring(0,.1,0,6.2,this.cyan);this.extraction.visible=false;
  }
  makePlayer(){
    const g=new T.Group();
    this.box(0,.85,0,.68,.85,.48,this.white,g);this.box(0,1.4,0,.52,.43,.48,this.dark,g);this.box(0,1.44,.25,.48,.13,.07,this.cyan,g);
    this.box(-.5,.9,0,.26,.6,.3,this.metal,g);this.box(.5,.9,0,.26,.6,.3,this.white,g);
    this.box(.49,.84,.38,.22,.23,.85,this.dark,g);this.box(.49,.84,.79,.13,.13,.13,this.cyan,g);
    this.playerLegs=[this.box(-.21,.28,0,.25,.53,.29,this.dark,g),this.box(.21,.28,0,.25,.53,.29,this.dark,g)];
    this.box(0,.95,-.3,.45,.55,.22,this.metal,g);this.box(0,.95,-.43,.25,.35,.07,this.cyan,g);
    this.ring(0,.08,0,.8,this.cyan,g);this.mesh(new T.CylinderGeometry(.72,.72,.03,20),new T.MeshBasicMaterial({color:0x030811,transparent:true,opacity:.7}),0,.055,0,1,1,1,g);
    return g;
  }
  makeEnemy(e){
    const g=new T.Group(),boss=e.type==='boss',tank=e.type==='tank',runner=e.type==='runner',shooter=e.type==='shooter';
    const mat=shooter?this.violet:tank?this.orange:this.pink;
    this.box(0,.75,0,.82,.65,.65,this.metal,g);this.box(0,1.23,0,.62,.33,.5,this.dark,g);this.box(0,1.23,.27,.48,.1,.08,mat,g);
    this.box(0,.75,.34,.3,.32,.05,mat,g);
    if(runner){this.mesh(this.geos.sphere,this.dark,-.5,.35,0,.25,.3,.55,g);this.mesh(this.geos.sphere,this.dark,.5,.35,0,.25,.3,.55,g);g.scale.setScalar(.8);}
    else{this.box(-.32,.2,0,.25,.4,.45,this.dark,g);this.box(.32,.2,0,.25,.4,.45,this.dark,g);this.box(-.6,.74,0,.3,.6,.35,this.dark,g);this.box(.6,.74,0,.3,.6,.35,this.dark,g);}
    if(tank){g.scale.set(1.4,1.3,1.4);this.box(0,1.25,-.4,.8,.4,.3,this.orange,g);}
    if(shooter){this.ring(0,1.7,0,.6,this.violet,g);this.box(0,1.6,0,.16,.5,.16,this.violet,g);}
    if(boss){g.scale.setScalar(2.4);this.ring(0,1.6,0,.8,this.pink,g);this.box(-.85,1.05,0,.4,.8,.6,this.white,g);this.box(.85,1.05,0,.4,.8,.6,this.white,g);this.box(0,1.48,0,.7,.06,.6,this.orange,g);}
    this.scene.add(g);return g;
  }
  makeParticles(){this.particleData=[];this.maxParticles=1400;this.particlePositions=new Float32Array(this.maxParticles*3);this.particleColors=new Float32Array(this.maxParticles*3);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(this.particlePositions,3));geo.setAttribute('color',new T.BufferAttribute(this.particleColors,3));const c=document.createElement('canvas');c.width=c.height=32;const x=c.getContext('2d'),grad=x.createRadialGradient(16,16,0,16,16,16);grad.addColorStop(0,'white');grad.addColorStop(.25,'#ffffff');grad.addColorStop(1,'#ffffff00');x.fillStyle=grad;x.fillRect(0,0,32,32);this.particles=new T.Points(geo,new T.PointsMaterial({size:.32,map:new T.CanvasTexture(c),vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));this.particles.frustumCulled=false;this.scene.add(this.particles);}
  burst(x,z,color=0x65ffe3,count=16,power=1){const c=new T.Color(color);for(let i=0;i<count;i++){if(this.particleData.length>=this.maxParticles)break;this.particleData.push({x,y:rand(.3,1.2),z,dx:rand(-5,5)*power,dy:rand(2,7)*power,dz:rand(-5,5)*power,life:rand(.25,.65),max:.65,c});}}
  makeRain(){const count=this.mobile?220:550;this.rainPositions=new Float32Array(count*6);this.rainData=[];for(let i=0;i<count;i++)this.rainData.push({x:rand(-45,45),y:rand(0,35),z:rand(-40,25)});const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(this.rainPositions,3));this.rain=new T.LineSegments(g,new T.LineBasicMaterial({color:0x6193b2,transparent:true,opacity:.17,depthWrite:false}));this.scene.add(this.rain);}
  makePost(){
    this.target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});this.postScene=new T.Scene();this.postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
    this.postMat=new T.ShaderMaterial({uniforms:{image:{value:this.target.texture},resolution:{value:new T.Vector2(1,1)},time:{value:0}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
      uniform sampler2D image;uniform vec2 resolution;uniform float time;varying vec2 vUv;
      vec3 bright(vec2 p){vec3 c=texture2D(image,p).rgb;return max(c-vec3(.8),vec3(0.));}
      void main(){vec2 uv=vUv,px=1./resolution;vec3 c=texture2D(image,uv).rgb;vec3 glow=vec3(0.);
      for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 d=vec2(cos(a),sin(a));glow+=bright(uv+d*px*3.)*.055;glow+=bright(uv+d*px*8.)*.04;glow+=bright(uv+d*px*16.)*.027;}
      c+=glow*.9;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);float vig=1.-.3*pow(length(uv-.5)*1.3,2.);c*=vig;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`});this.postScene.add(new T.Mesh(new T.PlaneGeometry(2,2),this.postMat));
  }
  resize(){const w=innerWidth,h=innerHeight;this.renderer.setSize(w,h);const a=w/h,half=a<.8?19:16;this.camera.left=-half*a;this.camera.right=half*a;this.camera.top=half;this.camera.bottom=-half;this.camera.updateProjectionMatrix();this.target.setSize(Math.round(w*this.renderer.getPixelRatio()),Math.round(h*this.renderer.getPixelRatio()));this.postMat.uniforms.resolution.value.set(this.target.width,this.target.height);}
  project(x,z,y=0){const point=new T.Vector3(x,y,z).project(this.camera);return {x:(point.x+1)*innerWidth/2,y:(1-point.y)*innerHeight/2};}
  event(e){
    if(e.type==='collect')this.burst(e.x,e.z,e.kind==='health'?0x65ff98:0xba8aff,7,.3);
    if(e.type==='kill'){this.burst(e.x,e.z,e.enemyType==='tank'?0xffb35d:0xff5185,e.enemyType==='boss'?100:20,e.enemyType==='boss'?2:1);this.shake=Math.max(this.shake,e.enemyType==='boss'?.8:.07);}
    if(e.type==='hit')this.burst(e.x,e.z,e.color,3,.5);
    if(e.type==='dash')this.burst(e.x,e.z,0x70fbe7,25,.65);
    if(e.type==='damage')this.shake=.48;
    if(e.type==='pulse'){const ring=this.ring(e.x,.3,e.z,1,this.cyan);this.pulses.push({mesh:ring,age:0,max:e.r});this.shake=.35;this.burst(e.x,e.z,0x70fbe7,55,1.5);}
    if(e.type==='boss')this.shake=.6;
  }
  syncInstances(mesh,items,kind,t){const d=this.dummy;mesh.count=Math.min(items.length,mesh.instanceMatrix.count);for(let i=0;i<mesh.count;i++){const b=items[i];d.position.set(b.x,kind==='shot'?.8:kind==='enemy'?.7:.55+Math.sin(t*3+i)*.12);d.rotation.set(0,kind==='shot'?Math.atan2(b.dx,b.dz):t+i,0);if(kind==='shot')d.scale.set(.11,.11,.8);else if(kind==='enemy')d.scale.setScalar(.22);else d.scale.setScalar(b.heal?.46:.35);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);}mesh.instanceMatrix.needsUpdate=true;}
  render(dt,run,mode='menu',input={x:0,z:0}){
    this.time+=dt;const t=this.time,playing=mode==='playing',p=run?.player;
    const cx=p?p.x*(innerWidth/innerHeight<.8?.92:.38):4,cz=p?p.z*.3:0;
    const shake=this.reduced?0:this.shake;this.shake=Math.max(0,this.shake-dt*2);
    const position=new T.Vector3(cx+(Math.random()-.5)*shake,36,cz+29+(Math.random()-.5)*shake);
    this.camera.position.lerp(position,Math.min(1,dt*3));
    // Translate the camera without yawing the arena away from joystick directions.
    this.camera.lookAt(this.camera.position.x,0,this.camera.position.z-29);
    this.attract.visible=!p;
    if(!p){this.player.position.set(10,0,2);this.player.rotation.y=-.55+Math.sin(t*.3)*.25;}
    else{
      this.player.position.set(p.x,0,p.z);let target=null,best=Infinity;for(const e of run.enemies){const d=Math.hypot(e.x-p.x,e.z-p.z);if(d<best){best=d;target=e;}}
      const angle=target?Math.atan2(target.x-p.x,target.z-p.z):Math.atan2(input.x,input.z);if(target||input.x||input.z){let delta=angle-this.player.rotation.y;delta=Math.atan2(Math.sin(delta),Math.cos(delta));this.player.rotation.y+=delta*Math.min(1,dt*15);}
      // Keep the controlled character visible; a shield marks temporary immunity.
      this.player.visible=true;this.shield.visible=p.invuln>0;this.shield.position.set(p.x,.12,p.z);this.shield.scale.setScalar(1.12+(this.reduced?0:Math.sin(t*8)*.08));
      const move=Math.hypot(input.x,input.z)>.05;this.playerLegs.forEach((leg,i)=>leg.rotation.x=move?Math.sin(t*17+i*Math.PI)*.45:0);
      if(playing&&p.dashTime>0)this.burst(p.x,p.z,0x70fbe7,2,.3);
      const ids=new Set(run.enemies.map(e=>e.id));for(const [id,m]of this.enemyMeshes)if(!ids.has(id)){this.scene.remove(m);this.enemyMeshes.delete(id);}
      for(const e of run.enemies){let m=this.enemyMeshes.get(e.id);if(!m){m=this.makeEnemy(e);this.enemyMeshes.set(e.id,m);}m.position.set(e.x,e.type==='shooter'?.5+Math.sin(t*4+e.id)*.15:Math.sin(t*9+e.id)*.035,e.z);m.rotation.y=Math.atan2(p.x-e.x,p.z-e.z);if(e.hit>0)m.position.y+=.12;}
      this.syncInstances(this.bulletMesh,run.bullets,'shot',t);this.syncInstances(this.hostileMesh,run.hostile,'enemy',t);this.syncInstances(this.dropMesh,run.drops.filter(d=>!d.heal),'drop',t);this.syncInstances(this.healMesh,run.drops.filter(d=>d.heal),'drop',t);
      while(this.orbits.length<run.tier('orbit')){const m=this.mesh(this.geos.diamond,this.cyan,0,0,0,.25,.22,1);this.orbits.push(m);}this.orbits.forEach((m,i)=>{const a=run.time*2.8+i/run.tier('orbit')*TAU;m.position.set(p.x+Math.cos(a)*3,.75,p.z+Math.sin(a)*3);m.rotation.y=-a;});
      while(this.drones.length<run.tier('drone')){const g=new T.Group();this.box(0,0,0,.5,.2,.5,this.white,g);this.ring(0,.1,0,.6,this.cyan,g);this.scene.add(g);this.drones.push(g);}this.drones.forEach((m,i)=>{const a=run.time*1.6+i*2.4;m.position.set(p.x+Math.cos(a)*2,2+Math.sin(t*4)*.1,p.z+Math.sin(a)*2);m.rotation.y=t;});
      this.extraction.visible=run.bossDead;this.extraction.rotation.z=t;
    }
    this.particleData=this.particleData.filter(p=>p.life>0);this.particleData.forEach((p,i)=>{p.life-=dt;p.x+=p.dx*dt;p.y+=p.dy*dt;p.z+=p.dz*dt;p.dy-=15*dt;this.particlePositions.set([p.x,p.y,p.z],i*3);const fade=Math.max(0,p.life/p.max);this.particleColors.set([p.c.r*fade,p.c.g*fade,p.c.b*fade],i*3);});this.particles.geometry.setDrawRange(0,this.particleData.length);this.particles.geometry.attributes.position.needsUpdate=true;this.particles.geometry.attributes.color.needsUpdate=true;
    for(const pulse of this.pulses){pulse.age+=dt;const r=1+pulse.age*24;pulse.mesh.scale.setScalar(r);pulse.mesh.position.y=.1+pulse.age*.1;if(r>pulse.max+2)this.scene.remove(pulse.mesh);}this.pulses=this.pulses.filter(p=>1+p.age*24<=p.max+2);
    this.rainData.forEach((p,i)=>{if(!this.reduced){p.y-=dt*19;p.x-=dt*4;if(p.y<0){p.y=35;p.x=rand(-45,45);}}this.rainPositions.set([p.x,p.y,p.z,p.x-.12,p.y-.8,p.z],i*6);});this.rain.geometry.attributes.position.needsUpdate=true;
    this.traffic.forEach((m,i)=>{m.position.x+=(i%2?1:-1)*dt*8;if(Math.abs(m.position.x)>80)m.position.x*=-1;});
    this.postMat.uniforms.time.value=this.reduced?0:t;this.renderer.setRenderTarget(this.target);this.renderer.render(this.scene,this.camera);this.renderer.setRenderTarget(null);this.renderer.render(this.postScene,this.postCamera);
  }
  reset(){for(const m of this.enemyMeshes.values())this.scene.remove(m);this.enemyMeshes.clear();for(const m of [...this.orbits,...this.drones,...this.pulses.map(p=>p.mesh)])this.scene.remove(m);this.orbits=[];this.drones=[];this.pulses=[];this.particleData=[];for(const m of [this.bulletMesh,this.hostileMesh,this.dropMesh,this.healMesh])m.count=0;this.player.visible=true;this.shield.visible=false;this.extraction.visible=false;}
}
