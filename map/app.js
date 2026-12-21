'use strict';
// 반짝 추억지도 v1.0 — 지구 → 우리나라 → 서울 → 실제 지도(동네·나라), 사진은 이 기기(IndexedDB)에만 저장
const $=id=>document.getElementById(id);
const RAINBOW=['#ff6b6b','#ffa53b','#ffd23f','#6fdc7c','#4cb5ff','#6c7ef0','#b07cf0'];
const KINDS=[['⭐','기타'],['🛝','놀이터'],['🏞️','공원'],['🌊','바다'],['⛰️','산'],['🦁','동물원'],['🎡','놀이공원'],['🏛️','박물관'],['🍽️','맛집'],['🏠','가족 집'],['🏫','유치원'],['✈️','여행']];
const KR='410';
// 시·도 표시 이름(현재 명칭)과 그림
const PROV={'11':['서울','🏙️'],'21':['부산','🌊'],'22':['대구','🍎'],'23':['인천','✈️'],'24':['광주','🎨'],'25':['대전','🚀'],'26':['울산','🐋'],'29':['세종','🏛️'],
 '31':['경기','🏰'],'32':['강원','⛰️'],'33':['충북','🌽'],'34':['충남','🌾'],'35':['전북','🍚'],'36':['전남','🍵'],'37':['경북','🏯'],'38':['경남','🚢'],'39':['제주','🍊']};
const PROVFULL={'32':'강원특별자치도','35':'전북특별자치도'};
// 나라 이름(자주 가는 곳 위주, 나머지는 영어 이름)
let KO={};const KO_SHORT={'410':'우리나라','408':'북한','392':'일본','156':'중국','158':'대만','792':'터키','344':'홍콩','446':'마카오','704':'베트남','764':'태국','608':'필리핀','458':'말레이시아','702':'싱가포르','360':'인도네시아',
 '116':'캄보디아','418':'라오스','104':'미얀마','496':'몽골','356':'인도','462':'몰디브','316':'괌','580':'사이판(북마리아나)','585':'팔라우','036':'호주','554':'뉴질랜드','242':'피지',
 '840':'미국','124':'캐나다','484':'멕시코','076':'브라질','032':'아르헨티나','152':'칠레','604':'페루','826':'영국','250':'프랑스','276':'독일','380':'이탈리아','724':'스페인',
 '620':'포르투갈','756':'스위스','040':'오스트리아','528':'네덜란드','056':'벨기에','208':'덴마크','752':'스웨덴','578':'노르웨이','246':'핀란드','352':'아이슬란드','372':'아일랜드',
 '203':'체코','348':'헝가리','616':'폴란드','300':'그리스','643':'러시아','818':'이집트','784':'아랍에미리트','682':'사우디아라비아','634':'카타르','376':'이스라엘',
 '710':'남아공','404':'케냐','504':'모로코','398':'카자흐스탄','860':'우즈베키스탄','191':'크로아티아','010':'남극'};

let W50,W110,PROVS,GUS,mems=[],imgCache={},thumbBmp={};
const stack=[];               // 보기 단계: {t:'globe'|'korea'|'seoul'|'real', ...}
const cur=()=>stack[stack.length-1];

/* ---------- 저장소(IndexedDB) ---------- */
let db;
function openDB(){return new Promise((ok,no)=>{const r=indexedDB.open('banjjak-map',1);
 r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('mem',{keyPath:'id'});d.createObjectStore('img',{keyPath:'id'})};
 r.onsuccess=()=>{db=r.result;ok()};r.onerror=()=>no(r.error)})}
function tx(store,mode,fn){return new Promise((ok,no)=>{const t=db.transaction(store,mode);const s=t.objectStore(store);let res;const q=fn(s);if(q)q.onsuccess=()=>res=q.result;t.oncomplete=()=>ok(res);t.onerror=()=>no(t.error)})}
const getAll=s=>tx(s,'readonly',st=>st.getAll());
const put=(s,v)=>tx(s,'readwrite',st=>st.put(v));
const del=(s,k)=>tx(s,'readwrite',st=>st.delete(k));
const getOne=(s,k)=>tx(s,'readonly',st=>st.get(k));
async function imgURL(id,thumb){const k=id+(thumb?'t':'');if(imgCache[k])return imgCache[k];const r=await getOne('img',id);if(!r)return '';
 return imgCache[k]=URL.createObjectURL(thumb?r.thumb:r.blob)}

/* ---------- 지역 판정 ---------- */
function nearest(fs,p,maxRad){let best=null,bd=1e9;for(const f of fs){const d=d3.geoDistance(p,d3.geoCentroid(f));if(d<bd){bd=d;best=f}}return bd<=maxRad?best:null}
function classify(lat,lng){
 const p=[lng,lat];let prov=PROVS.find(f=>d3.geoContains(f,p));
 // 해안·섬은 단순화한 경계 밖일 수 있음 → 우리나라 근처면 가장 가까운 시·도
 if(!prov&&lat>32.8&&lat<38.7&&lng>124.4&&lng<131.0){const c=W50.find(f=>d3.geoContains(f,p));if(!c||c.id===KR)prov=nearest(PROVS,p,0.012)}
 if(prov){let gu=null;if(prov.properties.code==='11')gu=GUS.find(f=>d3.geoContains(f,p))||nearest(GUS,p,0.002);
  return {country:KR,prov:prov.properties.code,gu:gu&&gu.properties.code}}
 let c=W50.find(f=>d3.geoContains(f,p))||nearest(W50,p,0.12);
 return {country:c?String(c.id):'',prov:null,gu:null}}
const countryName=id=>{id=String(id);if(KO[id])return KO[id];const f=W50.find(x=>String(x.id)===id);return f?(KO['x'+f.properties.name]||f.properties.name):'어딘가'};

