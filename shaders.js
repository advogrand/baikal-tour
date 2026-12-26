// Shared GLSL. World frame: +x east, -z north, y up, ice surface at y=0. Units are metres.
export const common = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265
uniform vec3 uSun; uniform vec3 uSunCol; uniform float uTime,uNight,uIce,uGrass,uSnow,uBub; uniform vec4 uRing;
uniform sampler2D tSky, tNoise, tShadow; uniform mat4 uShadowM;
vec2 skyUv(vec3 d){ return vec2(atan(d.z,d.x)/(2.*PI)+.5, asin(clamp(d.y,-1.,1.))/PI+.5); }
vec3 sky(vec3 d,float lod){ return textureLod(tSky,skyUv(d),lod).rgb; }
vec3 skyAmb(vec3 n){ return (sky(normalize(vec3(n.x,abs(n.y)*.9+.25,n.z)),7.)*.6+sky(vec3(0.,1.,0.),8.)*.4); }
vec3 fogCol(vec3 v){ return sky(normalize(vec3(v.x,.035+max(v.y,0.),v.z)),3.5); }
vec3 aerial(vec3 c,float d,vec3 v){ vec3 T=exp(-d*vec3(1.9e-5,2.9e-5,4.6e-5)); return c*T+fogCol(v)*(1.-T); }
float shadowAt(vec3 p){ vec4 s=uShadowM*vec4(p,1.); vec3 q=s.xyz/s.w*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
  float r=0.; for(int i=0;i<8;i++){ float a=float(i)*2.4,k=sqrt(float(i)+.5)*.00042; r+=step(q.z-.0012,textureLod(tShadow,q.xy+vec2(cos(a),sin(a))*k,0.).r);} return r/8.; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
export const fsq = `out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

// Sky baked once: single-scattering atmosphere + high thin cloud, equirectangular
export const skyBake = /* glsl */`
precision highp float; in vec2 vUv; out vec4 o; uniform vec3 uSun,uSkySun; uniform float uNight,uCloud,uNoGround; uniform sampler2D tNoise;
#define PI 3.14159265
const float Re=6371e3,Ra=6471e3; const vec3 bR=vec3(5.8e-6,13.5e-6,33.1e-6); const float bM=3.6e-6; const vec3 bO=vec3(.65e-6,1.88e-6,.085e-6);
float hit(vec3 p,vec3 d,float r){ float b=dot(p,d),c=dot(p,p)-r*r,h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
vec3 od(vec3 p,vec3 d){ float t=hit(p,d,Ra)/10.; vec3 s=vec3(0.); for(int i=0;i<10;i++){ float h=length(p+d*t*(float(i)+.5))-Re; s+=vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3))*t; } return s; }
vec3 T(vec3 s){ return exp(-(bR*s.x+bM*1.1*s.y+bO*s.z)); }
vec3 atm(vec3 d){ vec3 p=vec3(0.,Re+500.,0.); float t=hit(p,d,Ra)/36.; vec3 S=vec3(0.),A=vec3(0.),R=vec3(0.),M=vec3(0.);
  for(int i=0;i<36;i++){ vec3 q=p+d*t*(float(i)+.5); float h=length(q)-Re; vec3 r=vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25e3)/15e3))*t; S+=r*.5; vec3 a=T(S+od(q,uSkySun)); S+=r*.5; R+=a*r.x; M+=a*r.y; }
  float m=dot(d,uSkySun),g=.78; float pR=3./(16.*PI)*(1.+m*m),pM=3./(8.*PI)*(1.-g*g)*(1.+m*m)/((2.+g*g)*pow(1.+g*g-2.*g*m,1.5));
  vec3 ms=(R*bR)*.055; return 22.*(R*bR*pR+M*bM*pM+ms); }
float n(vec2 p){ return texture(tNoise,p).r; }
float fb(vec2 p){ float a=0.,w=.5; for(int i=0;i<6;i++){ a+=w*(textureLod(tNoise,p,0.).g*.55+textureLod(tNoise,p,0.).r*.45); p=mat2(1.62,1.18,-1.18,1.62)*p; w*=.52; } return a; }
void main(){ float ph=(vUv.x-.5)*2.*PI,th=(vUv.y-.5)*PI; vec3 d=vec3(cos(th)*cos(ph),sin(th),cos(th)*sin(ph)); vec3 v=d; v.y=max(v.y,.002); v=normalize(v);
  vec3 c=atm(v)*mix(vec3(1.10,.90,.93),vec3(1.),smoothstep(0.,.22,v.y)); float az=dot(normalize(v.xz),-normalize(uSun.xz));
  // belt of Venus opposite the sun
  c+=vec3(.16,.055,.07)*smoothstep(-.1,.9,az)*exp(-pow((v.y-.16)/.10,2.)); c+=vec3(.0,.015,.05)*smoothstep(0.,1.,az)*exp(-pow(v.y/.05,2.));
  // cirrus, combed by the wind and lit from below by the low sun
  float k=1./(v.y+.045); vec2 q=v.xz*k; float ca=.80,sa=.60; q=vec2(ca*q.x+sa*q.y,-sa*q.x+ca*q.y); vec2 w=(vec2(n(q*.011),n(q*.011+.37))-.5);
  vec2 a1=vec2(q.x*.009,q.y*.036)+w*.075; float f1=0.,f2=0.,wt=.5; vec2 u=a1; for(int i=0;i<7;i++){ f1+=wt*textureLod(tNoise,u,0.).r; u=u*vec2(1.93,2.13)+vec2(.17,.31)+w*.012; wt*=.53; }
  u=vec2(q.x*.018,q.y*.23)+w*.20; wt=.5; for(int i=0;i<5;i++){ f2+=wt*textureLod(tNoise,u,0.).r; u=u*vec2(1.9,2.2)+.23; wt*=.55; }
  float cov=n(q*.0055+.61); float den=smoothstep(.455,.70,f1*.74+f2*.26+(cov-.5)*.42+uCloud); den=den*den*(3.-2.*den); den*=smoothstep(.012,.075,v.y)*(1.-smoothstep(.55,.95,v.y)*.5);
  float m=max(dot(v,uSun),0.); vec3 lit=vec3(2.1,.74,.26)*(.16+1.1*pow(m,5.)+2.2*pow(m,40.))+mix(vec3(.42,.17,.22)*.62,vec3(.80,.78,.80),smoothstep(.10,.38,uSun.y))+vec3(.05,.07,.12); lit*=mix(.62,1.25,smoothstep(.35,.65,f2));
  c=mix(c,c*.25+lit*.60,den*.86);
  if(uNight>.5){ // moonlit air, airglow and the Milky Way
    c=atm(v)*.020+vec3(.0,.010,.012)*exp(-v.y*5.)+vec3(.003,.006,.012); vec3 gp=normalize(vec3(.76,-.585,.286)); float b=dot(v,gp); vec3 e1=normalize(cross(gp,vec3(0.,1.,0.))),e2=cross(gp,e1); vec2 mu=vec2(atan(-dot(v,e2),-dot(v,e1)),b);
    float core=exp(-pow(b/.16,2.)),thin=exp(-pow(b/.34,2.)); float f1=0.,wt=.5; vec2 u=mu*vec2(.23,.36)+.2; for(int i=0;i<7;i++){ f1+=wt*textureLod(tNoise,u,0.).r; u=u*2.03+.17; wt*=.55; } float dust=smoothstep(.44,.62,f1)*exp(-pow((b+.02)/.10,2.));
    float bulge=.45+1.1*exp(-pow((mu.x-0.459)/.8,2.)); vec3 mw=(vec3(.050,.052,.066)*thin*.55+vec3(.115,.098,.090)*core*bulge)*smoothstep(.28,.62,f1*.6+.22); mw*=1.-dust*.85; c+=mw*smoothstep(.0,.25,v.y)*1.05; }
  if(d.y<0.&&uNoGround<.5) c=mix(c,vec3(.10,.17,.22)*mix(1.,.04,uNight),smoothstep(0.,-.12,d.y));
  if(uNoGround>.5) c*=mix(vec3(.34,.50,.64),vec3(.62,.74,.86),smoothstep(0.,.4,v.y));
  o=vec4(max(c,0.),1.); }`;
export const skyDome = { v:`out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
 f: common+`in vec3 vD; out vec4 o; uniform float uDeep; void main(){ vec3 d=normalize(vD); vec3 c=sky(d,0.); c*=mix(vec3(1.),vec3(.10,.17,.27),uDeep*smoothstep(-.02,.30,d.y)); float m=dot(d,uSun); 
  float disc=smoothstep(.99994,.99998,m); if(uNight>.5&&d.y>0.){ vec3 st=vec3(0.); for(int k=0;k<3;k++){ // stars sit on the sphere itself, so the sky has no edges
  float sc=k==0?17.:k==1?47.:103.; vec3 q=d*sc; for(int j=0;j<8;j++){ vec3 id=floor(q-.5)+vec3(float(j&1),float((j>>1)&1),float(j>>2)); vec3 h=fract(sin(vec3(dot(id,vec3(127.1,311.7,74.7)),dot(id,vec3(269.5,183.3,246.1)),dot(id,vec3(113.5,271.9,124.6)))+float(k)*17.)*43758.5453); vec3 p=id+h; float l=length(p); if(abs(l-sc)>.5) continue; p/=l; float e=fract(h.x*57.3+h.y*91.7+h.z*13.1),m=pow(e,k==0?7.:k==1?8.:5.)*(k==0?2.4:k==1?.62:.17); float a=length(d-p),w=length(fwidth(d))*.62+.00022; float tw=.86+.14*sin(uTime*(1.5+3.*h.y)+h.z*40.); st+=mix(vec3(.70,.82,1.),vec3(1.,.84,.64),h.x*h.x)*m*tw*exp(-a*a/(w*w*(k==0?1.5:.8))); } } c+=st*smoothstep(0.,.18,d.y); } c+=uSunCol*(disc*mix(16.,30.,uNight)+.50*pow(max(m,0.),1600.)+.05*pow(max(m,0.),160.)); o=vec4(c,1.); }`};

