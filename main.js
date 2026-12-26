import { SEGS, TOTAL, ss, find, place } from './tour.js';
const $=s=>document.querySelector(s),qs=new URLSearchParams(location.search),still=qs.has('still'),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
// phones get the same flight as a pre-rendered film: no 3D work for the phone at all
const film=!still&&(qs.has('film')||matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<700||innerWidth<700);
// ---- text over the flight: segment, in, full, out, gone (0..1 of the segment)
const GO='<a class="btn big" href="#book">Выбрать даты</a>';
const BEATS=[
 ['hero',-1,-1,.35,.6,'','<p>Четыре дня на Ольхоне, пока Байкал прозрачный.<span class="go"> Листайте, и камера полетит по маршруту.</span></p><p class="when"><b>от 89&nbsp;900&nbsp;₽</b><span>февраль и март 2027</span></p>'+GO,'hero'],
 ['city',.10,.20,.72,.84,'Старт в Иркутске','<p>В 9:30 встречаем в аэропорту или на вокзале и сразу выезжаем на север.</p>'],
 ['map',.14,.24,.78,.88,'270 км до Ольхона','<p>5–6 часов в пути, обед в Усть-Ордынском. На остров въезжаем прямо по льду.</p>'],
 ['road',.14,.24,.78,.88,'Едем на «буханке»','<p>УАЗ с печкой всё время рядом: замёрзли, сели, согрелись, поехали дальше.</p>'],
 ['hotel',.08,.15,.33,.40,'Живём у воды','<p>Бутик-отель «Порт Ольхон», Хужир. До берега 40&nbsp;метров.</p>'],
 ['hotel',.60,.67,.95,1,'Номер с видом','<p>Барнхаус на двоих: 30&nbsp;м², окно в два этажа, своя терраса.</p>'],
 ['ice',.08,.16,.42,.52,'Лёд насквозь','<p>Белые стены в глубине&nbsp;— это трещины, светлые диски&nbsp;— пузыри газа со дна.</p>'],
 ['ice',.62,.70,.88,.96,'Торосы','<p>Лёд сжимает, он ломается и встаёт на ребро. Против солнца обломки бирюзовые.</p>'],
 ['hoboy',.16,.25,.76,.88,'Мыс Хобой','<p>Северный край Ольхона. За ним открытый Байкал и самое широкое место озера, 79,5&nbsp;км.</p>'],
 ['grotto',.18,.27,.66,.76,'Ледяной грот','<p>Осенью волны забрызгивают скалы, и своды обрастают льдом. Заходим пешком, в ледоступах.</p>'],
 ['ogoy',.50,.60,.86,.95,'Ступа на Огое','<p>Стоит на вершине острова. Её обходят по часовой стрелке, а вокруг во все стороны лёд.</p>'],
 ['bath',.26,.40,2,3,'Баня и звёзды','<p>Последний вечер: парная, горячая купель и огонь на террасе.</p>'+GO],
].map(([id,a,b,c,d,h,t,x])=>{const s=SEGS.find(s=>s.id===id),e=document.createElement('section');e.className='beat'+(x==='hero'?' hero':'');e.innerHTML=(h?`<h2>${h}</h2>`:'')+t;$('#beats').append(e);return{e,a:s.a+a*s.vh,b:s.a+b*s.vh,c:s.a+c*s.vh,d:s.a+d*s.vh}});
const fly=$('#fly');fly.style.height=`calc(${Math.round(TOTAL*.62)}vh + 100vh)`;
const unit=()=>Math.max((fly.offsetHeight-$('#stage').offsetHeight)/TOTAL,1e-3),pos=()=>Math.min(Math.max(-fly.getBoundingClientRect().top/unit(),0),TOTAL);
// ---- the small map in the corner: which leg of the route and how far along it
const LEGS=["M-16.0,154.0 -12.7,150.7 -9.3,147.1 -5.7,143.5 -2.1,139.8 1.5,136.1 5.1,132.3 8.7,128.7 12.2,125.1 15.5,121.7 18.7,118.5 21.7,115.5 24.4,112.9 26.8,110.5 28.9,108.6 30.6,107.1 31.9,106.0 32.9,105.3 33.6,105.0 34.1,104.8 34.4,104.9 34.6,105.1 34.8,105.4 34.9,105.7 35.1,106.0 35.4,106.1 35.9,106.1 36.6,105.8 37.5,105.2 38.7,104.4 40.0,103.5 41.3,102.5 42.8,101.4 44.3,100.2 45.9,99.0 47.5,97.7 49.2,96.3 50.9,95.0 52.7,93.6 54.5,92.2 56.3,90.8 58.2,89.4 60.0,88.0 61.9,86.6 63.8,85.2 65.8,83.8 67.8,82.4 69.9,80.9 72.0,79.4 74.1,77.9 76.3,76.4 78.4,74.9 80.6,73.4 82.7,71.9 84.8,70.4 87.0,68.9 89.0,67.4", "M89.0,67.4 89.2,66.7 89.3,66.1 89.3,65.4 89.4,64.7 89.4,64.0 89.5,63.3 89.6,62.6 89.7,62.0 89.8,61.3 89.9,60.7 90.1,60.0 90.3,59.5 90.6,58.9 91.0,58.4 91.4,58.0 91.9,57.6 92.4,57.3 93.0,57.0 93.6,56.8 94.3,56.6 94.9,56.4 95.6,56.2 96.4,55.9 97.1,55.6 97.9,55.3 98.7,54.8 99.4,54.3 100.2,53.7 101.0,52.9 101.9,52.0 102.8,51.0 103.7,49.9 104.7,48.7 105.6,47.5 106.6,46.2 107.6,45.0 108.5,43.8 109.5,42.6 110.4,41.6 111.3,40.6 112.2,39.7 113.0,39.0 113.8,38.4 114.5,38.0 115.1,37.8 115.7,37.6 116.3,37.5 116.9,37.4 117.5,37.4 118.1,37.3 118.7,37.3 119.3,37.2 120.0,37.0 120.7,36.7 121.5,36.3 122.3,35.7 123.2,35.0 124.1,34.1 125.2,33.1 126.2,32.1 127.3,30.9 128.5,29.7 129.6,28.4 130.8,27.2 131.9,26.0 133.0,24.8 134.1,23.7 135.1,22.7 136.1,21.8 137.0,21.0 137.8,20.4 138.6,19.8 139.4,19.4 140.1,19.0 140.8,18.7 141.5,18.4 142.1,18.2 142.8,18.0 143.4,17.8 144.1,17.6 144.7,17.4 145.3,17.2 146.0,16.9 146.7,16.7", "M146.7,16.7 145.4,17.1 144.1,17.4 142.8,17.7 141.6,17.9 140.4,18.1 139.2,18.3 137.9,18.6 136.7,18.9 135.4,19.3 134.0,19.8 132.6,20.3 131.2,21.1 129.6,21.9 128.0,23.0 126.3,24.3 124.4,25.8 122.5,27.4 120.5,29.3 118.4,31.2 116.3,33.2 114.2,35.3 112.1,37.5 109.9,39.6 107.8,41.7 105.8,43.7 103.8,45.6 101.8,47.4 100.0,49.0 98.2,50.5 96.5,52.0 94.8,53.3 93.1,54.7 91.5,56.0 89.9,57.2 88.3,58.4 86.8,59.6 85.2,60.7 83.7,61.8 82.3,62.9 80.8,64.0 79.4,65.0 78.0,66.0 76.6,67.0 75.3,68.0 73.9,68.9 72.6,69.8 71.4,70.7 70.1,71.5 68.9,72.3 67.7,73.1 66.5,73.9 65.4,74.6 64.2,75.2 63.1,75.9 62.1,76.5 61.0,77.0 60.0,77.5 58.9,77.9 57.9,78.3 56.9,78.6 56.0,78.9 55.0,79.1 54.1,79.3 53.2,79.5 52.4,79.7 51.6,79.8 50.9,80.0 50.2,80.2 49.5,80.4 48.9,80.6 48.4,80.9 47.9,81.1 47.6,81.4 47.3,81.6 47.0,81.9 46.8,82.1 46.6,82.3 46.4,82.6 46.2,82.8 46.1,83.0 45.9,83.3 45.7,83.5 45.5,83.7 45.3,84.0", "M45.3,84.0 46.3,83.9 47.4,83.8 48.4,83.7 49.4,83.6 50.5,83.6 51.5,83.5 52.6,83.4 53.6,83.3 54.6,83.2 55.7,83.1 56.8,82.9 57.8,82.7 58.9,82.4 60.0,82.0 61.1,81.6 62.2,81.1 63.4,80.5 64.6,79.8 65.7,79.2 66.9,78.5 68.1,77.7 69.3,77.0 70.5,76.3 71.6,75.5 72.7,74.8 73.9,74.2 74.9,73.6 76.0,73.0 77.0,72.5 78.0,72.0 79.0,71.6 79.9,71.2 80.9,70.7 81.8,70.4 82.7,70.0 83.6,69.6 84.5,69.3 85.4,68.9 86.3,68.5 87.2,68.2 88.1,67.8 89.0,67.4"];
const STOPS={hero:[0,0,0,1,'Старт в Иркутске'],city:[0,0,0,1,'Иркутск'],map:[0,0,.62,1,'Дорога на остров'],road:[0,.62,1,1,'Ледовая переправа'],hotel:[0,1,1,1,'Хужир'],ice:[1,0,.7,2,'Малое Море'],hoboy:[1,.7,1,2,'Мыс Хобой'],grotto:[1,1,1,2,'Мыс Хобой'],ogoy:[2,0,1,3,'Остров Огой'],bath:[3,0,1,3,'Хужир']};
const P=LEGS.map((d,i)=>{const mk=c=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('class',c);p.setAttribute('pathLength','1');return p};const all=mk('all'),run=mk('run');$('#legs').prepend(all);$('#legs').append(run);return{run,len:all.getTotalLength(),p:all}});
function mini(v){const g=find(v),[l,a,b,day,name]=STOPS[g.id],t=a+(b-a)*ss(.05,.95,(v-g.a)/g.vh),q=P[l].p.getPointAtLength(t*P[l].len);P.forEach((p,i)=>p.run.style.strokeDasharray=`${i<l?1:i===l?t:0} 2`);$('#dot').setAttribute('transform',`translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);const s=`День ${day}`;if($('#mday').textContent!==s)$('#mday').textContent=s;if($('#mname').textContent!==name)$('#mname').textContent=name;$('#mini').classList.toggle('on',v>122)}
let jump=0;
function text(v){if(!Number.isFinite(v))return;for(const{e,a,b,c,d}of BEATS){const o=(b<0?1:ss(a,b,v))*(1-ss(c,d,v));if(o===e._o)continue;e._o=o;e.style.opacity=o;e.style.visibility=o>.01?'visible':'hidden';e.style.transform=calm?'':`translateY(${(v<b?1-o:o-1)*26}px)`}
  $('#hint').style.opacity=v>12?0:1;mini(v)}
const bar=()=>{const r=fly.getBoundingClientRect(),k=$('#book').getBoundingClientRect();const end=r.bottom<innerHeight*.9;$('#top').classList.toggle('on',end);$('#deal').classList.toggle('on',end&&!(k.top<innerHeight*.75&&k.bottom>120))};addEventListener('scroll',bar,{passive:true});bar();
const ready=()=>$('#load').classList.add('off'),pct=x=>$('#pct').textContent=Math.round(x*100);
async function live(){
  await Promise.race([Promise.all([document.fonts.load('700 40px Unbounded','По льду'),document.fonts.load('600 40px Onest','Хужир')]),new Promise(r=>setTimeout(r,4000))]);
  const{createWorld}=await import('./world.js'),W=await createWorld($('#gl'),{dpr:still?+(qs.get('dpr')||1):0,onProgress:pct}),st=$('#stage');
  const size=()=>W.resize(st.clientWidth,st.clientHeight);size();if(still)addEventListener('resize',size);const asp=()=>st.clientWidth/st.clientHeight;
  if(still){W.clear=qs.has('clear');$('#load').remove();window.__shot=async s=>{let[v,t]=s.split(',').map(Number);if(s.includes(':')){const[a,b]=s.split(':'),g=SEGS.find(x=>x.id===a);v=g.a+g.vh*+b;t=NaN}const g=find(v),S=await W.site(g.site);text(v);place(W,S,g,v,t||3+v*.02,asp(),0,0,qs.has('calm'));W.render(S,t||3+v*.02);W.R.getContext().finish()};return}
  await W.site('shaman');
  const sc_={};let at_='',redo=0,held=null;W.top=W.scale;W.soft=.3; // live 3D melts one place into the next, so it needs only a light squall
  addEventListener('resize',()=>{redo=1});let last=0,t0=0,n=0,acc=0,frames=0,cur=pos(),mx=0,my=0,sx=0,sy=0;addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1}});
  const tick=now=>{requestAnimationFrame(tick);if(document.hidden||fly.getBoundingClientRect().bottom<0){last=0;return}if(!last){last=now;t0||=now;return}const raw=now-last,dt=Math.min(raw,100)/1000;last=now;
    const tg=pos();if(jump||Math.abs(tg-cur)>700){cur=tg;jump=0}cur+=(tg-cur)*(calm?1:1-Math.exp(-dt*4.2));const f=1-Math.exp(-dt*2.5);sx+=(mx-sx)*f;sy+=(my-sy)*f;const time=(now-t0)/1000,g=find(cur);text(cur);
    // resizing empties the canvas, so it only ever happens right before a render
    const S=W.cache[g.site]?.v;if(!S){W.site(g.site);if(redo){redo=0;size()}const h=held||{S:W.cache.shaman.v,g:SEGS[0]};place(W,h.S,h.g,Math.min(Math.max(cur,h.g.a),h.g.b-.01),time,asp(),sx,sy,calm);W.render(h.S,calm?3:time);return}
    if(held&&held.g!==g)W.snap();held={S,g};
    if(g.site!==at_){at_=g.site;n=acc=0;const k=sc_[at_]??=W.top;if(k!==W.scale){W.setScale(k);redo=1}}if(redo){redo=0;size()}
    W.mix.value=Math.max(0,W.mix.value-dt/.6);place(W,S,g,cur,time,asp(),sx,sy,calm);W.render(S,calm?3:time);
    // slower GPU: lower the resolution step by step
    if(++frames>20&&raw<400){acc+=Math.min(raw,120);if(++n===45){const ms=acc/n;if(ms>24&&W.scale>.6){W.setScale(sc_[at_]=Math.max(.6,W.scale*(ms>45?.7:.84)));redo=1}n=acc=0}}if(frames===3)ready()};
  requestAnimationFrame(tick);
  for(const s of['city','map','road','hotel','hoboy','grotto','ogoy','bath']){await new Promise(r=>setTimeout(r,500));await W.warm(await W.site(s))}
}
// The film is cut into chapters. Files stay in memory, but only three players live at a time: phones have few video decoders.
async function movie(){
  $('#gl')?.remove();const box=$('#film'),FPS=30,V=SEGS.map(s=>({s}));
  const fetchFile=(m,on)=>m.file??=(async()=>{const r=await fetch(`film-${m.s.id}.mp4`);if(!r.ok)throw Error(m.s.id);const size=+r.headers.get('content-length')||0,rd=r.body.getReader(),parts=[];let got=0;for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;on&&on(size?Math.min(got/size,1):.5)}return URL.createObjectURL(new Blob(parts,{type:'video/mp4'}))})().catch(e=>{m.file=undefined;m.bad=(m.bad||0)+1;throw e});
  const wake=e=>{const p=e.play();return p?p.then(()=>e.pause()).catch(()=>{}):0};
  const open=(m,on)=>m.player??=(async()=>{const src=await fetchFile(m,on),e=document.createElement('video');e.muted=e.playsInline=true;e.setAttribute('playsinline','');e.setAttribute('muted','');e.preload='auto';e.disablePictureInPicture=true;e.className='v-'+m.s.id;e.src=src;box.append(e);await new Promise((ok,no)=>{e.onloadeddata=ok;e.onerror=()=>no(Error('video'));setTimeout(ok,6000);e.load()});await Promise.race([wake(e),new Promise(r=>setTimeout(r,800))]);m.n=Math.max(1,Math.round((e.duration||1)*FPS));m.f=-1;m.e=e})().catch(x=>{m.player=undefined;throw x});
  const close=m=>{const e=m.e;m.e=m.player=undefined;e.remove();e.removeAttribute('src');e.load()};
  addEventListener('touchend',()=>V.forEach(m=>m.e&&wake(m.e)),{once:true,passive:true});
  const first=V[SEGS.indexOf(find(pos()))];await open(first,pct);
  let last=0,cur=pos(),shown=null;
  const tick=now=>{requestAnimationFrame(tick);const dt=Math.min(now-(last||now),100)/1000;last=now;if(document.hidden||fly.getBoundingClientRect().bottom<0)return;
    const tg=pos();if(jump||Math.abs(tg-cur)>500){cur=tg;jump=0}cur+=(tg-cur)*(calm?1:1-Math.exp(-dt*7));text(cur);
    const g=find(cur),i=SEGS.indexOf(g);V.forEach((m,j)=>{if(Math.abs(i-j)<2){if(!m.player&&(m.bad||0)<4&&(j===i||V[i].e))open(m).catch(()=>{})}else if(m.e&&m!==shown)close(m)});
    const m=V[i],e=m.e;if(!e){box.classList.add('wait');return}
    // one seek at a time: a fast swipe skips frames, it never queues them
    const f=Math.min(m.n-1,Math.max(0,Math.round((cur-g.a)/g.vh*(m.n-1))));if(m.f!==f&&!e.seeking){m.f=f;e.currentTime=(f+.5)/FPS}
    else if(shown!==m&&!e.seeking){shown?.e?.classList.remove('on');e.classList.add('on');shown=m;box.classList.remove('wait')}};
  requestAnimationFrame(tick);setTimeout(ready,150);
  for(const m of V)await fetchFile(m).catch(()=>{});
}
// no WebGL, or the 3D did not start: show the same flight as a film
(film?movie():live().catch(e=>{console.warn('3D is off, playing the film',e);return movie()})).catch(e=>{console.error(e);$('#pct').textContent='';$('#msg').textContent='Не получилось запустить полёт. Программа, даты и цены есть ниже.'});
// ---- booking
const DATES=['11–14 февраля','18–21 февраля','25–28 февраля','4–7 марта','11–14 марта'],PRICE=89900,SOLO=24000,rub=n=>n.toLocaleString('ru-RU').replace(/\s/g,'\u00a0')+'\u00a0₽';
$('#dates').innerHTML=DATES.map((d,i)=>`<label><input type="radio" name="date" id="d${i}" value="${d}"${i===0?' checked':''}><span>${d}</span></label>`).join('');
let n=2;const F=$('#form'),calc=()=>{const solo=F.room.value==='1',one=PRICE+(solo?SOLO:0);$('#n').textContent=n;$('#total').textContent=rub(one*n);$('#per').textContent=`${rub(one)} с человека, предоплата 20%`;$('#less').disabled=n<=1;$('#more').disabled=n>=10};
$('#less').onclick=()=>{n=Math.max(1,n-1);calc()};$('#more').onclick=()=>{n=Math.min(10,n+1);calc()};F.onchange=calc;calc();
F.onsubmit=e=>{e.preventDefault();const c=$('#contact').value.trim();if(!c){$('#done').textContent='Напишите телефон или Telegram, чтобы было куда ответить.';$('#contact').focus();return}$('#done').textContent=`${$('#name').value.trim()?$('#name').value.trim()+', з':'З'}аявка на ${F.date.value} собрана. Это демо, поэтому она никуда не отправлена.`};
// a new version of the page keeps what was typed
const hot=window.claude?.hot;hot?.snapshot?.(()=>({n,d:F.date.value,r:F.room.value,name:$('#name').value,contact:$('#contact').value}));hot?.ready?.(s=>{if(!s?.d)return;n=s.n;F.date.value=s.d;F.room.value=s.r;$('#name').value=s.name;$('#contact').value=s.contact;calc()});