/* ---------- 시작 ---------- */
async function boot(){
 const [w50,w110,kp,sg,ko]=await Promise.all(['data/world-50m.json','data/world-110m.json','data/kr-prov.json','data/seoul-gu.json','data/ko-names.json'].map(u=>fetch(u).then(r=>r.json())));
 KO=Object.assign(ko,KO_SHORT);
 W50=topojson.feature(w50,w50.objects.countries).features.filter(f=>f.id!=null||f.properties.name);
 W50.forEach(f=>{if(f.id==null)f.id='x'+f.properties.name});
 W110=topojson.feature(w110,w110.objects.countries).features;
 PROVS=topojson.feature(kp,kp.objects[Object.keys(kp.objects)[0]]).features;
 GUS=topojson.feature(sg,sg.objects[Object.keys(sg.objects)[0]]).features;
 await openDB();mems=await getAll('mem');
 for(const m of mems)loadThumb(m);
 updStars();
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
 history.replaceState({d:0,o:0},'');
 go({t:'globe'},true);
 setTimeout(()=>{$('hint').style.opacity=0},4500);
}
async function loadThumb(m){if(!m.imgs||!m.imgs.length||thumbBmp[m.id])return;try{const r=await getOne('img',m.imgs[0]);if(r){thumbBmp[m.id]=await createImageBitmap(r.thumb);gdirty=true}}catch(e){}}
function updStars(){$('nstar').textContent=mems.length}

/* ---------- 보기 전환 ---------- */
function go(v,noHist){stack.push(v);if(!noHist)history.pushState({d:stack.length-1,o:0},'');show()}
function up(){if(stack.length>1)history.back()}
// 열린 창(사진 보기·넣기 등)도 뒤로가기 한 칸. 상태 = {d:보기 단계, o:열린 창 수}
const ovs=[];
function openOv(id,replace){$(id).classList.remove('hide');ovs.push(id);const st={d:stack.length-1,o:ovs.length};if(replace)history.replaceState(st,'');else history.pushState(st,'')}
window.addEventListener('popstate',e=>{const s=e.state||{d:0,o:0};const n=s.o||0;
 while(ovs.length>n){const id=ovs.pop();if(id==='pick')pickDone();else $(id).classList.add('hide')}
 const d=Math.max(0,s.d||0);if(stack.length-1>d){stack.length=d+1;show()}});
$('up').onclick=up;
$('home').onclick=()=>{const n=stack.length-1;if(n>0)history.go(-n)};
const HINTS={korea:'가 본 곳을 톡 누르면 들어가요',seoul:'구를 톡 누르면 동네 지도가 나와요',real:'사진을 누르면 추억이 나와요 · 두 손가락으로 오므리면 위로'};const hinted={};
function show(){
 const v=cur();if(HINTS[v.t]&&!hinted[v.t]){hinted[v.t]=1;setTimeout(()=>hint(HINTS[v.t]),300)}
 $('globe').classList.toggle('hide',v.t!=='globe');
 $('svgv').classList.toggle('hide',v.t!=='korea'&&v.t!=='seoul');
 $('leaf').classList.toggle('hide',v.t!=='real');
 $('up').classList.toggle('hide',stack.length<2);
 $('home').classList.toggle('hide',stack.length<3);
 document.body.classList.toggle('light',v.t!=='globe');
 $('attr').textContent=v.t==='real'?'':v.t==='globe'?'Natural Earth':'통계청 행정구역 경계';
 if(v.t==='globe'){$('title').textContent='지구';globeResize();gdirty=true}
 else if(v.t==='korea'){$('title').textContent='우리나라';drawSVG('korea')}
 else if(v.t==='seoul'){$('title').textContent='서울';drawSVG('seoul')}
 else showReal(v);
}
// 지역 들어가기
function enterCountry(f){const id=String(f.id);if(id===KR)go({t:'korea'});else go({t:'real',title:countryName(id),feat:f})}
function enterProv(code){if(code==='11')go({t:'seoul'});else{const f=PROVS.find(x=>x.properties.code===code);go({t:'real',title:PROVFULL[code]||f.properties.name,feat:f})}}
function enterGu(code){const f=GUS.find(x=>x.properties.code===code);go({t:'real',title:f.properties.name,feat:f})}

/* ---------- 색칠: 간 곳 순서대로 무지개 ---------- */
function visitedColors(key){const order=[];[...mems].sort((a,b)=>a.created-b.created).forEach(m=>{const k=m[key];if(k&&!order.includes(k))order.push(k)});
 const c={};order.forEach((k,i)=>c[k]=RAINBOW[i%7]);return c}
function groupBy(key){const g={};for(const m of mems){const k=m[key];if(!k)continue;(g[k]=g[k]||[]).push(m)}for(const k in g)g[k].sort((a,b)=>b.date.localeCompare(a.date));return g}

