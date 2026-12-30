// One continuous line. Every page and scroll position is a pose of the same line.
import * as T from './vendor/three.module.min.js';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
const N=230,R=14;
const arc=(cx,cy,r,a,b,n=18)=>Array.from({length:n+1},(_,i)=>{const t=(a+(b-a)*i/n)*Math.PI/180;return[cx+r*Math.cos(t),cy+r*Math.sin(t),0]});
const m=p=>p.map(([x,y,z=0])=>[(x-210)/105,(210-y)/105,z]);
const RAW={
  mark:m([[30,390],[30,90],...arc(90,90,60,180,360),[150,330],...arc(210,330,60,180,0),[270,90],...arc(330,90,60,180,360),[390,285]]),
  receipt:[[-.75,.35],[.75,.35],[.75,.75],[-.75,.75],[-.75,1.15],[.75,1.15],[1.35,1.15],[1.35,1.95],[-1.35,1.95],[-1.35,-1.7],[-1.01,-1.35],[-.68,-1.7],[-.34,-1.35],[0,-1.7],[.34,-1.35],[.68,-1.7],[1.01,-1.35],[1.35,-1.7],[1.35,.6]],
  phone:[[-.35,-1.5],[.35,-1.5],[.35,-1.5],[1.02,-1.5],[1.02,-1.95],[-1.05,-1.95],[-1.05,1.95],[1.05,1.95],[1.05,-.9],[2.1,-.9],[2.1,1.1],[1.4,1.1]],
  chart:[[-2,-1.7],[-1.3,-.6],[-.7,-1.15],[0,.35],[.6,-.2],[1.7,1.7],[.8,1.62],[1.7,1.7],[1.78,.8]],
  wave:Array.from({length:90},(_,i)=>{const t=i/89;return[-3.3+6.6*t,Math.sin(t*Math.PI*4)*.75,Math.cos(t*Math.PI*4)*.9]}),
  coil:Array.from({length:110},(_,i)=>{const t=i/109,a=t*Math.PI*7;return[Math.cos(a)*(1.75-t*.55),-1.9+3.8*t,Math.sin(a)*(1.75-t*.55)]}),
  line:[[-3.4,-1.2],[-1.8,-1.2],[-.9,.9],[0,-1.2],[.9,.9],[1.7,-1.2]],
  check:[[-1.9,.1],[-.6,-1.35],[2,1.55]],
  knot:Array.from({length:120},(_,i)=>{const t=i/119*Math.PI*1.94;return[(Math.sin(t)+2*Math.sin(2*t))*.72,(Math.cos(t)-2*Math.cos(2*t))*.72,-Math.sin(3*t)*.75]}),
  chat:[[-.7,.3],[.7,.3],[1.8,.3],[1.8,1.5],[-1.8,1.5],[-1.8,-.85],[-.7,-.85],[-1,-1.75],[.3,-.85],[1.8,-.85],[1.8,0]]
};
const DOT={mark:[1.714,-1.648,0],receipt:[1.35,1.05,0],phone:[1.02,-1.5,0],chart:[1.78,.25,0],wave:[3.75,0,.9],coil:[0,2.35,0],line:[2.35,-1.2,0],check:[2.05,-1.2,0],knot:[0,0,0],chat:[1.05,.3,0]};
function resample(p){
  const L=[0];for(let i=1;i<p.length;i++)L[i]=L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1],(p[i][2]||0)-(p[i-1][2]||0));
  const o=[];let k=1;for(let i=0;i<N;i++){const d=L.at(-1)*i/(N-1);while(k<L.length-1&&L[k]<d)k++;const t=(d-L[k-1])/((L[k]-L[k-1])||1),a=p[k-1],b=p[k];o.push([0,1,2].map(j=>(a[j]||0)+((b[j]||0)-(a[j]||0))*t))}
  return o}