export const terrain = { v:`out vec3 vP; out vec3 vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
 f: common+`in vec3 vP,vN; out vec4 o; void main(){ if(vP.y<-.6) discard; vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec3 N=normalize(vN);
  float a=texture(tNoise,vP.xz/900.).r,b=texture(tNoise,vP.xz/140.).g,e=texture(tNoise,vP.xz/5200.).r,f=texture(tNoise,vP.xz/23.).g; float nr=1.-smoothstep(500.,2500.,d); vec2 bp=(texture(tNoise,vP.xz/31.+vP.y/47.).rg-.5)+(texture(tNoise,vP.xz/8.+vP.y/11.).gr-.5)*.6; N=normalize(N+vec3(bp.x,0.,bp.y)*1.1*nr); float sl=1.-N.y;
  vec3 grass=mix(vec3(.30,.20,.10),vec3(.40,.29,.16),b)*(.7+.6*f),rock=vec3(.24,.17,.12)*(.6+.8*b),wood=vec3(.055,.052,.045); vec3 snow=vec3(.86,.90,.96);
  float far=smoothstep(2500.,9000.,d); float sn=smoothstep(.42,.60,a*.5+b*.35+f*.15+.10-sl*1.1+far*.20); vec3 alb=mix(mix(grass,rock,smoothstep(.12,.35,sl)),snow,sn*.94);
  float fo=smoothstep(60.,190.,vP.y)*(1.-smoothstep(620.,860.,vP.y+e*160.))*smoothstep(.40,.56,e*.55+b*.45+sl*.35); alb=mix(alb,wood,fo*.82);
  float nl=max(dot(N,uSun),0.); vec3 c=alb/PI*(uSunCol*nl+skyAmb(N)*PI*.95); o=vec4(aerial(c,d,V),1.); }`};

export const rock = { v:`in vec4 aB; out vec3 vP; out vec3 vN; out vec4 vB; void main(){ vP=position; vN=normal; vB=aB; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
 f: common+`in vec3 vP,vN; in vec4 vB; out vec4 o; uniform sampler2D tRock; uniform float uMirror;
 void main(){ if(uMirror>.5&&vP.y<0.) discard; vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec3 N=normalize(vN),fn=cross(dFdx(vP),dFdy(vP)); float fl=length(fn); if(fl>1e-12){ fn/=fl; if(dot(fn,N)<0.) fn=-fn; N=normalize(mix(N,fn,.72*(1.-uIce*.75)*smoothstep(.2,.6,dot(fn,N)))); } // broken stone has flat faces
  vec3 w=pow(abs(N),vec3(4.)); w/=w.x+w.y+w.z; vec3 nn=vec3(0.); float h=0.; vec3 P=vP;
  for(int i=0;i<3;i++){ float s=i==0?1./17.:i==1?1./5.3:1./1.7,k=i==0?.70:i==1?.62:.50; k*=i==2?1.-smoothstep(40.,120.,d):1.; vec3 q=P*s+float(i)*.37;
    vec3 a=texture(tRock,q.zy).xyz,b=texture(tRock,q.xz).xyz,c=texture(tRock,q.xy).xyz; vec2 A=(a.xy-.5)*2.,B=(b.xy-.5)*2.,C=(c.xy-.5)*2.;
    nn+=k*(w.x*vec3(0.,A.y,A.x)+w.y*vec3(B.x,0.,B.y)+w.z*vec3(C.x,C.y,0.)); h+=(w.x*a.z+w.y*b.z+w.z*c.z)*(i==0?.45:i==1?.33:.22); }
  vec3 G=N; N=normalize(N+nn*.95);
  float n1=texture(tNoise,vP.xz/61.+vP.y/83.).r,n2=texture(tNoise,vP.zy/17.+vP.x/29.).g,n3=texture(tNoise,vP.xy/6.3+vP.z/9.).g;
  // pale marble and gneiss in tilted bands, dark cracks, rust and lichen where the noise says so
  float bd=texture(tNoise,vec2(dot(vP,vec3(.16,.94,.10))/9.+n1*.35,n2*.25+vP.x/160.)).r; vec3 alb=mix(vec3(.27,.245,.225),vec3(.50,.465,.42),smoothstep(.30,.72,h*.45+bd*.55)); alb=mix(alb,vec3(.36,.27,.19),smoothstep(.45,.62,n1*.6+bd*.4)*.55);
  float li=smoothstep(.52,.62,n2*.55+n3*.45)*smoothstep(-.3,.35,N.y+.25); alb=mix(alb,mix(vec3(.46,.20,.055),vec3(.50,.36,.12),smoothstep(.4,.6,n3)),li*.8); alb*=mix(.30,1.10,smoothstep(.10,.50,h));
  float sn=smoothstep(.60,.80,N.y+(n3-.5)*.6)*smoothstep(.45,.62,n1+G.y*.18); alb=mix(alb,vec3(.86,.90,.96),sn*.9);
  if(uGrass>0.){ float up=smoothstep(.72,.93,G.y)*smoothstep(3.,9.,vP.y); float g1=texture(tNoise,vP.xz/2.3).g,g2=texture(tNoise,vP.xz/.8).g; float dk=max(uGrass-1.,0.); vec3 gr=mix(vec3(.23,.155,.075),vec3(.40,.30,.17),g1*.6+g2*.4)*(.55+.9*g2)*mix(1.,.45+1.0*h,dk); alb=mix(alb,gr,up); sn=smoothstep(.50,.62,n1*.40+texture(tNoise,vP.xz/13.).r*.30+g1*.30+uSnow*.2+dk*.085)*smoothstep(.68,.9,G.y); alb=mix(alb,vec3(.86,.90,.96),sn*.95); float g3=texture(tNoise,vP.xz/.29).r,g4=texture(tNoise,vP.xz/5.7).g,near=smoothstep(60.,8.,d); float st=smoothstep(.63,.70,texture(tNoise,vP.xz/.9+.4).g*.7+g3*.3)*up*(1.-sn); alb=mix(alb,vec3(.30,.27,.24)*(.6+.7*g3),st*.85); alb*=mix(1.,.62+.75*g3,near*up*(1.-sn)); N=normalize(mix(N,G+vec3(g1-.5,0.,g2-.5)*1.5+vec3(g4-.5,0.,g1-.5)*.9+vec3(g3-.5,0.,g2-.5)*.7*near,up)); h=mix(h,.35+.5*g2,up); }
  float ic=1.-smoothstep(1.1,3.6,vP.y-(n1-.5)*9.-(n3-.5)*2.6); ic=max(ic,uIce*smoothstep(.28,.47,n1*.35+n2*.35+n3*.30+uIce*.06)); vec3 iceA=mix(vec3(.42,.68,.76),vec3(.88,.94,.98),smoothstep(.35,.65,n3*.6+h*.4)); alb=mix(alb,iceA,ic); N=normalize(mix(N,G+nn*.35,ic));
  float ao=vB.r*mix(.45,1.,smoothstep(.1,.55,h)),sh=vB.g; float nl=max(dot(N,uSun),0.)*sh; vec3 bounce=vec3(.20,.27,.31)*max(.35-N.y*.5,0.)*skyAmb(vec3(0.,1.,0.))*1.1+uSunCol*vec3(.9,.95,1.)*.022*max(.3-N.y,0.);
  vec3 c=alb*(uSunCol*nl/PI+(skyAmb(N)*.62+bounce)*ao*mix(.7,1.,ao)); vec3 H=normalize(uSun-V); float sp=pow(max(dot(N,H),0.),mix(22.,90.,ic))*sh; c+=uSunCol*sp*mix(.012,.10,ic); float fr=pow(1.-max(dot(N,-V),0.),5.); c+=sky(normalize(reflect(V,N)*vec3(1.,1.,1.)+vec3(0.,.1,0.)),5.)*fr*ao*mix(.05,.45,ic);
  c+=ic*skyAmb(vec3(0.,1.,0.))*vec3(.06,.42,.50)*(ao*.45+uIce*.10*vB.r)*(1.-sn); o=vec4(aerial(c,d,V),1.); }`};

export const ice = { v:`out vec3 vP; out vec4 vC; void main(){ vP=position; vC=projectionMatrix*viewMatrix*vec4(position,1.); gl_Position=vC; }`,
 f: common+`in vec3 vP; in vec4 vC; out vec4 o; uniform sampler2D tCrack,tTilt,tBub,tRefl; uniform vec2 uRes;
 const float TS=1./46.;
 void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec2 p=vP.xz; vec2 gx=dFdx(p),gy=dFdy(p);
  float near=1.-smoothstep(45.,110.,d);
  vec3 nA=texture(tNoise,p/310.).rgb,nB=texture(tNoise,p/37.+.3).rgb,nC=texture(tNoise,p/4.1).rgb;
  // surface relief: long swell, frost scratches
  vec2 mic=(texture(tNoise,p/7.3).rg+texture(tNoise,p/1.9).gr-1.)*.030+(nB.rg-.5)*.022; vec3 N=normalize(vec3(mic.x,1.,mic.y));
  float cosT=max(dot(-V,N),0.),F=.02+.98*pow(1.-cosT,5.);
  float sh=shadowAt(vP); vec3 amb=skyAmb(vec3(0.,1.,0.)); vec3 E=uSunCol*max(uSun.y,0.)*sh/PI*1.6+amb;
  // snow cover: drifts where the wind drops it
  float big=nA.r*.62+nB.r*.38; float cover=big+.10*(nB.b-.5)+smoothstep(250.,2600.,d)*.075+smoothstep(uRing.w,uRing.z,length(p*vec2(1.,1.1)-uRing.xy))*.13+uSnow; float edge=nC.g*.5+nB.g*.5;
  float snow=smoothstep(.0,.13,cover-.575+(edge-.5)*.22); float veil=smoothstep(.40,.72,cover+(nC.b-.5)*.35)*.30;
  // cracks seen through the refracting surface
  vec3 r=refract(V,N,1./1.31); vec2 s=r.xz/max(-r.y,.2); vec3 C=vec3(0.); float T=1.; vec2 uvg=TS*vec2(1.); vec2 dx=gx*TS,dy=gy*TS;
  float lE=dot(E,vec3(.3,.5,.2)); vec3 crackL=mix(E,vec3(lE)*vec3(.80,1.02,1.12),.72)*1.75;
  if(near>0.01&&snow<.98){ float jt=.5+(ign(gl_FragCoord.xy+floor(mod(uTime*60.,64.))*5.588)-.5)*.55; float pd=0.;
   for(int i=0;i<STEPS;i++){ float u=(float(i)+jt)/float(STEPS),de=2.3*u*sqrt(u); float st=de-pd; pd=de; vec2 q=p+s*de; vec2 t=(textureLod(tTilt,q*TS,0.).rg-.5)*2.;
     float c=textureGrad(tCrack,(q-t*de)*TS,dx*(1.+de*1.5)+vec2(.0009,0.)*de,dy*(1.+de*1.5)+vec2(0.,.0009)*de).r; vec2 q2=mat2(.8,.6,-.6,.8)*q*TS*2.7+.31; c=max(c,.62*textureGrad(tCrack,q2,dx*2.7,dy*2.7).r*smoothstep(1.,.2,de));
     float str=textureLod(tNoise,vec2(q.x+q.y,de*.55+q.x*.21)*.42,1.).g; float a=1.-exp(-c*c*(st+.004)*mix(2.,13.,smoothstep(.30,.72,str))*exp(-de*.55)); vec3 tint=exp(-de*vec3(1.35,.30,.20)); C+=T*a*crackL*tint; T*=1.-a; }
   for(int i=0;i<4;i++){ float de=.22+float(i)*.27; vec2 q=(p+s*de)/13.+float(i)*vec2(.013,.009); vec4 b=texture(tBub,q); float m=(b.r*.55+b.g*.35)*(1.-float(i)*.17); m*=smoothstep(.50,.60,texture(tNoise,p/90.+.7).r+uBub); C+=T*m*crackL*.62*exp(-de*vec3(1.2,.28,.2)); T*=1.-m*.75; }
  }
  // water column below, lit through the ice
  float turb=texture(tNoise,(p+s*2.)/21.).r; vec3 deep=E*mix(vec3(.004,.050,.066),vec3(.012,.115,.130),smoothstep(.3,.75,turb)); vec3 col=C+T*deep; col=mix(E*vec3(.030,.120,.140),col,near);
  vec2 cg=textureGrad(tCrack,p*TS,dx,dy).rg; float g2=textureGrad(tCrack,mat2(.8,.6,-.6,.8)*p*TS*2.7+.31,dx*2.7,dy*2.7).g; float hair=max(cg.g,g2*.55); float lines=mix(cg.r*.85,hair*.55,near); col=mix(col,crackL*.72,lines*mix(.5,.62,near));
  // reflection of the shore
  vec2 su=vC.xy/vC.w*.5+.5; su.y=su.y; float rough=clamp(.8+hair*2.+veil*5.+(nC.g-.5)*1.2,0.,5.); vec2 off=N.xz*vec2(1.,1.)*(.30+1.2/(1.+d*.05)); vec3 refl=textureLod(tRefl,clamp(vec2(1.-su.x,su.y)+vec2(off.x*.35,off.y*.9),.002,.998),rough).rgb;
  vec3 Rv=reflect(V,normalize(vec3(mic.x*2.6,1.,mic.y*2.6))); float sg=max(dot(Rv,uSun),0.); refl+=uSunCol*sh*(pow(sg,900.)*6.+pow(sg,90.)*.35);
  col=mix(col,refl,F*(1.-lines*.35)); 
  // snow
  vec2 e2=vec2(.055,0.); float hs=nC.b*.5+nB.b*.9+edge*.35; float hx=texture(tNoise,(p+vec2(.16,0.))/4.1).b*.5+texture(tNoise,(p+vec2(.16,0.))/37.+.3).b*.9-(nC.b*.5+nB.b*.9),hz=texture(tNoise,(p+vec2(0.,.16))/4.1).b*.5+texture(tNoise,(p+vec2(0.,.16))/37.+.3).b*.9-(nC.b*.5+nB.b*.9);
  vec3 sN=normalize(vec3(-hx*2.4,1.,-hz*2.4)); float nl=max(dot(sN,uSun),0.); vec3 sc=vec3(.84,.89,.95)*(uSunCol*nl*sh/PI*1.35+skyAmb(sN)*.95); vec2 gp=floor(p*70.); float spk=fract(sin(dot(gp,vec2(12.99,78.23)))*43758.5); sc+=uSunCol*sh*step(.9965,spk)*pow(max(dot(normalize(uSun-V),normalize(vec3(spk*300.-floor(spk*300.)-.5,1.2,fract(spk*977.)-.5))),0.),40.)*1.2*(1.-smoothstep(6.,22.,d));
  col=mix(col,sc,max(snow,veil*(.55+.45*edge))*.96);
  // spindrift running with the wind
  vec2 wd=normalize(vec2(.83,-.55)); vec2 wp=vec2(dot(p,wd),dot(p,vec2(-wd.y,wd.x))); float sd=texture(tNoise,vec2(wp.x*.010-uTime*.075,wp.y*.065+sin(wp.x*.05)*.05)).g*texture(tNoise,vec2(wp.x*.0038-uTime*.021,wp.y*.013)).r; sd=smoothstep(.27,.52,sd)*smoothstep(3.,30.,d)*(1.-smoothstep(300.,900.,d)); col=mix(col,E*vec3(.92,.95,1.)*.95,sd*.42);
  o=vec4(aerial(col,d,V),1.); }`};

export const slab = { v:`in mat4 instanceMatrix; in vec4 aI; out vec3 vP,vN,vL,vLN; out vec4 vI; out vec4 vC; void main(){ vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; mat3 m=mat3(instanceMatrix); vN=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])))); vL=position*vec3(length(m[0]),length(m[1]),length(m[2])); vLN=normal; vI=aI; vC=projectionMatrix*viewMatrix*w; gl_Position=vC; }`,
 f: common+`in vec3 vP,vN,vL,vLN; in vec4 vI,vC; out vec4 o; uniform sampler2D tCrack,tRock,tGrab;
 void main(){ if(vP.y<-.02) discard; vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec3 G=normalize(vN); if(dot(G,V)>0.) G=-G;
  float face=smoothstep(.6,.9,abs(vLN.y)); vec2 lu=face>.5?vL.xz:vec2(vL.x+vL.z,vL.y*1.6); lu+=vI.xy*13.;
  vec3 t1=texture(tRock,lu*.33).xyz,t2=texture(tRock,lu*1.25+.4).xyz; vec2 b=(t1.xy-.5)*mix(.62,.09,face)+(t2.xy-.5)*mix(.30,.07,face); vec3 X=normalize(cross(G,vec3(.31,.9,.2))),Y=cross(G,X); vec3 N=normalize(G+X*b.x+Y*b.y);
  float c=max(dot(N,-V),.02),F=.025+.975*pow(1.-c,5.); float sh=shadowAt(vP+G*.25); vec3 amb=skyAmb(G);
  float path=mix(min(1.9,vI.z*5.),min(vI.z/max(abs(dot(G,V)),.16),2.6),face); vec3 rf=refract(V,N,1./1.31); 
  float fr=0.; vec3 lr=rf; for(int i=0;i<5;i++){ float s=(float(i)+.5)*.2*path; vec2 q=(vP.xz*.8+vP.yy*vec2(.7,.45)+rf.xz*s+rf.yy*s*vec2(.6,.5)+vI.xy*37.)*.050; fr+=textureLod(tCrack,q,2.6).r*.6+textureLod(tCrack,q*3.1,2.).r*.22; } fr=1.-exp(-fr*.44);
  float mist=smoothstep(.42,.78,texture(tNoise,lu*.17+vI.yx).r*.65+texture(tNoise,lu*.06+vI.xy).g*.35); float milk=clamp(fr*.75+mist*.35*path*.5+vI.w*.35,0.,.93);
  vec2 su=vC.xy/vC.w*.5+.5; vec3 vr=(viewMatrix*vec4(rf-V,0.)).xyz; vec3 bg=textureLod(tGrab,clamp(su+vr.xy*(.55*path/(1.+d*.12)),.003,.997),1.+milk*4.).rgb; float thin=smoothstep(.17,.12,vI.z); vec3 ab=exp(-path*mix(vec3(1.25,.30,.24),vec3(.55,.20,.16),thin)); 
  float back=pow(max(dot(V,uSun),0.),3.); vec3 inner=(uSunCol*sh*(.045+.32*back)+amb*.80)*mix(mix(vec3(.17,.64,.80),vec3(.36,.72,.86),thin),vec3(.84,.95,1.05),milk); float opa=1.-exp(-path*mix(.30,2.2,milk));
  vec3 col=mix(bg*ab,inner*mix(ab*1.6,vec3(1.),milk),opa);
  vec3 R=reflect(V,N); vec3 er=R.y>0.?sky(R,2.):mix(sky(R*vec3(1.,-1.,1.),4.)*.45,amb*vec3(.3,.42,.46),.5); col=mix(col,er,F); vec3 H=normalize(uSun-V); float nh=max(dot(N,H),0.); col+=uSunCol*sh*(pow(nh,700.)*3.5+pow(nh,60.)*.05);
  float frost=smoothstep(.55,.85,t2.z*.5+t1.z*.35+(1.-face)*.12)*.45; float sn=smoothstep(.50,1.05,G.y+(texture(tNoise,vP.xz*.35).g-.5)*.9)*smoothstep(.45,.6,texture(tNoise,vP.xz*.09+vI.xy).r+.02); vec3 wh=vec3(.86,.91,.97)*(uSunCol*max(dot(N,uSun),0.)*sh/PI*1.3+amb); col=mix(col,wh,max(frost*.55,sn*.92));
  col*=mix(.72,1.,smoothstep(0.,.35,vP.y)); o=vec4(aerial(col,d,V),1.); }`};

export const depthV=`void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, depthVI=`in mat4 instanceMatrix; void main(){ gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }`, depthF=`precision highp float; out vec4 o; void main(){ o=vec4(gl_FragCoord.z); }`;
export const copy=`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; void main(){ vec4 c=texture(t,vUv); o=vec4(min(c.rgb,vec3(60.)),1.); }`;
export const down=`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=texture(t,vUv).rgb*4.; c+=texture(t,vUv+px).rgb+texture(t,vUv-px).rgb+texture(t,vUv+vec2(px.x,-px.y)).rgb+texture(t,vUv+vec2(-px.x,px.y)).rgb; c/=8.; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.9,3.,l); c=min(c,vec3(14.)); } o=vec4(c,1.); }`;
export const up=`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.785398; c+=texture(t,vUv+vec2(cos(a),sin(a))*px*1.4).rgb; } o=vec4(c/8.,1.); }`;
export const final=`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t,b; uniform float uExp,uTime,uFade,uWhite,uMix; uniform vec3 uWhiteCol; uniform sampler2D tNoise,tPrev; uniform vec2 uRes;
 vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 a=c*(c+.0245786)-.000090537,d=c*(.983729*c+.4329510)+.238081; c=a/d; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
 float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
 void main(){ vec3 c=texture(t,vUv).rgb; c+=texture(b,vUv).rgb*.10; vec2 q=vUv-.5; c*=1.-dot(q,q)*.42; c=aces(c*uExp*1.32); if(uWhite>0.){ vec2 w=vUv*vec2(uRes.x/uRes.y,1.); float n=texture(tNoise,w*.22+vec2(uWhite*.35,-uWhite*.12)).r*.65+texture(tNoise,w*.8+vec2(uWhite*.9,0.)).g*.35; c=mix(c,uWhiteCol*uWhiteCol,smoothstep(0.,1.,clamp(uWhite*2.1-(1.-n)*1.1,0.,1.))); } c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.06); c+=(h(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.018; 
  // the last frame of the place we leave melts into the new one, unevenly like drifting snow
  if(uMix>0.){ vec2 w=vUv*vec2(uRes.x/uRes.y,1.); float n=texture(tNoise,w*.16).r*.7+texture(tNoise,w*.6).g*.3; c=mix(c,texture(tPrev,vUv).rgb,smoothstep(0.,1.,clamp(uMix*1.7-(1.-n)*.7,0.,1.))); } o=vec4(c*uFade,1.); }`;
export const pts={v:`in vec4 aS; uniform float uTime,uPx; out float vA; void main(){ vec3 c=cameraPosition; vec3 b=vec3(34.,9.,34.); vec3 p=position*b+vec3(uTime*2.6,-uTime*.22+sin(uTime*.7+aS.x*40.)*.35,-uTime*1.7+cos(uTime*.5+aS.y*30.)*.4); p=mod(p-c+b*.5,b)-b*.5+c; vec4 v=viewMatrix*vec4(p,1.); float d=-v.z; vA=smoothstep(.6,2.5,d)*(1.-smoothstep(11.,17.,d))*step(.02,p.y)*(.35+.65*aS.z); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*(.006+.012*aS.w)/d,1.,7.); }`,
 f:common+`in float vA; out vec4 o; void main(){ float r=length(gl_PointCoord-.5); o=vec4(uSunCol*.10+skyAmb(vec3(0.,1.,0.))*.9,vA*smoothstep(.5,.1,r)*.75); }`};

export const title={v:`out vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }`,
 f:`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float uA; uniform vec3 uC; void main(){ float a=texture(t,vUv).a; o=vec4(uC,a*uA); }`};

// ---- satellite map. units: 100 m
export const map={v:`out vec3 vP,vN; out vec2 vU; void main(){ vP=position; vN=normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
 f:common+`in vec3 vP,vN; in vec2 vU; out vec4 o; uniform sampler2D tMap,tDet,tOut; uniform vec4 uDet,uOut,uFar; uniform float uNear; void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d;
  vec2 e=(vP.xz-uDet.xy)/uDet.zw; float in_=step(0.,e.x)*step(0.,e.y)*step(e.x,1.)*step(e.y,1.); if(uNear<.5&&in_>.5) discard; vec3 c=texture(tMap,vU).rgb; vec2 fe=(vP.xz-uFar.xy)/uFar.zw,oe=(vP.xz-uOut.xy)/uOut.zw; fe=min(fe,1.-fe)*uFar.zw; float fk=smoothstep(0.,80.,min(fe.x,fe.y)+(texture(tNoise,vP.xz/900.).r-.5)*50.); vec3 oc=texture(tOut,oe).rgb; c=mix(oc,c,uNear>1.5?0.:fk); c*=c; // the main map melts into the outer one
  vec2 q=min(e,1.-e); float k=smoothstep(0.,.04,min(q.x,q.y)); if(uNear>.5&&uNear<1.5){ vec3 n=texture(tDet,e).rgb; n*=n; vec3 f2=c; c=mix(f2,n,k); }
  float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,mix(1.32,.35,smoothstep(.0,.10,(c.r-c.b)/(l+.04)))); c=pow(max(c,0.),vec3(1.14))*1.16; float lake=(1.-smoothstep(.0,.35,vP.y))*smoothstep(.0,.06,c.b-c.r+.015); c=mix(c,c*vec3(.55,.95,1.18),lake*.75);
  vec3 N=normalize(vN); float nl=max(dot(N,uSun),0.); float sh=mix(.40,1.30,smoothstep(.0,.62,nl)); vec3 r=c*sh*mix(vec3(.78,.95,1.22),vec3(1.16,1.01,.86),smoothstep(.12,.55,nl))*1.27; vec3 H=normalize(uSun-V); r+=uSunCol*lake*pow(max(H.y,0.),120.)*.05;
  float gr=texture(tNoise,vP.xz*.35).g*texture(tNoise,vP.xz*1.3).r; r*=mix(1.,.80+gr*.8,smoothstep(150.,30.,d)*.4);
  oe=min(oe,1.-oe)*uOut.zw; float T=exp(-d*.00016-max(d-1100.,0.)*.0009)*smoothstep(0.,900.,min(oe.x,oe.y)); o=vec4(r*T+sky(normalize(vec3(V.x,.05,V.z)),4.)*(1.-T),1.); }`};