/* ---------- 1. 지구본 (canvas) ---------- */
// 지구본에 늘 보이는 나라 이름 자리 (우리나라는 제주 아래 바다 쪽, 일본은 오른쪽 바다 쪽에 써서 겹치지 않게)
const GLABEL={'410':[127.6,31.6],'392':[139.5,41.8],'156':[103,34],'840':[-99,39],'704':[107.5,13.5],'484':[-102,23.5],'643':[96,62],'124':[-102,58],'276':[10.4,51.2],'250':[2.4,46.6],'792':[35,39.2]};
let gHits=[];
const cv=$('globe'),cx=cv.getContext('2d');let gW,gH,dpr,gk=1,rot=[-127.8,-34,0],gdirty=true,moving=false,vel=[0,0];
const proj=d3.geoOrthographic().clipAngle(90).precision(.6);
const STARS=Array.from({length:90},()=>[Math.random(),Math.random(),Math.random()*1.6+.4]);
function globeResize(){dpr=Math.min(devicePixelRatio||1,2);gW=innerWidth;gH=innerHeight;cv.width=gW*dpr;cv.height=gH*dpr;gdirty=true}
function gBase(){return Math.min(gW*.94,gH-80)*0.47}
function drawGlobe(){
 const s=gBase()*gk;proj.scale(s).translate([gW/2,gH/2+30]).rotate(rot);
 cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,gW,gH);
 cx.fillStyle='#fff';for(const [x,y,r] of STARS){cx.globalAlpha=.35+.4*r/2;cx.beginPath();cx.arc(x*gW,y*gH,r,0,7);cx.fill()}cx.globalAlpha=1;
 const path=d3.geoPath(proj,cx);
 // 바다
 const [tx0,ty0]=proj.translate();const g=cx.createRadialGradient(tx0-s*.3,ty0-s*.35,s*.1,tx0,ty0,s);
 g.addColorStop(0,'#8fd8ff');g.addColorStop(1,'#2f8fe0');cx.fillStyle=g;cx.beginPath();path({type:'Sphere'});cx.fill();
 cx.strokeStyle='rgba(255,255,255,.18)';cx.lineWidth=1;cx.beginPath();path(d3.geoGraticule10());cx.stroke();
 const col=visitedColors('country');const fs=moving?W110:W50;
 const byCol={};for(const f of fs){const id=String(f.id);const c=col[id]||(id===KR?'#ffe3ef':'#fbf3d9');(byCol[c]=byCol[c]||[]).push(f)}
 for(const c in byCol){cx.beginPath();for(const f of byCol[c])path(f);cx.fillStyle=c;cx.fill()}
 cx.strokeStyle='rgba(120,100,60,.45)';cx.lineWidth=.6;cx.beginPath();for(const f of fs)path(f);cx.stroke();
 // 우리나라 테두리 강조
 const kr=W50.find(f=>String(f.id)===KR);cx.strokeStyle='#ff5a8a';cx.lineWidth=2.5;cx.beginPath();path(kr);cx.stroke();
 // 나라별 사진 동그라미 + 이름
 const center=proj.invert([gW/2,gH/2+30]);const grp=groupBy('country');
 cx.textAlign='center';cx.textBaseline='middle';gHits=[];
 const labels=new Set([KR,...Object.keys(grp),...Object.keys(GLABEL)]);const placed=[],boxes=[];
 for(const id of labels){const list=grp[id];let ll;
  if(list){ll=[d3.mean(list,m=>m.lng),d3.mean(list,m=>m.lat)]}else ll=GLABEL[id]||GLABEL[KR];
  if(d3.geoDistance(ll,center)>1.45)continue;let [x,y]=proj(ll);const r=Math.max(18,Math.min(34,10+gk*8));
  // 가까운 나라끼리 겹치지 않게 옆으로 비킴
  if(list){for(let tries=0;tries<6&&placed.some(q=>Math.hypot(q[0]-x,q[1]-y)<2*r+8);tries++)x+=(tries%2?-1:1)*(2*r+10)*(tries+1);
   placed.push([x,y])}
  if(list){gHits.push([x-r,y-2*r-6,x+r,y,id]);const b=thumbBmp[list[0].id];
   cx.save();cx.beginPath();cx.arc(x,y-r-6,r,0,7);cx.fillStyle='#fff';cx.shadowColor='rgba(0,0,0,.4)';cx.shadowBlur=6;cx.fill();cx.restore();
   cx.save();cx.beginPath();cx.arc(x,y-r-6,r-4,0,7);cx.clip();if(b){const sc=Math.max((2*r)/b.width,(2*r)/b.height);cx.drawImage(b,x-b.width*sc/2,y-r-6-b.height*sc/2,b.width*sc,b.height*sc)}else{cx.fillStyle='#ffd23f';cx.fill()}cx.restore();
   cx.beginPath();cx.moveTo(x-6,y-10);cx.lineTo(x+6,y-10);cx.lineTo(x,y);cx.fillStyle='#fff';cx.fill();
   if(list.length>1){cx.fillStyle='#ff5a8a';cx.beginPath();cx.arc(x+r*.75,y-2*r,12,0,7);cx.fill();cx.fillStyle='#fff';cx.font='bold 15px sans-serif';cx.fillText(list.length,x+r*.75,y-2*r+1)}
  }
  const fz=Math.round(Math.min(24,13+gk*3));cx.font=`bold ${fz}px "Jua",sans-serif`;const tw=cx.measureText(countryName(id)).width;const ly=list?y+12:y;const bx=[x-tw/2,ly-fz/2-1,x+tw/2,ly+fz/2+1];
  if(boxes.some(q=>bx[0]<q[2]&&bx[2]>q[0]&&bx[1]<q[3]&&bx[3]>q[1]))continue;boxes.push(bx);gHits.push([bx[0]-6,bx[1]-6,bx[2]+6,bx[3]+6,id]);cx.lineWidth=4;cx.strokeStyle='rgba(20,30,80,.75)';cx.strokeText(countryName(id),x,ly);cx.fillStyle='#fff';cx.fillText(countryName(id),x,ly);
 }
}
(function loop(){const v=cur();
 if(v&&v.t==='globe'){if(!ptrs.size&&(Math.abs(vel[0])>.01||Math.abs(vel[1])>.01)){rot[0]+=vel[0];rot[1]=Math.max(-80,Math.min(80,rot[1]+vel[1]));vel[0]*=.93;vel[1]*=.93;gdirty=true;moving=true}
  else if(!ptrs.size&&moving){moving=false;gdirty=true}
  if(gdirty&&W50){gdirty=false;drawGlobe()}}
 requestAnimationFrame(loop)})();
addEventListener('resize',()=>{if(!cur())return;if(cur().t==='globe')globeResize();else if(cur().t!=='real')drawSVG(cur().t)});

// 손가락 조작(지구본·그림 지도 공통): 한 손가락 = 돌리기/옮기기, 두 손가락 = 확대·축소, 톡 = 들어가기
const ptrs=new Map();let tap=null,pinch0=null;
function onDown(e){e.target.setPointerCapture&&e.target.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,[e.clientX,e.clientY]);vel=[0,0];
 if(ptrs.size===1)tap={x:e.clientX,y:e.clientY,t:Date.now(),target:e.target};else{tap=null;const [a,b]=[...ptrs.values()];pinch0={d:Math.hypot(a[0]-b[0],a[1]-b[1]),k:zoomK(),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2],pan:[...svPan]}}}
function onMove(e){if(!ptrs.has(e.pointerId))return;const old=ptrs.get(e.pointerId);const nw=[e.clientX,e.clientY];ptrs.set(e.pointerId,nw);
 if(tap&&Math.hypot(nw[0]-tap.x,nw[1]-tap.y)>12)tap=null;
 if(ptrs.size===2&&pinch0){const [a,b]=[...ptrs.values()];const k=pinch0.k*Math.hypot(a[0]-b[0],a[1]-b[1])/pinch0.d;setZoom(k,[(a[0]+b[0])/2,(a[1]+b[1])/2]);return}
 if(ptrs.size===1&&!tap){const dx=nw[0]-old[0],dy=nw[1]-old[1];
  if(cur().t==='globe'){const f=0.28/gk;rot[0]+=dx*f;rot[1]=Math.max(-80,Math.min(80,rot[1]-dy*f));vel=[dx*f,-dy*f];moving=true;gdirty=true}
  else{svPan[0]+=dx;svPan[1]+=dy;applySV()}}}
