// The flight, shared by the live 3D and by the film for phones.
// keys: progress, camera xyz, look-at xyz, vertical fov, exposure
export const SEGS=[
 {id:'hero',site:'shaman',vh:130,k:[[0,122,2.6,-228,26,25,0,38,1],[1,112,2.3,-222,20,20,0,39,1]],tall:[[0,118,2.6,-214,19,36,0,28,1],[1,106,2.3,-206,16,29,0,28,1]]},
 {id:'city',site:'city',vh:230,k:[[0,-112,17,-122,34,25,26,48,1],[.34,-268,58,-20,90,20,-70,46,1],[.68,-330,205,300,380,0,-560,46,1],[1,-190,560,560,900,-120,-1750,46,1]]},
 {id:'map',site:'map',vh:150,route:['in'],fol:[260,520,46]},
 {id:'road',site:'road',vh:170,pf:.42,k:[[0,16,3.4,5.5,1,1.1,0,38,.95],[.35,8.2,1.3,3.4,0,1.15,0,46,.95],[.7,1.5,1.35,8.8,.5,1.1,0,46,.95],[1,-9,1.7,9.5,2,1.2,0,40,.95]]},
 {id:'hotel',site:'hotel',vh:360,dark:1,k:[[0,13,3.0,20,-1,1.5,-1,42,1.05],[.24,5.2,1.9,10.5,-.4,1.9,-1,46,1.08],[.42,1.25,1.7,3.6,-.1,1.75,-3,54,1.12],[.52,.35,1.65,-.4,-.35,1.6,-4.5,64,1.35],[.62,.75,1.62,-1.9,-1.3,1.0,-4.2,70,1.5],[.78,1.5,1.62,-3.6,-1.3,1.15,-2.4,72,1.5],[.92,1.45,1.6,-4.7,-.45,1.75,0,72,1.15],[1,1.35,1.6,-4.75,-.35,1.8,0,70,1.12]]},
 {id:'ice',site:'road',vh:230,k:[[0,24,1.5,18,14,-.6,8,54,1],[.3,12,1.05,11,5,-.7,5.6,58,1.02],[.6,-14,1.3,2,-24,.5,14,54,1.02],[1,-26,1.6,9,-20,1.6,24,50,1]]},
 {id:'hoboy',site:'hoboy',vh:220,k:[[0,-165,30,-20,25,31,-38,42,.95],[.5,-98,84,42,26,22,-50,45,.95],[1,28,160,112,12,10,-62,49,.95]]},
 {id:'grotto',site:'grotto',vh:240,k:[[0,3.2,1.5,-6.3,-2.5,1.7,2.5,64,1.25],[.45,1.9,1.3,-1.7,-4.4,2.4,6.5,64,1.12],[.8,-.5,1.3,2.6,-6.6,2.2,9,60,.98],[1,-4.4,1.5,6.2,-30,3.5,36,52,.92]]},
 {id:'ogoy',site:'ogoy',vh:300,yaw:[.3,.55,.16],k:[[0,-66,1.6,178,-14,18,60,50,.88],[.42,-84,36,112,5,45,-2,46,.84],[.74,-24,53,34,5,50.4,-2,44,.84],[1,24,52,19,5,50.2,-2,42,.84]]},
 {id:'bath',site:'bath',vh:210,dark:1,k:[[0,-27,2.6,14,-12,1.2,-6,46,1.75],[.45,-13,1.9,12.5,-5,1.6,0,46,1.7],[1,-7.4,1.6,8.6,-1.2,2.6,0,50,1.6]]},
];
let a0=0;for(const s of SEGS){s.a=a0;a0+=s.vh;s.b=a0}export const TOTAL=a0;
const cr=(a,b,c,d,t)=>{const m=(c-a)*.5,n=(d-b)*.5;return b+m*t+(3*(c-b)-2*m-n)*t*t+(2*(b-c)+m+n)*t*t*t};
export const at=(K,t)=>{t=Math.min(Math.max(t,0),1);let i=0;while(i<K.length-2&&K[i+1][0]<t)i++;const u=(t-K[i][0])/(K[i+1][0]-K[i][0]),a=K[i-1]||K[i],b=K[i],c=K[i+1],d=K[i+2]||K[i+1];return b.map((_,k)=>cr(a[k],b[k],c[k],d[k],u))};
export const ss=(a,b,x)=>{x=Math.min(Math.max((x-a)/(b-a||1e-6),0),1);return x*x*(3-2*x)};
export const find=v=>SEGS.find(s=>v<s.b)||SEGS[SEGS.length-1];
// the camera chases the head of the route line; f = distance at the start, half way and at the end
const follow=(r,f,h,asp)=>{const m=(c,w)=>{let x=0,y=0,z=0;for(let i=-4;i<=4;i++){const q=r.at(c+i*w/4);x+=q.x;y+=q.y;z+=q.z}return[x/9,y/9,z/9]},H=m(h,.03),A=m(h-.16,.1),B=m(h+.16,.1),e=r.at(1),s=r.at(0);let dx=B[0]-A[0],dz=B[2]-A[2],l=Math.hypot(dx,dz)||1,ex=e.x-s.x,ez=e.z-s.z,L=Math.hypot(ex,ez);dx=dx/l*.5+ex/L*.5;dz=dz/l*.5+ez/L*.5;l=Math.hypot(dx,dz);dx/=l;dz/=l;
  const d=(h<.5?f[0]*(f[1]/f[0])**ss(0,.5,h):f[1]*(f[2]/f[1])**ss(.5,1,h))*(asp<1?1.1:1),off=asp>1.2?.30*d:0,hi=asp<1?.62:.52,ah=asp<1?-.02:.32;return[0,H[0]-dx*d*.86,H[1]+d*hi,H[2]-dz*d*.86,H[0]+dx*d*ah+dz*off,H[1]+d*.05,H[2]+dz*d*ah-dx*off,42,.95]};