export const route={v:`in float aT; out float vT; uniform float uW,uAsp; void main(){ vT=aT; vec4 c=viewMatrix*vec4(position,1.); vec3 n=mat3(viewMatrix)*normal; c.xyz+=n*uW*(-c.z); c.z+=.004*(-c.z); gl_Position=projectionMatrix*c; }`,
 f:`precision highp float; in float vT; out vec4 o; uniform float uHead,uTail,uA; uniform vec3 uC; void main(){ if(vT>uHead||vT<uTail) discard; o=vec4(uC,uA*mix(.55,1.,smoothstep(uHead-.25,uHead,vT))); }`};
export const sprite={v:`out vec2 vUv; uniform vec2 uS,uO; void main(){ vUv=uv; vec4 c=projectionMatrix*viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); c.xy+=(position.xy+uO)*uS*c.w; gl_Position=c; }`,
 f:`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D t; uniform float uA; void main(){ vec4 c=texture(t,vUv); o=vec4(c.rgb*c.rgb*1.9,c.a*uA); }`};
// ---- painted objects (stupa, flags): colour per vertex
export const solid={v:`in vec3 aC; out vec3 vP,vN,vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }`,
 f:common+`in vec3 vP,vN,vC; out vec4 o; uniform float uBase; void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; float g=texture(tNoise,vP.xz*.7+vP.y*.31).g*.5+texture(tNoise,vP.xy*.23).r*.5; float gold=step(.5,vC.r-vC.b*1.6)*step(vC.g,.75);
  float nl=max(dot(N,uSun),0.),ao=mix(.62,1.,smoothstep(0.,2.2,vP.y-uBase))*mix(.72,1.,N.y*.5+.5); vec3 a=vC*(.86+.28*g); vec3 c=a*(uSunCol*nl/PI+skyAmb(N)*ao+max(-N.y*.5+.2,0.)*skyAmb(vec3(0.,1.,0.))*.5); vec3 H=normalize(uSun-V); if(gold>.5) c+=uSunCol*vC*pow(max(dot(N,H),0.),38.)*1.3+sky(reflect(V,N)*vec3(1.,1.,1.),4.)*vC*.55; o=vec4(aerial(c,d,V),1.); }`};