function onUp(e){if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);
 if(ptrs.size<2&&pinch0){pinch0=null;afterPinch();tap=null;return}
 if(tap&&ptrs.size===0&&Date.now()-tap.t<600)doTap(tap);tap=null}
for(const el of [cv,$('svgv')]){el.addEventListener('pointerdown',onDown);el.addEventListener('pointermove',onMove);el.addEventListener('pointerup',onUp);el.addEventListener('pointercancel',e=>{ptrs.delete(e.pointerId);pinch0=null;tap=null})}
for(const el of [cv,$('svgv')])el.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoomK()*(e.deltaY<0?1.15:1/1.15),[e.clientX,e.clientY]);clearTimeout(el._w);el._w=setTimeout(afterPinch,350)},{passive:false});
const zoomK=()=>cur().t==='globe'?gk:svK;
let lastMid=null;
function setZoom(k,mid){lastMid=mid;if(cur().t==='globe'){gk=Math.max(.6,Math.min(5,k));gdirty=true;moving=true}
 else{const nk=Math.max(.55,Math.min(4,k));if(pinch0){const r=nk/pinch0.k;svPan=[mid[0]-(pinch0.mid[0]-pinch0.pan[0])*r,mid[1]-(pinch0.mid[1]-pinch0.pan[1])*r]}else{const r=nk/svK;svPan=[mid[0]-(mid[0]-svPan[0])*r,mid[1]-(mid[1]-svPan[1])*r]}svK=nk;applySV()}}
// 크게 벌리면 가운데 지역으로 쑥, 작게 오므리면 한 단계 위로
function afterPinch(){const v=cur();moving=false;gdirty=true;
 const mid=lastMid||[innerWidth/2,innerHeight/2];
 if(v.t==='globe'){if(gk>3.2){const f=globeHit(mid[0],mid[1],40);gk=1.4;if(f)enterCountry(f)}return}
 if(svK<.72){up();return}
 if(svK>2.6){const el=document.elementFromPoint(mid[0],mid[1]);if(el&&el.dataset&&el.dataset.code){enterCode(el)}}}
function doTap(t){const v=cur();
 if(v.t==='globe'){const f=globeHit(t.x,t.y,26);if(f){flash(t.x,t.y);enterCountry(f)}return}
 const el=document.elementFromPoint(t.x,t.y);if(el&&el.dataset&&el.dataset.code){flash(t.x,t.y);enterCode(el)}}
// 톡 누른 곳 찾기: 이름표·사진 → 우리나라 근처(작아서 잘 못 맞힘) → 그 자리 나라
function globeHit(x,y,krPx){const byId=id=>W50.find(f=>String(f.id)===String(id));
 for(const h of gHits)if(x>=h[0]&&x<=h[2]&&y>=h[1]&&y<=h[3])return byId(h[4]);
 const c=proj.invert([gW/2,gH/2+30]),ll=proj.invert([x,y]);if(!ll||d3.geoDistance(ll,c)>1.55)return null;
 const kc=[127.8,36.4];if(d3.geoDistance(kc,c)<1.4){const [kx,ky]=proj(kc);if(Math.hypot(kx-x,ky-y)<krPx*Math.max(1,gk*.8))return byId(KR)}
 return W50.find(f=>d3.geoContains(f,ll))||null}
function enterCode(el){const c=el.dataset.code,k=el.dataset.kind;if(k==='prov')enterProv(c);else if(k==='gu')enterGu(c);else{const f=W50.find(x=>String(x.id)===c);if(f)enterCountry(f)}}
function flash(x,y){for(let i=0;i<5;i++)burst(x,y,'✨',60)}

/* ---------- 2·3. 우리나라 / 서울 (SVG 그림 지도) ---------- */
const NS='http://www.w3.org/2000/svg';const sv=$('svgv');let svK=1,svPan=[0,0],svG;
function applySV(){if(svG)svG.setAttribute('transform',`translate(${svPan[0]},${svPan[1]}) scale(${svK})`)}
function el(tag,attrs,parent){const e=document.createElementNS(NS,tag);for(const k in attrs)e.setAttribute(k,attrs[k]);parent&&parent.appendChild(e);return e}
async function drawSVG(which){
 const w=innerWidth,h=innerHeight;sv.setAttribute('viewBox',`0 0 ${w} ${h}`);sv.innerHTML='';svK=1;svPan=[0,0];
 const feats=which==='korea'?PROVS:GUS,key=which==='korea'?'prov':'gu';
 const proj2=d3.geoMercator().fitExtent([[24,96],[w-24,h-24]],{type:'FeatureCollection',features:feats});const path=d3.geoPath(proj2);
 svG=el('g',{},sv);
 // 주변 나라(우리나라 보기에서만)
 if(which==='korea'){const ctx=['408','392','156','643'];for(const f of W50.filter(f=>ctx.includes(String(f.id)))){const p=el('path',{d:path(f),class:'ctx','data-code':String(f.id),'data-kind':'country'},svG)}
  for(const [id,ll] of [['408',[127,39.9]],['156',[118.3,36.6]],['392',[133.3,34.6]]]){const [x,y]=proj2(ll);if(x<0||x>w||y<90||y>h)continue;const t=el('text',{x,y,'font-size':Math.max(14,Math.min(22,Math.min(w,h)/30)),class:'ctxt'},svG);t.textContent=countryName(id)}}
 const col=visitedColors(key),grp=groupBy(key);
 for(const f of feats){const c=f.properties.code;el('path',{d:path(f),class:'rg',fill:col[c]||'#fffaf0','data-code':c,'data-kind':key},svG)}
 // 이름·그림
 const fsz=Math.max(13,Math.min(22,Math.min(w,h)/(which==='korea'?34:30)));
 for(const f of feats){const c=f.properties.code;let [x,y]=path.centroid(f);
  if(which==='korea'){if(c==='11')y-=fsz*.2;if(c==='31')y+=fsz*1.2;if(c==='23'){x-=fsz*1.2}}
  const name=which==='korea'?PROV[c][1]+' '+PROV[c][0]:f.properties.name.replace(/구$/,'');
  const t=el('text',{x,y,'font-size':(which==='korea'&&['11','29','24','25','22','26','21','23'].includes(c))?fsz*.8:fsz},svG);t.textContent=name;
  const list=grp[c];if(list){const r=fsz*1.05;const gg=el('g',{transform:`translate(${x+fsz*.2},${y-fsz*2.1})`,'data-code':c,'data-kind':key},svG);
   el('circle',{r:r+3,fill:'#fff',style:'filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))','data-code':c,'data-kind':key},gg);
   const cid='c'+c;const cp=el('clipPath',{id:cid},gg);el('circle',{r},cp);
   const im=el('image',{x:-r,y:-r,width:2*r,height:2*r,'clip-path':`url(#${cid})`,preserveAspectRatio:'xMidYMid slice','data-code':c,'data-kind':key},gg);
   imgURL(list[0].imgs[0],true).then(u=>im.setAttribute('href',u));
   if(list.length>1){el('circle',{cx:r*.8,cy:-r*.8,r:fsz*.6,fill:'#ff5a8a',stroke:'#fff','stroke-width':2},gg);const n=el('text',{x:r*.8,y:-r*.8,'font-size':fsz*.7,style:'fill:#fff;stroke:none'},gg);n.textContent=list.length}}
 }
 // 우리나라 보기: 바다 건너 나라 이름
 if(which==='korea')$('title').innerHTML=`우리나라<small>🌈 ${Object.keys(col).length} / 17</small>`;
 else $('title').innerHTML=`서울<small>🌈 ${Object.keys(grp).length} / 25</small>`;
 applySV()}