function soft(p,w){return p.map((_,i)=>{const h=Math.min(w,i,N-1-i),s=[0,0,0];for(let j=-h;j<=h;j++)for(let q=0;q<3;q++)s[q]+=p[i+j][q];return s.map(v=>v/(2*h+1))})}
export const SHAPES={};for(const k in RAW){let p=resample(RAW[k]);if(k!=='mark'&&k!=='wave'&&k!=='coil'&&k!=='knot')p=soft(p,k==='receipt'?2:4);SHAPES[k]={p:p.flat(),d:DOT[k],r:k==='mark'?.286:k==='receipt'?.135:k==='check'?.34:.2}}
export function createStage(canvas){
  let gl;try{gl=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})}catch(e){return null}
  gl.setClearColor(0,0);gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.05;
  const sc=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.1,60);cam.position.z=13;
  sc.environment=new T.PMREMGenerator(gl).fromScene(new RoomEnvironment(),.03).texture;
  const key=new T.DirectionalLight(0xfff1dd,2.6);key.position.set(5,7,8);sc.add(key);const rim=new T.DirectionalLight(0x9fe8dc,2.2);rim.position.set(-7,-2,-4);sc.add(rim);
  const g=new T.BufferGeometry(),V=N*R,pos=new Float32Array(V*3),nor=new Float32Array(V*3),col=new Float32Array(V*3),idx=[];
  for(let i=0;i<N-1;i++)for(let j=0;j<R;j++){const a=i*R+j,b=i*R+(j+1)%R;idx.push(a,b,a+R,b,b+R,a+R)}
  g.setIndex(idx);g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nor,3));g.setAttribute('color',new T.BufferAttribute(col,3));
  const mat=new T.MeshPhysicalMaterial({vertexColors:true,roughness:.24,metalness:.05,clearcoat:1,clearcoatRoughness:.12,envMapIntensity:.75,side:T.DoubleSide});
  const tube=new T.Mesh(g,mat);tube.frustumCulled=false;
  const cg=new T.SphereGeometry(1,32,20),c0=new T.Mesh(cg,mat.clone()),c1=new T.Mesh(cg,mat.clone());c0.material.vertexColors=c1.material.vertexColors=false;
  const dm=new T.MeshPhysicalMaterial({color:0x149a80,roughness:.2,clearcoat:.8,clearcoatRoughness:.08,envMapIntensity:.5}),dot=new T.Mesh(new T.SphereGeometry(1,48,32),dm);
  const grp=new T.Group();grp.add(tube,c0,c1,dot);sc.add(grp);
  const cur={p:Float32Array.from(SHAPES.mark.p),d:[...DOT.mark],r:.286,x:0,y:0,s:1,ry:-.35,rx:.08},tg={a:'mark',b:'mark',t:0,x:0,y:0,s:1,ry:0};
  const A=new T.Color(),B=new T.Color(),CA=new T.Color(0x122C46),CB=new T.Color(0x1f8f91),tmp=new T.Color();
  let W=0,H=0,px=0,py=0,run=true,still=false,drag=0,vel=0;
  function theme(dark){A.set(dark?0xEDF3E6:0x14314e);B.set(dark?0x43B7A4:0x1a8487);if(still){CA.copy(A);CB.copy(B)}}
  let q=1,last=0,sum=0,cnt=0;/* fewer pixels on slow graphics, never fewer frames */
  function pace(ms){const d=ms-last;last=ms;if(d>200||d<=0)return;sum+=d;if(++cnt<24)return;const a=sum/cnt;sum=cnt=0;if(a>21&&q>.55){q=Math.max(.55,q*(a>32?.72:.86));W=0}}
  function size(){const w=innerWidth,h=canvas.clientHeight||innerHeight;if(w===W&&h===H)return;W=w;H=h;gl.setPixelRatio(Math.max(Math.min(1,devicePixelRatio||1),q*Math.min(devicePixelRatio||1,1.75)));gl.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}
  function build(k){
    const a=SHAPES[tg.a],b=SHAPES[tg.b],t=tg.t;for(let i=0;i<N*3;i++)cur.p[i]+=((a.p[i]+(b.p[i]-a.p[i])*t)-cur.p[i])*k;
    for(let i=0;i<3;i++)cur.d[i]+=((a.d[i]+(b.d[i]-a.d[i])*t)-cur.d[i])*k*.8;cur.r+=((a.r+(b.r-a.r)*t)-cur.r)*k;
    CA.lerp(A,k);CB.lerp(B,k);const p=cur.p,rr=cur.r;let ux=0,uy=0,uz=1;
    for(let i=0;i<N;i++){const i0=Math.max(0,i-1)*3,i1=Math.min(N-1,i+1)*3,q=i*3;let tx=p[i1]-p[i0],ty=p[i1+1]-p[i0+1],tz=p[i1+2]-p[i0+2],l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;
      let dt=ux*tx+uy*ty+uz*tz;ux-=dt*tx;uy-=dt*ty;uz-=dt*tz;l=Math.hypot(ux,uy,uz)||1;ux/=l;uy/=l;uz/=l;
      const vx=ty*uz-tz*uy,vy=tz*ux-tx*uz,vz=tx*uy-ty*ux;tmp.copy(CA).lerp(CB,Math.pow(i/(N-1),1.4));
      for(let j=0;j<R;j++){const a=j/R*Math.PI*2,c=Math.cos(a),s=Math.sin(a),o=(i*R+j)*3,nx=ux*c+vx*s,ny=uy*c+vy*s,nz=uz*c+vz*s;pos[o]=p[q]+nx*rr;pos[o+1]=p[q+1]+ny*rr;pos[o+2]=p[q+2]+nz*rr;nor[o]=nx;nor[o+1]=ny;nor[o+2]=nz;col[o]=tmp.r;col[o+1]=tmp.g;col[o+2]=tmp.b}}
    g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=g.attributes.color.needsUpdate=true;
    c0.position.set(p[0],p[1],p[2]);c1.position.set(p[N*3-3],p[N*3-2],p[N*3-1]);c0.scale.setScalar(rr);c1.scale.setScalar(rr);c0.material.color.copy(CA);c1.material.color.copy(CB);
    dot.position.set(...cur.d);dot.scale.setScalar(Math.max(rr*1.24,.24))}
  function frame(ms){const k=still?1:.085,t=still?0:ms/1000;size();build(k);
    cur.x+=(tg.x-cur.x)*k;cur.y+=(tg.y-cur.y)*k;cur.s+=(tg.s-cur.s)*k;cur.ry+=(tg.ry+px*.35-cur.ry)*k;cur.rx+=(.06+py*.2-cur.rx)*k;
    const vh=2*Math.tan(Math.PI/12)*13,vw=vh*cam.aspect;grp.position.set(cur.x*vw/2,cur.y*vh/2+Math.sin(t*.9)*.09,0);grp.scale.setScalar(cur.s);grp.rotation.set(cur.rx,cur.ry+Math.sin(t*.55)*.14,Math.sin(t*.4)*.02);
    dot.position.y+=Math.abs(Math.sin(t*1.5))*.05;gl.render(sc,cam)}
  let raf;let idle=false;const loop=ms=>{raf=requestAnimationFrame(loop);if(!run||document.hidden)return;/* nothing to draw while the line is tucked away */const off=tg.s<.004&&cur.s<.004;if(off&&idle)return;if(!off)pace(ms);frame(ms);idle=off};
  const api={target(o){Object.assign(tg,o)},theme,set run(v){run=v},get run(){return run},still(v){still=v;if(v){CA.copy(A);CB.copy(B);frame(0)}},frame,
    start(){loop(0);addEventListener('pointermove',e=>{px=e.clientX/innerWidth*2-1;py=e.clientY/innerHeight*2-1},{passive:true})}};
  theme(false);return api}