// ---- the hotel: colour x (evening sky + lamps), both baked per vertex. House frame: x right, y up from the deck, +z to the lake
export const bake={v:`in vec3 aC,aS,aL; in float aK; in vec2 aT; uniform vec2 uM; out vec3 vP,vN,vC,vS,vL,vO; out vec2 vT; flat out int vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vO=position; vN=normal; vC=aC*aC; vS=aS*aS*aS*uM.x; vL=aL*aL*aL*uM.y; vT=aT; vK=int(aK+.5); gl_Position=projectionMatrix*viewMatrix*w; }`,
 f:common+`in vec3 vP,vN,vC,vS,vL,vO; in vec2 vT; flat in int vK; out vec4 o; uniform sampler2D tWood,tLinen; uniform float uDusk,uLamp;
 float roofY(float x){ return min(5.4,5.55-.87*abs(x)); }
 // a glossy surface inside the room mirrors the big window
 vec3 windowIn(vec3 P,vec3 R,float rough){ if(R.z<.02) return vec3(0.); float t=(-1.05-P.z)/R.z; if(t<0.) return vec3(0.); vec3 q=P+R*t; float e=.03+rough*t; float m=smoothstep(2.15+e,2.15-e,abs(q.x))*smoothstep(-e,e,q.y-.12)*smoothstep(e,-e,q.y-roofY(q.x)); m*=1.-.8*smoothstep(.07+e,.05,abs(abs(q.x)-.72))-.8*smoothstep(.08+e,.05,abs(q.y-2.25)); return max(m,0.)*sky(vec3(R.x,abs(R.y)*.8+.01,R.z),2.5+rough*18.)*(R.y<0.?.35:1.); }
 // somebody else's room behind the glass, drawn on a flat pane
 vec3 roomBehind(vec2 u,vec3 V){ vec3 r=V/max(-V.z,.05); vec3 p=vec3(u,0.); float t=5.5; vec3 n=vec3(0,0,1); vec3 c=vec3(.62,.42,.24); float tx=(r.x>0.?2.1-p.x:-2.1-p.x)/(abs(r.x)<1e-4?1e-4:r.x); if(tx<t){ t=tx; c=vec3(.085,.125,.108); } float ty=(r.y>0.?4.6-p.y:-p.y)/(abs(r.y)<1e-4?1e-4:r.y); if(ty<t){ t=ty; c=r.y>0.?vec3(.62,.42,.24):vec3(.27,.2,.15); }
  vec3 h=p+r*t; float l=.0; l+=1.7/(1.+2.2*dot(h-vec3(-1.7,1.5,3.),h-vec3(-1.7,1.5,3.))); l+=2.2/(1.+1.1*dot(h-vec3(.1,2.9,2.3),h-vec3(.1,2.9,2.3))); l+=.22; c*=l; if(h.y>2.45&&h.y<2.75&&t>3.4) c*=.8; float cu=smoothstep(.55,.50,2.05-abs(u.x))*step(u.y,2.2); return mix(c,vec3(.035)*(.4+.6*abs(sin(u.x*42.))),cu*.9)*vec3(1.,.62,.34)*1.5; }
 void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec3 N=normalize(vN); if(dot(N,V)>0.) N=-N; vec3 S=vS*uDusk,L=vL*uLamp,a=vC,add=vec3(0.); if(vK==5) S=max(S,vec3(.19*uDusk)*smoothstep(1.5,3.5,vP.z)*max(smoothstep(14.8,15.8,abs(vP.x)),smoothstep(5.5,7.,vP.z))); if(vK==5&&vP.z>2.&&abs(vP.x)>15.5) { a=max(a,vec3(.62,.65,.70)); N=normalize(mix(N,vec3(0.,1.,0.),.6)); } if(uNight>.5) S=dot(S,vec3(.33))*vec3(.50,.78,1.30)*1.9+dot(vS,vec3(.33))*vec3(.26,.40,.66)*max(dot(N,uSun),0.)*.55; float nv=max(dot(N,-V),0.),fr=pow(1.-nv,5.); vec3 R=reflect(V,N); bool in_=vO.z<-1.05&&abs(vO.x)<2.25&&vO.y>-.02;
  if(vK==1||vK==2){ vec2 q=vT.yx*(vK==2?.85:.62); vec3 t=texture(tWood,q).rgb/vec3(.95,.91,.81); float g=dot(t,vec3(.333)); float s=texture(tNoise,vT.yx*vec2(2.1,.21)).r-.5; a*=pow(clamp(t,.2,1.2),vec3(vK==2?4.2:3.4))*(1.+s*.35); float gl=vK==2?.30:.10; add+=(in_?windowIn(vP,R,vK==2?.10:.22):sky(R,5.)*uDusk*.5)*(.03+.6*fr)*gl*3.*(.6+.6*g); add+=L*(.02+.25*fr)*gl; }
  else if(vK==3){ vec3 t=texture(tLinen,vT*3.1).rgb/.895; a*=mix(vec3(1.),pow(t,vec3(3.)),smoothstep(5.,1.2,d)); a*=1.+.25*fr; }
  else if(vK==4){ float w=texture(tNoise,vT*.7).g-.5; add+=sky(normalize(R+vec3(w*.10,0.,w*.08)),3.5)*(.05+.75*fr)*.75*min(1.,vS.b*uDusk*6.); add+=L*.25*(.1+fr); }
  else if(vK==5){ vec2 p=vP.xz; vec2 pr=mat2(.8,.6,-.6,.8)*p; float nf=smoothstep(26.,6.,d),big=texture(tNoise,pr/93.).r-.5; float n1=mix(texture(tNoise,pr/37.).g,texture(tNoise,p/7.).g,.25+.4*nf),n2=mix(.5,texture(tNoise,pr/1.1).r,nf),n3=texture(tNoise,p/.23).g; vec3 b=N+vec3(n1-.5,0.,big)*.55+vec3(0.,0.,n2-.5)*.4+vec3(n3-.5,0.,n2-.5)*.35*smoothstep(25.,4.,d); float k=dot(normalize(b),N); float l=1.+(b.z-N.z)*.9; S*=l; L*=mix(1.,l*k,.8)*(1.+.5*(n3-.5)); a*=.93+.1*n2; float sp=pow(texture(tNoise,p*3.7+V.xz*.6).r,22.)*smoothstep(14.,2.,d); add+=(S+L)*sp*22.; }
  else if(vK==6){ o=vec4(vL*mix(uLamp,1.,.2)+(vL.b>vL.r?texture(tNoise,vP.xz*.6+uTime*.03).g*sky(R,2.)*fr*.8:vec3(0.)),1.); return; }
  else if(vK==8){ a=vec3(0.); add=roomBehind(vT*vec2(1.,1.),V)*uLamp*.9; float f=.04+.96*fr; add=add*(1.-f)+sky(R,1.5)*f; }
  else if(vK==9){ add=windowIn(vP,R,.06)*(.035+.6*fr)+L*.02; }
  else { add+=(in_?windowIn(vP,R,.18):sky(R,5.)*.4*uDusk)*(.02+.35*fr)*.35; a*=.96+.08*texture(tNoise,vT*.9).g; }
  vec3 c=a*(S+L)+add; o=vec4(in_?c:aerial(c,d,V),1.); }`};