/* ---------- 4. 실제 지도 (OpenStreetMap) ---------- */
// OpenFreeMap(무료, 키 없음, OSM 자료) 벡터 지도. 지명은 한글 이름(name:ko)을 먼저, 없으면 현지 이름
const STYLE='https://tiles.openfreemap.org/styles/liberty';let styleP=null;
function koStyle(){return styleP||(styleP=fetch(STYLE).then(r=>r.json()).then(st=>{
 for(const l of st.layers){const tf=l.layout&&l.layout['text-field'];if(tf&&JSON.stringify(tf).includes('"name'))l.layout['text-field']=['coalesce',['get','name:ko'],['get','name']]}
 return st}).catch(e=>{styleP=null;throw e}))}
async function mkMap(container){const style=await koStyle();
 const m=new maplibregl.Map({container,style,attributionControl:{compact:true},dragRotate:false,pitchWithRotate:false,touchPitch:false,maxPitch:0,
  localIdeographFontFamily:'"Noto Sans KR","Samsung Sans","Malgun Gothic",sans-serif'});
 m.touchZoomRotate.disableRotation();m.keyboard.disableRotation&&m.keyboard.disableRotation();
 await new Promise(ok=>m.once('load',ok));return m}
// 나라 전체가 아닌 아이에게 익숙한 범위로 보여줄 곳 (해외 영토·날짜변경선)
const BOUNDS={'840':[-125,24,-66,50],'643':[27,41,190,78],'250':[-5,41,10,51.5],'528':[3,50.7,7.3,53.6],'620':[-9.6,36.9,-6.1,42.2],'554':[166,-47.5,179,-34],'724':[-9.5,35.8,4.4,43.9],'578':[4.5,57.8,31.5,71.3],'036':[112,-44,154,-10],'152':[-76,-56,-66,-17.5]};
function crosses(f){const [[w],[e]]=d3.geoBounds(f);return e<w}
function featBounds(f){const id=String(f.id);if(BOUNDS[id]){const b=BOUNDS[id];return [[b[0],b[1]],[b[2],b[3]]]}
 let [[w,s],[e,n]]=d3.geoBounds(f);if(e<w)e+=360;return [[w,s],[e,n]]}
// 테두리 선: 날짜변경선에서 잘린 가장자리는 그리지 않음(가로 줄무늬 방지)
function outlineLines(f){const sh=crosses(f);const lines=[];const g=f.geometry;const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
 const edge=x=>Math.abs(Math.abs(x)-180)<1e-6;
 for(const poly of polys)for(const ring of poly){let cur=[];for(let i=0;i<ring.length;i++){const p=[sh&&ring[i][0]<0?ring[i][0]+360:ring[i][0],ring[i][1]];
   if(i>0&&edge(ring[i][0])&&edge(ring[i-1][0])){if(cur.length>1)lines.push(cur);cur=[p];continue}cur.push(p)}if(cur.length>1)lines.push(cur)}
 return {type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:lines}}}