// put the camera and everything that depends on the scroll position in place
export function place(W,S,seg,v,time,asp,sx=0,sy=0,calm=false){const p=(v-seg.a)/seg.vh,c=W.cam,e0=.97*ss(-.08,.98,p),k=seg.fol?follow(S.routes[seg.route[0]],seg.fol,e0,asp):at(asp<1&&seg.tall||seg.k,p),T=W.T,nr=Math.max(0,1-asp/1.35),sway=calm||S.map?0:1,inn=seg.id==='hotel'?ss(.4,.55,p):0;
  c.fov=k[7]*(1+nr*(S.routes?.42:.62-.34*inn+(seg.pf||0)));const close=seg.id==='grotto'?.3:1;c.position.set(k[1],Math.max(k[2]+Math.sin(time*.45)*.05*sway*close,.9),k[3]);
  c.lookAt(k[4]+Math.sin(time*.31)*.25*sway*close,k[5]*(1-nr*(S.map?0:.25)),k[6]);c.rotateY((seg.yaw?seg.yaw[2]*ss(seg.yaw[0],seg.yaw[1],p):0)*(1-nr)-sx*.055);c.rotateX(-sy*.03);W.exposure.value=k[8];
  // snow squall between places
  const e=22,edge=Math.max(seg===SEGS[0]?0:1-ss(0,e,v-seg.a),seg===SEGS[SEGS.length-1]?0:1-ss(0,e,seg.b-v));W.white.value=W.clear?0:edge*(W.soft??1);const o=SEGS[SEGS.indexOf(seg)+(p<.5?-1:1)];W.whiteCol.setRGB(...(seg.dark||o?.dark?[.17,.22,.29]:[.80,.87,.92]));
  if(S.city){S.city.head.value=ss(.42,1.02,p);S.city.wid.value=asp<1?.0030:.0022}
  if(S.routes){const n=seg.route[0],h=e0/.97;for(const [r,o] of Object.entries(S.routes)){o.m.visible=n==='all'||r===n;o.m.material.uniforms.uHead.value=n==='all'?1:h;o.m.material.uniforms.uW.value=asp<1?.0026:.0019}
    const show=['irk','ust','bai','ela','mrs','huzhir'];c.updateMatrixWorld();c.matrixWorldInverse.copy(c.matrixWorld).invert();c.updateProjectionMatrix();const w=asp<1?1.36:Math.min(.66,.98/asp),lh=w*asp*330/1024,put=[],top=asp<1?.72:.97;
    // near labels win: a plate gives way when it would lie on another one or leave the frame
    for(const [n,l,d] of Object.entries(S.labels).map(([n,l])=>[n,l,c.position.distanceTo(l.position)]).sort((a,b)=>a[2]-b[2])){const u=l.material.uniforms;u.uS.value.set(w,lh);let o=show.includes(n)?ss(40,85,d)*(1-ss(900,1500,d)):0;if(o>0){const q=S.at??=c.position.clone();q.copy(l.position).project(c);const y=q.y+lh*.62,hw=w*l.userData.w/2,hh=lh*.32;o*=(1-ss(top-.07,top,y+hh))*ss(0,.08,1-Math.abs(q.x)-hw);for(const r of put)o*=ss(0,.05,Math.max(Math.abs(q.x-r[0])-hw-r[2],Math.abs(y-r[1])-hh-r[3]));if(o>.02)put.push([q.x,y,hw,hh])}u.uA.value=o}}
  const t=W.title;if(t){const on=seg.id==='hero';t.visible=on;if(on){const u=(1-ss(.35,.8,p))*Math.min(1,time/1.6);t.material.uniforms.uA.value=u;const tall=asp<1,h0=(tall?seg.tall:seg.k)[0],D=t.userData;D.deep.value=tall?1:0;t.material.uniforms.uC.value.setRGB(...(tall?[1.42,1.38,1.31]:[1.9,1.86,1.8]));const dx=h0[4]-h0[1],dz=h0[6]-h0[3],l=Math.hypot(dx,dz),Ds=640,w=2*Ds*Math.tan(c.fov*Math.PI/360)*asp*(asp<1?.91:Math.min(.74,.5+.16*asp));t.position.set(h0[1]+dx/l*Ds,tall?123:104+w*.02,h0[3]+dz/l*Ds);t.scale.set(w,w,1);t.rotation.y=Math.atan2(-dx,-dz)}}}