export const pane={v:`out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,f:common+`in vec3 vP; out vec4 o; void main(){ vec3 V=normalize(vP-cameraPosition),N=vec3(0.,0.,V.z>0.?-1.:1.); float f=.04+.96*pow(1.-abs(V.z),5.); f*=smoothstep(.2,1.3,distance(vP,cameraPosition)); vec3 R=reflect(V,N); o=vec4(V.z<0.?sky(R,.5):vec3(.05,.03,.02),f*(V.z<0.?1.:.5)); }`};
export const lake={v:`out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,f:common+`in vec3 vP; out vec4 o; void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; float a=texture(tNoise,vP.xz/420.).r*.6+texture(tNoise,vP.xz/61.).g*.4,b=texture(tNoise,vP.xz/9.).g; vec2 g=texture(tNoise,vP.xz/17.).rg-.5; float sn=smoothstep(.46,.58,a+b*.12-.05); vec3 N=normalize(vec3(g.x*.05,1.,g.y*.05)); float f=.03+.97*pow(1.-max(dot(N,-V),0.),5.); vec3 R=reflect(V,N); R.y=abs(R.y)+.01; float cr=smoothstep(.03,.0,abs(texture(tNoise,vP.xz/240.).g-.5))*.5+smoothstep(.02,.0,abs(texture(tNoise,vP.xz/97.).r-.5))*.35; vec3 ice=mix(vec3(.02,.05,.065),vec3(.45,.55,.6),cr)*skyAmb(vec3(0.,1.,0.)); vec3 c=mix(mix(ice,sky(R,1.5),f*.9),vec3(.80,.85,.92)*(skyAmb(vec3(0.,1.,0.))*.95+sky(normalize(vec3(V.x,.05,V.z)),4.)*.12),sn*.92); o=vec4(aerial(c,d,V),1.); }`};
// flame, smoke and steam on quads that face the camera
export const puff={v:`in vec4 aS; uniform float uTime,uKind; uniform vec3 uAt; uniform vec4 uSz; out vec2 vUv; out float vA,vR; void main(){ vUv=uv*2.-1.; float t=fract(uTime*uSz.w+aS.x); vA=uKind<.5?1.:smoothstep(0.,.18,t)*(1.-t)*(1.-t); vR=aS.y; vec3 c=uAt; float s=uSz.x; if(uKind>.5){ c+=vec3((aS.z-.5)*uSz.z*2.+t*t*uSz.y*.35,t*uSz.y,(aS.w-.5)*uSz.z*2.-t*uSz.y*.12); s*=.35+t*1.5; } vec4 v=viewMatrix*vec4(c,1.); v.xy+=vUv*vec2(s,uKind<.5?s*1.5:s); gl_Position=projectionMatrix*v; }`,
 f:`precision highp float; in vec2 vUv; in float vA,vR; out vec4 o; uniform sampler2D tNoise; uniform float uTime,uKind,uLamp; uniform vec3 uC; void main(){ vec2 p=vUv; if(uKind<.5){ float y=p.y*.5+.5; float n=texture(tNoise,vec2(p.x*.16+vR,p.y*.13-uTime*.42)).g-.5,n2=texture(tNoise,vec2(p.x*.4-vR,p.y*.3-uTime*.8)).r-.5; float x=p.x+n*1.5*y+n2*.5*y; float w=.52*pow(1.-y,.65)*smoothstep(-.02,.12,y); float f=smoothstep(w,w*.25,abs(x))*smoothstep(1.,.55,y+n2*.5); vec3 c=mix(vec3(7.,1.5,.16),vec3(13.,7.5,2.2),f*smoothstep(.75,.1,y)); o=vec4(c*f,f*.55); return; }
  float n=texture(tNoise,p*.13+vR*7.+uTime*.012).g*.6+texture(tNoise,p*.31-vR*3.-uTime*.02).r*.4; float r=length(p); float a=smoothstep(1.,.1,r+(n-.5)*1.5)*vA; o=vec4(uC*a,a); }`};

