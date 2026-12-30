// The projects, as real objects: a curved display, a phone and the Markode line threaded around them.
// One renderer draws every scene, then copies it to the canvas that asked for it.
import * as T from './vendor/three.module.min.js';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
const W=3.6,H=W*815/1449,BEND=.05,PW=.68,PH=PW*897/485;
let gl,sc,cam,sets=[],views=[],raf=0,dark=true,px=0,py=0,bw=0,bh=0,loaders=new T.TextureLoader();

/* a rounded slab, bent like a curved screen */
function slab(w,h,r,d,bend){
  const xs=[],n=9;for(let i=0;i<=n;i++)xs.push([-w/2+r-r*Math.cos(i/n*Math.PI/2),h/2-r+r*Math.sin(i/n*Math.PI/2)]);
  for(let i=1;i<28;i++)xs.push([-w/2+r+(w-2*r)*i/28,h/2]);
  for(let i=n;i>=0;i--)xs.push([w/2-r+r*Math.cos(i/n*Math.PI/2),h/2-r+r*Math.sin(i/n*Math.PI/2)]);
  const P=[],N=[],U=[],I=[],z=x=>bend*x*x,put=(x,y,k,nx,ny,nz)=>{P.push(x,y,z(x)+k);N.push(nx,ny,nz);U.push((x+w/2)/w,(y+h/2)/h);return P.length/3-1};
  const face=(k,f)=>{const a=[];for(const[x,y]of xs){const s=-2*bend*x*f,l=Math.hypot(s,1);a.push([put(x,y,k,s/l,0,f/l),put(x,-y,k,s/l,0,f/l)])}for(let i=0;i<a.length-1;i++){const[p,q]=a[i],[u,v]=a[i+1];f>0?I.push(p,q,v,p,v,u):I.push(p,v,q,p,u,v)}};
  face(0,1);if(d){face(-d,-1);
    const ring=[...xs,...xs.slice().reverse().map(([x,y])=>[x,-y])],L=ring.length;
    for(let i=0;i<L;i++){const a=ring[i],b=ring[(i+1)%L];let nx=b[1]-a[1],ny=a[0]-b[0];const l=Math.hypot(nx,ny);if(l<1e-6)continue;nx=-nx/l;ny=-ny/l;const q=[put(a[0],a[1],0,nx,ny,0),put(b[0],b[1],0,nx,ny,0),put(a[0],a[1],-d,nx,ny,0),put(b[0],b[1],-d,nx,ny,0)];I.push(q[0],q[1],q[2],q[1],q[3],q[2])}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);return g}
const ramp=()=>{const c=document.createElement('canvas');c.width=4;c.height=128;const x=c.getContext('2d'),g=x.createLinearGradient(0,128,0,0);g.addColorStop(0,'#fff');g.addColorStop(.55,'#000');x.fillStyle=g;x.fillRect(0,0,4,128);return new T.CanvasTexture(c)};
let G,M;
function device(w,h,r,d,bend,edge,tex,geo){
  const o=new T.Group(),body=new T.Mesh(geo.body,M.metal),bez=new T.Mesh(geo.front,M.bezel),scr=new T.Mesh(geo.screen,new T.MeshBasicMaterial({map:tex,toneMapped:false,transparent:true})),glass=new T.Mesh(geo.screen,M.glass);
  bez.position.z=.004;scr.position.z=.01;glass.position.z=.016;o.add(body,bez,scr,glass);
  const m=new T.Mesh(geo.screen,new T.MeshBasicMaterial({map:tex,alphaMap:G.ramp,toneMapped:false,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide}));m.scale.y=-1;m.position.y=-h-.16;o.add(m);o.userData={scr,mir:m};return o}