let LM,LMp=null,marks=[],realStartZoom=0,realBusy=false;
function getLM(){return LMp||(LMp=mkMap('leaf').then(m=>{LM=m;
  m.addSource('outline',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  m.addLayer({id:'outline',type:'line',source:'outline',paint:{'line-color':'#ff5a8a','line-width':4,'line-dasharray':[2,2]}});
  m.on('zoomend',()=>{if(realBusy||cur().t!=='real')return;if(m.getZoom()<=realStartZoom-2)up()});return m}).catch(e=>{LMp=null;throw e}))}
async function showReal(v){$('title').textContent=v.title;let m;
 try{m=await getLM()}catch(e){hint('실제 지도는 인터넷이 필요해요');return}
 if(cur()!==v)return;m.resize();realBusy=true;
 m.getSource('outline').setData(v.feat?outlineLines(v.feat):{type:'FeatureCollection',features:[]});
 if(v.center)m.jumpTo({center:[v.center[1],v.center[0]],zoom:v.zoom||16});else m.fitBounds(featBounds(v.feat),{padding:40,animate:false});
 realStartZoom=m.getZoom();setTimeout(()=>realBusy=false,500);drawMarkers()}
async function drawMarkers(){if(!LM)return;marks.forEach(k=>k.remove());marks=[];
 // 아주 가까운 추억은 한 핀으로
 const groups=[];for(const m of [...mems].sort((a,b)=>b.date.localeCompare(a.date))){const g=groups.find(g=>Math.abs(g.lat-m.lat)<.0004&&Math.abs(g.lng-m.lng)<.0005);if(g)g.list.push(m);else groups.push({lat:m.lat,lng:m.lng,list:[m]})}
 for(const g of groups){const u=await imgURL(g.list[0].imgs[0],true);const el=document.createElement('div');el.className='pinw';
  el.innerHTML=`<div class="pin"><img src="${u}"></div>${g.list.length>1?`<b>${g.list.length}</b>`:''}`;
  el.addEventListener('click',e=>{e.stopPropagation();openView(g.list.map(m=>m.id))});
  marks.push(new maplibregl.Marker({element:el}).setLngLat([g.lng,g.lat]).addTo(LM))}}

/* ---------- 추억 보기 ---------- */
let vList=[],vMi=0,vPi=0;
function openView(ids,mi=0){vList=ids.map(id=>mems.find(m=>m.id===id)).filter(Boolean);vMi=mi;vPi=0;if(!vList.length)return;openOv('view');renderView()}
async function renderView(){const m=vList[vMi];const k=KINDS.find(k=>k[0]===m.kind)||KINDS[0];
 $('vimg').src=await imgURL(m.imgs[vPi]);$('vkind').textContent=k[0];$('vplace').textContent=m.place||k[1];
 $('vdate').textContent=fmtDate(m.date)+'  ·  '+regionName(m);$('vnote').textContent=m.note||'';
 const total=vList.reduce((s,x)=>s+x.imgs.length,0);const idx=vList.slice(0,vMi).reduce((s,x)=>s+x.imgs.length,0)+vPi;
 $('vcount').textContent=total>1?`${idx+1} / ${total}`:'';$('vprev').classList.toggle('hide',idx===0);$('vnext').classList.toggle('hide',idx>=total-1)}
function fmtDate(d){const [y,mo,da]=d.split('-');return `${y}년 ${+mo}월 ${+da}일`}
function regionName(m){if(m.country!==KR)return countryName(m.country);const p=PROV[m.prov];let s=p?p[0]:'우리나라';if(m.gu){const g=GUS.find(x=>x.properties.code===m.gu);if(g)s+=' '+g.properties.name}return s}
$('vnext').onclick=()=>{const m=vList[vMi];if(vPi<m.imgs.length-1)vPi++;else if(vMi<vList.length-1){vMi++;vPi=0}renderView()};
$('vprev').onclick=()=>{if(vPi>0)vPi--;else if(vMi>0){vMi--;vPi=vList[vMi].imgs.length-1}renderView()};
$('vclose').onclick=()=>history.back();
// 옆으로 밀어 넘기기
{let sx=null;$('vimgw').addEventListener('pointerdown',e=>sx=e.clientX);$('vimgw').addEventListener('pointerup',e=>{if(sx==null)return;const d=e.clientX-sx;sx=null;if(Math.abs(d)>60)(d<0?$('vnext'):$('vprev')).onclick()})}
// 지우기: 꾹 1.5초 (아이가 실수로 지우지 않게)
holdBtn($('vdel'),1500,async()=>{const m=vList[vMi];for(const i of m.imgs)await del('img',i);await del('mem',m.id);mems=mems.filter(x=>x.id!==m.id);delete thumbBmp[m.id];updStars();
 vList.splice(vMi,1);if(!vList.length)history.back();else{vMi=Math.min(vMi,vList.length-1);vPi=0;renderView()}refresh()});
$('vdel').onclick=()=>{if(!$('vdel')._done)hint('지우려면 꾹 누르고 있어요')};
function holdBtn(b,ms,fn){let t,st;const bar=b.querySelector('i');
 b.addEventListener('pointerdown',()=>{b._done=false;st=Date.now();bar.style.transition=`width ${ms}ms linear`;bar.style.width='100%';t=setTimeout(()=>{b._done=true;bar.style.transition='none';bar.style.width=0;fn()},ms)});
 const cancel=()=>{clearTimeout(t);bar.style.transition='none';bar.style.width=0};b.addEventListener('pointerup',cancel);b.addEventListener('pointerleave',cancel);b.addEventListener('pointercancel',cancel)}
$('vedit').onclick=()=>{const m=vList[vMi];ovs.pop();$('view').classList.add('hide');openAdd(null,m,true)};
function refresh(){const v=cur();if(v.t==='globe')gdirty=true;else if(v.t==='real')drawMarkers();else drawSVG(v.t)}

/* ---------- 사진 넣기 ---------- */
let draft=null;
$('add').onclick=()=>{$('file').value='';$('file').click()};
$('file').onchange=async()=>{const files=[...$('file').files];if(!files.length)return;busy(true);
 const out=[];let gps=null,date=null,bad=0;
 for(const f of files){try{const ex=await readExif(f);if(!gps&&ex.gps)gps=ex.gps;if(!date&&ex.date)date=ex.date;out.push(await shrink(f))}catch(e){bad++}}
 busy(false);if(bad)hint(`사진 ${bad}장은 열 수 없었어요`);if(!out.length)return;
 if(!date&&files[0].lastModified){date=new Date(files[0].lastModified).toISOString().slice(0,10)}
 openAdd({imgs:out,gps,date})};
function openAdd(nw,edit,replace){
 if(edit)draft={edit:edit.id,imgs:null,lat:edit.lat,lng:edit.lng,date:edit.date,place:edit.place,note:edit.note,kind:edit.kind,auto:false};
 else draft={imgs:nw.imgs,lat:nw.gps?nw.gps[0]:null,lng:nw.gps?nw.gps[1]:null,date:nw.date||today(),place:'',note:'',kind:'⭐',auto:!!nw.gps};
 $('athumbs').innerHTML='';
 if(draft.imgs)for(const i of draft.imgs){const im=document.createElement('img');im.src=URL.createObjectURL(i.thumb);$('athumbs').appendChild(im)}
 else Promise.all(edit.imgs.map(i=>imgURL(i,true))).then(us=>us.forEach(u=>{const im=document.createElement('img');im.src=u;$('athumbs').appendChild(im)}));
 $('aplace').value=draft.place;$('adate').value=draft.date;$('anote').value=draft.note;
 $('akind').innerHTML='';for(const [e,n] of KINDS){const b=document.createElement('button');b.className='chip'+(e===draft.kind?' on':'');b.textContent=e;b.title=n;b.onclick=()=>{draft.kind=e;[...$('akind').children].forEach(c=>c.classList.toggle('on',c===b))};$('akind').appendChild(b)}
 locText();openOv('addsheet',replace)}
function locText(){const l=$('aloc');if(draft.lat==null){l.className='loc no';l.textContent='아직 위치가 없어요 → 지도에서 찍어 주세요';$('apick').textContent='🗺️ 지도에서 찍기';return}
 const r=classify(draft.lat,draft.lng);l.className='loc';l.textContent=(draft.auto?'📸 사진 위치 찾음: ':'📍 ')+regionName(r);$('apick').textContent='🗺️ 위치 고치기'}
$('apick').onclick=()=>{let c=null;if(draft.lat!=null)c=[draft.lat,draft.lng];else if(cur().t==='real'&&LM){const q=LM.getCenter();c=[q.lat,q.lng]}openPick(c,p=>{if(p){draft.lat=p.lat;draft.lng=p.lng;draft.auto=false;if(p.name&&!$('aplace').value)$('aplace').value=p.name}locText()})};
$('acancel').onclick=()=>history.back();
$('asave').onclick=async()=>{if(draft.lat==null){hint('위치를 먼저 찍어 주세요');$('apick').animate([{transform:'scale(1)'},{transform:'scale(1.12)'},{transform:'scale(1)'}],{duration:500,iterations:2});return}
 busy(true);const r=classify(draft.lat,draft.lng);
 let m;if(draft.edit){m=mems.find(x=>x.id===draft.edit)}else{m={id:uid(),imgs:[],created:Date.now()};
  for(const i of draft.imgs){const id=uid();await put('img',{id,blob:i.blob,thumb:i.thumb});m.imgs.push(id)}mems.push(m)}
 Object.assign(m,{lat:draft.lat,lng:draft.lng,date:$('adate').value||today(),place:$('aplace').value.trim(),note:$('anote').value.trim(),kind:draft.kind},r);
 await put('mem',m);busy(false);const isNew=!draft.edit;draft=null;history.back();
 loadThumb(m);updStars();setTimeout(refresh,50);
 if(isNew){celebrate();setTimeout(()=>hint(`⭐ ${regionName(m)}에 추억이 생겼어요!`),400)}};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};