// ---- the van, modelled and lit in Blender: drawn paint on the body, everything else by material number
export const paint={v:`in vec3 aC; in float aK,aL; in vec2 aT; out vec3 vP,vN,vC,vO; out vec2 vT; out float vL; flat out int vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vO=position; vN=mat3(modelMatrix)*normal; vC=pow(aC,vec3(2.2)); vL=pow(aL,1.5); vT=aT; vK=int(aK+.5); gl_Position=projectionMatrix*viewMatrix*w; }`,
 cut:`precision highp float; in vec2 vT; flat in int vK; out vec4 o; uniform sampler2D tVanB; void main(){ if((vK==0||vK==10)&&texture(tVanB,vT).b<.15) discard; o=vec4(gl_FragCoord.z,0.,0.,1.); }`,
 f:common+`in vec3 vP,vN,vC,vO; in vec2 vT; in float vL; flat in int vK; out vec4 o; uniform sampler2D tVanA,tVanB; uniform float uPane;
 float ggx(vec3 N,vec3 H,float r){ float a=r*r,a2=a*a,n=max(dot(N,H),0.),d=n*n*(a2-1.)+1.; return a2/(PI*d*d); }
 vec3 env(vec3 R,float r,vec3 P){ float l=1.+r*7.; vec3 s=sky(normalize(vec3(R.x,abs(R.y)*.97+.015,R.z)),l); float g=smoothstep(.03+r*.25,-.03-r*.25,R.y); vec3 ice=mix(vec3(.035,.085,.105)*skyAmb(vec3(0.,1.,0.))*1.6,s,.12+.55*pow(1.-min(abs(R.y),1.),4.)); return mix(s,ice,g); }
 void main(){ vec3 V=vP-cameraPosition; float d=length(V); V/=d; vec3 N=normalize(vN);
  if(uPane>.5){ if(dot(N,V)>0.) N=-N; vec3 R=reflect(V,N); float F=.05+.95*pow(1.-max(dot(N,-V),0.),5.); float sm=texture(tNoise,vO.xy*.7+vO.z*.3).g; float fr=smoothstep(.10,.0,min(abs(vO.y-1.42),abs(vO.y-1.85)))*.10+smoothstep(.55,.75,sm)*.05; vec3 c=env(R,.04,vP)*F+skyAmb(N)*fr+uSunCol*min(ggx(N,normalize(uSun-V),.09),60.)*F*.5*shadowAt(vP+N*.05); o=vec4(c,1.-(1.-F)*(1.-fr)*.80); return; }
  vec3 a=vC; float r=.6,f0=.04,ao=vL,met=0.; float n1=texture(tNoise,vO.xz*.9+vO.y*.4).g,n2=texture(tNoise,vO.xy*3.1+vO.z*2.3).r;
  if(vK==0||vK==10){ vec4 b=texture(tVanB,vT); if(b.b<.15) discard;
    if(vK==0){ vec3 q=dFdx(vP),w=dFdy(vP); vec2 u=dFdx(vT),v=dFdy(vT); float s=u.x*v.y-v.x*u.y; vec3 Tn=(q*v.y-w*u.y)*sign(s),Bn=(q*v.x-w*u.x)*sign(s); Tn=normalize(Tn+1e-9); Bn=normalize(Bn+1e-9); vec2 h=(b.rg*255.-128.)/127.; N=normalize(N+(Tn*h.x+Bn*h.y)*smoothstep(26.,7.,d)); a=pow(texture(tVanA,vT).rgb,vec3(2.2)); float gl=(b.b-.3)/.7; r=mix(.78,.20,gl); f0=.045*smoothstep(.1,.5,gl)+.012; } else r=.7; }
  else if(vK==2){ float ru=smoothstep(.56,.68,n1*.55+n2*.45+(1.-ao)*.06); a=mix(a*(.9+.2*n2),vec3(.13,.05,.022)*(.6+.8*n2),ru); r=mix(.34,.85,ru); }
  else if(vK==3){ met=1.; float ru=smoothstep(.50,.66,n1*.5+n2*.5); a=mix(a,vec3(.17,.075,.035)*(.6+.8*n2),ru*.8*step(vO.y,.8)); met=1.-ru*.8*step(vO.y,.8); r=mix(.22,.8,1.-met)+.12*n2; }
  else if(vK==4){ r=.62; a*=.8+.5*n2; }
  else if(vK==6){ r=.08; f0=.06; a*=1.25; }
  else if(vK==7){ float g=texture(tNoise,vec2(vO.x*.35+vO.z*.33,(vO.y+vO.z*.7+vO.x*.02)*5.)).r; a*=.55+.9*g; r=.75; }
  else if(vK==8){ float w=sin(vO.x*900.+n2*9.)*sin((vO.y+vO.z)*900.)*smoothstep(7.,2.,d); a*=.72+.55*n1+.10*w; r=.92; f0=.02; }
  else if(vK==9){ r=.72; }
  if(vK!=0&&vK!=10&&vK!=9){ float salt=smoothstep(1.0,.35,vP.y+(n1-.5)*.7)*(.25+.55*smoothstep(.40,.62,n2)); a=mix(a,vec3(.34,.33,.31),salt*.55); r=mix(r,.9,salt); met*=1.-salt*.6; }
  if((vK==2||vK==8||vK==7)&&vP.y>1.9){ float fr=smoothstep(.70,.98,normalize(vN).y)*smoothstep(.44,.62,n1*.7+n2*.3); a=mix(a,vec3(.80,.84,.90),fr*(vK==2?.55:.40)); r=mix(r,.9,fr); }
  if(dot(N,V)>.05) N=normalize(N-V*(dot(N,V)*1.02));
  float nl=max(dot(N,uSun),0.),nv=max(dot(N,-V),.02),sh=vK==9||vK==10?shadowAt(vP+N*.05):shadowAt(vP+N*.03); vec3 R=reflect(V,N),H=normalize(uSun-V); float fr=pow(1.-nv,5.);
  vec3 F0=mix(vec3(f0),a,met),F=F0+(max(vec3(1.-r),F0)-F0)*fr; vec3 am=mix(skyAmb(N),skyAmb(vec3(0.,1.,0.))*vec3(.40,.55,.60),smoothstep(.1,-.8,N.y)*.7);
  float so=clamp(pow(nv+ao,2.*r+.3)-1.+ao,0.,1.); vec3 c=a*(1.-met)*(uSunCol*nl*sh/PI+am*ao);
  if(vK==8) c+=a*am*ao*fr*.8; c+=env(R,r,vP)*F*so+uSunCol*sh*nl*min(ggx(N,H,max(r,.12)),30.)*F/(4.*max(.25,nv)); o=vec4(aerial(c,d,V),1.); }`};