function init(){
  gl=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});gl.setClearColor(0,0);gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.05;gl.setPixelRatio(1);
  sc=new T.Scene();cam=new T.PerspectiveCamera(30,1,.1,60);sc.environment=new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(),.03).texture;
  const key=new T.DirectionalLight(0xfff1dd,2.4);key.position.set(4,6,7);const rim=new T.DirectionalLight(0x9fe8dc,2.4);rim.position.set(-7,1,-4);sc.add(key,rim);
  M={metal:new T.MeshPhysicalMaterial({color:0x8fa3ad,metalness:.95,roughness:.28,clearcoat:.6,clearcoatRoughness:.2}),bezel:new T.MeshPhysicalMaterial({color:0x050d16,roughness:.35,clearcoat:1,clearcoatRoughness:.08}),
    glass:new T.MeshPhysicalMaterial({color:0,roughness:.06,metalness:0,transparent:true,opacity:.34,blending:T.AdditiveBlending,depthWrite:false,envMapIntensity:.55}),line:new T.MeshPhysicalMaterial({vertexColors:true,roughness:.24,metalness:.05,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:.75}),dot:new T.MeshPhysicalMaterial({color:0x149a80,roughness:.2,clearcoat:.8,envMapIntensity:.5})};
  M.line2=M.line.clone();M.line2.vertexColors=false;
  G={ramp:ramp(),d:{body:slab(W,H,.12,.11,BEND),front:slab(W-.012,H-.012,.115,0,BEND),screen:slab(W-.1,H-.1,.075,0,BEND)},p:{body:slab(PW,PH,.11,.075,0),front:slab(PW-.01,PH-.01,.105,0,0),screen:slab(PW-.05,PH-.05,.085,0,0)}};
  const c=new T.CatmullRomCurve3([[-1.15,-1.62,.95],[-2.15,-1.5,.75],[-2.45,-.7,-.1],[-1.9,.3,-.75],[-.7,.95,-.85],[.55,1.45,-.6],[1.35,1.95,-.15],[2.05,1.75,.1],[2.35,.95,-.15],[2.4,.1,-.35]].map(p=>new T.Vector3(...p)));
  G.line=new T.TubeGeometry(c,190,.115,18);G.cap=new T.SphereGeometry(.115,24,16);G.ball=new T.SphereGeometry(.17,32,20);G.a=c.getPoint(0);G.b=c.getPoint(1);
  addEventListener('pointermove',e=>{px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1},{passive:true})}
const A=new T.Color(),B=new T.Color(),C=new T.Color();
function paint(){A.set(dark?0xEDF3E6:0x14314e);B.set(dark?0x43B7A4:0x1a8487);const n=G.line.attributes.position.count,a=new Float32Array(n*3),r=19;for(let i=0;i<n;i++){C.copy(A).lerp(B,Math.floor(i/r)/190);a.set([C.r,C.g,C.b],i*3)}G.line.setAttribute('color',new T.BufferAttribute(a,3));M.line2&&M.line2.color.copy(A);M.metal.color.set(dark?0x8fa3ad:0xb9c6c4)}
function set(k){
  if(sets[k])return sets[k];const g=new T.Group(),load=f=>{const t=loaders.load(`img/${f}.webp`,()=>{views.forEach(v=>v.dirty=true)});t.colorSpace=T.SRGBColorSpace;t.anisotropy=gl.capabilities.getMaxAnisotropy();return t};
  const d=device(W,H,.12,.11,BEND,.05,load(k+'-1'),G.d),p=device(PW,PH,.11,.07,0,.03,load(k+'-m'),G.p),l=new T.Group();
  p.userData.mir.position.y=-PH-.16+.0;l.add(new T.Mesh(G.line,M.line),new T.Mesh(G.cap,M.line2),new T.Mesh(G.ball,M.dot));l.children[1].position.copy(G.a);l.children[2].position.copy(G.b).add(new T.Vector3(.02,-.36,0));
  g.add(d,p,l);g.userData={d,p,l};sc.add(g);return sets[k]=g}
/* put one project in place. side: 1 phone on the right, -1 on the left */
function place(g,side,x,y,z,ry,rx,s,t,i){
  const {d,p,l}=g.userData;g.visible=true;g.position.set(x,y,z);g.rotation.set(rx,ry,0);g.scale.setScalar(s);
  d.position.set(0,Math.sin(t*.8+i)*.03,0);p.position.set(side*(W/2-.12),-.42+Math.sin(t*.8+i+1.3)*.05,.62);p.rotation.y=-side*.2;l.scale.x=side}