// 사진 줄이기: 긴 변 1600px(보기용) + 320px(동그라미용)
async function shrink(f){const bmp=await createImageBitmap(f);
 const mk=async(max,q)=>{const s=Math.min(1,max/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return new Promise(ok=>c.toBlob(ok,'image/jpeg',q))};
 const blob=await mk(1600,.85),thumb=await mk(320,.8);bmp.close&&bmp.close();return {blob,thumb}}
// 사진 속 정보(EXIF): 찍은 날짜, GPS 위치
async function readExif(f){const out={};try{const buf=await f.slice(0,262144).arrayBuffer();const v=new DataView(buf);if(v.getUint16(0)!==0xFFD8)return out;
 let o=2;while(o<v.byteLength-4){const mk=v.getUint16(o);if((mk&0xFF00)!==0xFF00)break;const len=v.getUint16(o+2);
  if(mk===0xFFE1&&v.getUint32(o+4)===0x45786966){parseTiff(v,o+10,out);break}o+=2+len}}catch(e){}return out}
function parseTiff(v,t,out){const le=v.getUint16(t)===0x4949;const u16=p=>v.getUint16(p,le),u32=p=>v.getUint32(p,le);
 const ifd=(p,cb)=>{const n=u16(p);for(let i=0;i<n;i++){const e=p+2+i*12;cb(u16(e),e)}};
 const rat=p=>{const a=u32(p),b=u32(p+4);return b?a/b:0};const str=(e)=>{const n=u32(e+4);const p=n>4?t+u32(e+8):e+8;let s='';for(let i=0;i<n-1;i++)s+=String.fromCharCode(v.getUint8(p+i));return s};
 let exifP=0,gpsP=0;ifd(t+u32(t+4),(tag,e)=>{if(tag===0x8769)exifP=t+u32(e+8);if(tag===0x8825)gpsP=t+u32(e+8)});
 if(exifP)ifd(exifP,(tag,e)=>{if(tag===0x9003){const s=str(e);const m=s.match(/^(\d{4}):(\d{2}):(\d{2})/);if(m&&m[1]!=='0000')out.date=`${m[1]}-${m[2]}-${m[3]}`}});
 if(gpsP){const g={};ifd(gpsP,(tag,e)=>{const p=t+u32(e+8);if(tag===1||tag===3)g[tag]=String.fromCharCode(v.getUint8(e+8));if(tag===2||tag===4)g[tag]=rat(p)+rat(p+8)/60+rat(p+16)/3600});
  if(g[2]&&g[4]&&!(g[2]===0&&g[4]===0)){out.gps=[g[1]==='S'?-g[2]:g[2],g[3]==='W'?-g[4]:g[4]]}}}

/* ---------- 지도에서 찍기 ---------- */
let PM,PMp=null,pickCb,pickRes=null;
function openPick(center,cb){pickCb=cb;pickRes=null;$('pres').innerHTML='';$('pq').value='';$('pq')._name='';openOv('pick');
 if(!PMp)PMp=mkMap('pmap').then(m=>PM=m).catch(e=>{PMp=null;throw e});
 PMp.then(m=>{m.resize();m.jumpTo({center:center?[center[1],center[0]]:[126.978,37.5665],zoom:center?16:11})}).catch(()=>hint('지도를 보려면 인터넷이 필요해요'));
 if(!navigator.onLine)hint('지도를 보려면 인터넷이 필요해요')}
function pickDone(){$('pick').classList.add('hide');const cb=pickCb;pickCb=null;cb&&cb(pickRes)}
$('pok').onclick=()=>{if(!PM)return;const c=PM.getCenter();pickRes={lat:c.lat,lng:((c.lng+540)%360)-180,name:$('pq')._name||''};history.back()};
$('pcancel').onclick=()=>history.back();
$('pme').onclick=()=>{if(!navigator.geolocation)return hint('위치를 쓸 수 없어요');navigator.geolocation.getCurrentPosition(p=>PM&&PM.jumpTo({center:[p.coords.longitude,p.coords.latitude],zoom:17}),()=>hint('위치 허용이 필요해요'),{enableHighAccuracy:true,timeout:10000})};
// 장소 이름 찾기 (OpenStreetMap Nominatim, 누를 때만 1번 요청)
$('pgo').onclick=search;$('pq').addEventListener('keydown',e=>{if(e.key==='Enter')search()});
async function search(){const q=$('pq').value.trim();if(!q)return;$('pres').innerHTML='<button>찾는 중…</button>';
 try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=ko&q='+encodeURIComponent(q));const js=await r.json();
  $('pres').innerHTML='';if(!js.length){$('pres').innerHTML='<button>못 찾았어요. 지도를 직접 움직여 주세요</button>';setTimeout(()=>$('pres').innerHTML='',2500);return}
  for(const it of js){const b=document.createElement('button');b.textContent=it.display_name;b.onclick=()=>{PM&&PM.jumpTo({center:[+it.lon,+it.lat],zoom:16});$('pq')._name=it.name||q;$('pres').innerHTML=''};$('pres').appendChild(b)}}
 catch(e){$('pres').innerHTML='';hint('인터넷 연결을 확인해 주세요')}}

/* ---------- 어른 메뉴: 꾹 1초 ---------- */
{let t;$('gear').addEventListener('pointerdown',()=>{t=setTimeout(openSet,900)});['pointerup','pointerleave','pointercancel'].forEach(ev=>$('gear').addEventListener(ev,()=>clearTimeout(t)));
 $('gear').onclick=()=>hint('어른 메뉴는 꾹 눌러요')}
async function openSet(){if(ovs.length)return;openOv('setsheet');
 const n=mems.reduce((s,m)=>s+m.imgs.length,0);let txt=`추억 ${mems.length}개 · 사진 ${n}장`;
 if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();txt+=` · 사용 ${(e.usage/1048576).toFixed(1)}MB`;
  if(navigator.storage.persisted)txt+=(await navigator.storage.persisted())?' · 보관 모드 켜짐':''}
 $('binfo').textContent=txt}
$('setclose').onclick=()=>history.back();
// 백업 파일: 'BJMAP1' + 머리말 길이(10자리) + 머리말(JSON) + 사진들 이어 붙임
$('bexp').onclick=async()=>{busy(true);try{const imgs=await getAll('img');const parts=[],list=[];
 for(const i of imgs){list.push({id:i.id,b:i.blob.size,t:i.thumb.size});parts.push(i.blob,i.thumb)}
 const head=new TextEncoder().encode(JSON.stringify({v:1,mems,imgs:list}));
 const blob=new Blob(['BJMAP1',String(head.length).padStart(10,'0'),head,...parts],{type:'application/octet-stream'});
 const d=today().slice(2).replace(/-/g,'');const name=`반짝추억지도_백업_${d}.bjmap`;
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(a.href)},60000);
 hint(`백업 파일을 만들었어요 (${(blob.size/1048576).toFixed(1)}MB)`)}catch(e){hint('백업을 만들지 못했어요')}busy(false)};
$('bimp').onclick=()=>{$('bfile').value='';$('bfile').click()};
$('bfile').onchange=async()=>{const f=$('bfile').files[0];if(!f)return;busy(true);try{
 const magic=await f.slice(0,6).text();if(magic!=='BJMAP1')throw 0;const hl=+(await f.slice(6,16).text());
 const head=JSON.parse(await f.slice(16,16+hl).text());let o=16+hl,addM=0;const have=new Set(mems.map(m=>m.id));
 const need=new Set();for(const m of head.mems)if(!have.has(m.id))m.imgs.forEach(i=>need.add(i));
 for(const i of head.imgs){const blob=f.slice(o,o+i.b,'image/jpeg');o+=i.b;const thumb=f.slice(o,o+i.t,'image/jpeg');o+=i.t;
  if(need.has(i.id))await put('img',{id:i.id,blob:new Blob([await blob.arrayBuffer()],{type:'image/jpeg'}),thumb:new Blob([await thumb.arrayBuffer()],{type:'image/jpeg'})})}
 for(const m of head.mems)if(!have.has(m.id)){await put('mem',m);mems.push(m);loadThumb(m);addM++}
 updStars();refresh();hint(`추억 ${addM}개를 불러왔어요`)}catch(e){hint('반짝 추억지도 백업 파일이 아니에요')}busy(false)};

/* ---------- 작은 도우미 ---------- */
function hint(t){const h=$('hint');h.textContent=t;h.style.opacity=1;clearTimeout(h._t);h._t=setTimeout(()=>h.style.opacity=0,2600)}
function busy(on){$('busy').classList.toggle('hide',!on)}
function burst(x,y,ch,dist=160){const s=document.createElement('div');s.className='burst';s.textContent=ch;s.style.left=x-20+'px';s.style.top=y-20+'px';
 const a=Math.random()*6.28,d=dist*(.5+Math.random()*.7);s.style.setProperty('--dx',Math.cos(a)*d+'px');s.style.setProperty('--dy',Math.sin(a)*d+'px');document.body.appendChild(s);setTimeout(()=>s.remove(),1300)}
function celebrate(){const b=document.createElement('div');b.id='big';b.textContent='⭐';document.body.appendChild(b);setTimeout(()=>b.remove(),1400);
 for(let i=0;i<18;i++)setTimeout(()=>burst(innerWidth/2,innerHeight*.45,['⭐','✨','🌈','💖'][i%4],220),i*30);
 const s=$('stars');s.animate([{transform:'scale(1)'},{transform:'scale(1.35)'},{transform:'scale(1)'}],{duration:600,delay:500})}
$('hint').style.opacity=1;
boot().catch(e=>{document.body.insertAdjacentHTML('beforeend','<div style="position:fixed;inset:40% 10% auto;background:#fff;padding:20px;border-radius:20px;font-size:20px;z-index:9999">지도를 불러오지 못했어요. 다시 열어 주세요.</div>');console.error(e)});