function draw(v,ms){
  const t=v.still?0:ms/1000,w=v.w,h=v.h,k=v.still||!v.live?1:.09;cam.aspect=w/h;const tall=w/h<1;cam.position.set(0,.25,v.names?(tall?13.6*Math.max(1,.62/(w/h)):9.6):Math.max(9.9,11.4/(w/h)));cam.lookAt(0,tall?-.1:-.05,0);cam.updateProjectionMatrix();
  for(const n in sets)sets[n].visible=false;
  v.tx+=(px-v.tx)*k;v.ty+=(py-v.ty)*k;
  if(v.names){
    v.p+=(v.to-v.p)*(v.still||!v.live?1:.12);const a=v.dir;
    v.names.forEach((n,i)=>{const e=i-v.p,up=!tall&&e<0?e*e*2.2-e*3.4:0;if(Math.abs(e)>1.75||up>5.2)return;const th=e*.72,R=6.4,near=Math.max(0,1-Math.abs(e));
      place(set(n),a,(tall?0:1.5*a)+(up?0:Math.sin(th)*R*a*(tall?1.05:1)),(tall?.95:-.02)-Math.abs(e)*.1+up,up?e*1.2:Math.cos(th)*R-R-Math.abs(e)*1.3,-(up?0:th*.9*a)-(tall?.2:.3)*a*near+v.tx*.16,.03+v.ty*.07-up*.09,tall?1.02:.97,t,i)})
  }else{
    v.spin*=v.held?1:v.still?0:.94;if(!v.held)v.yaw+=(0-v.yaw)*.05;
    const b=v.c.getBoundingClientRect(),q=Math.max(-1,Math.min(1,(b.top+b.height/2-innerHeight/2)/innerHeight));
    v.q+=(q-v.q)*(v.still||!v.live?1:.14);place(set(v.name),v.dir,v.big?0:-.1*v.dir,-.2,0,(v.big?-.24:-.36)*v.dir+v.q*.42*v.dir+v.tx*.14+v.yaw,.03+v.q*.16+v.ty*.06,v.big?1.14:1.1,t,0)}
  v.live=true;
  if(w>bw||h>bh){bw=Math.max(bw,w);bh=Math.max(bh,h);gl.setSize(bw,bh,false)}
  gl.setViewport(0,0,w,h);gl.setScissor(0,0,w,h);gl.setScissorTest(true);gl.clear();gl.render(sc,cam);
  v.x.clearRect(0,0,w,h);v.x.drawImage(gl.domElement,0,bh-h,w,h,0,0,w,h)}
/* on a slow graphics chip, draw fewer pixels instead of dropping frames */
let qual=1,last=0,sum=0,cnt=0;
function pace(ms){const d=ms-last;last=ms;if(d>200||d<=0)return;sum+=d;if(++cnt<24)return;const a=sum/cnt;sum=cnt=0;if(a>21&&qual>.5){qual=Math.max(.5,qual*(a>32?.72:.86));bw=bh=0;wake()}}
function fit(v){const d=devicePixelRatio||1,r=Math.max(Math.min(1,d),qual*Math.min(d,innerWidth<700?2:1.5)),w=Math.round(v.c.clientWidth*r),h=Math.round(v.c.clientHeight*r);if(w&&h&&(w!==v.w||h!==v.h)){v.w=v.c.width=w;v.h=v.c.height=h;v.dirty=true}}
function loop(ms){raf=0;views=views.filter(v=>v.c.isConnected);if(!views.length)return;raf=requestAnimationFrame(loop);if(document.hidden)return;if(views.some(v=>v.on&&!v.still))pace(ms);else last=0;
  for(const v of views){if(!v.on)continue;fit(v);if(!v.w||v.still&&!v.dirty)continue;v.dirty=false;draw(v,ms)}}
/* canvases: [{c, name | names, dir, big}] */
export function mount(list,o){
  if(!gl)init();dark=o.dark;paint();views=[];
  const io=new IntersectionObserver(es=>es.forEach(e=>{const v=views.find(v=>v.c===e.target);if(v){v.on=e.isIntersecting;v.dirty=true}}),{rootMargin:'2% 0px'});
  for(const l of list){const v={...l,x:l.c.getContext('2d'),still:o.still,w:0,h:0,p:0,to:0,q:0,tx:0,ty:0,yaw:0,spin:0,on:false,dirty:true};views.push(v);io.observe(v.c);
    if(v.big){let sx=0,y0=0;v.c.addEventListener('pointerdown',e=>{v.held=true;sx=e.clientX;y0=v.yaw;v.c.setPointerCapture(e.pointerId)});v.c.addEventListener('pointermove',e=>{if(v.held){v.yaw=Math.max(-1.15,Math.min(1.15,y0+(e.clientX-sx)/260));v.dirty=true}});for(const n of['pointerup','pointercancel'])v.c.addEventListener(n,()=>{v.held=false;v.dirty=true})}}
  if(!raf)raf=requestAnimationFrame(loop);
  return views}
export const wake=()=>views.forEach(v=>v.dirty=true);
