/* 반짝 그림판: 살아나는 그림(수족관·하늘) + 내 그림 꾸미기(스티커) */
(()=>{
const $=s=>document.querySelector(s);
const BJ=window.BJ;

/* ---------- 밑그림 (직접 그린 단순 선화, 400x300) ---------- */
const O=d=>`<path class="o" d="${d}"/>`; // 열린 선 (실루엣에서 채우지 않음)
const LIVE_TPL=[
 {id:'lf1',name:'물고기',kind:'fish',scene:'sea',bg:'#cdeeff',art:`
  <path d="M300 150 L362 92 Q346 150 362 208 Z"/>
  <path d="M168 94 Q205 38 252 92 Z"/><path d="M178 206 Q205 250 236 210 Z"/>
  <path d="M84 150 C124 66 270 66 304 150 C270 234 124 234 84 150 Z"/>
  <circle cx="132" cy="134" r="14"/><circle cx="135" cy="131" r="5" fill="#2b2340"/>
  ${O('M100 166 Q110 174 122 168')}${O('M168 104 Q150 150 168 196')}${O('M214 90 Q200 150 214 210')}${O('M256 100 Q244 150 256 200')}`},
 {id:'lf2',name:'열대어',kind:'fish',scene:'sea',bg:'#ffe3b8',art:`
  <path d="M282 150 L348 102 L332 150 L348 198 Z"/>
  <path d="M150 78 L196 26 L238 76 Z"/><path d="M150 222 L196 274 L238 224 Z"/>
  <path d="M104 150 C104 58 268 58 286 150 C268 242 104 242 104 150 Z"/>
  <circle cx="148" cy="128" r="15"/><circle cx="151" cy="125" r="6" fill="#2b2340"/>
  ${O('M118 172 Q130 182 142 172')}${O('M196 70 Q178 150 196 230')}${O('M240 84 Q226 150 240 216')}`},
 {id:'lf3',name:'해파리',kind:'jelly',scene:'sea',bg:'#ffd3e6',art:`
  <path d="M104 170 C104 52 296 52 296 170 Q280 158 264 170 Q248 158 232 170 Q216 158 200 170 Q184 158 168 170 Q152 158 136 170 Q120 158 104 170 Z"/>
  ${O('M136 178 Q124 210 140 236 Q156 262 140 288')}${O('M178 178 Q166 212 182 240 Q198 266 184 292')}${O('M222 178 Q234 212 218 240 Q202 266 216 292')}${O('M264 178 Q276 210 260 236 Q244 262 260 288')}
  <circle cx="170" cy="122" r="9" fill="#2b2340"/><circle cx="230" cy="122" r="9" fill="#2b2340"/>${O('M184 142 Q200 156 216 142')}
  ${O('M150 84 Q200 64 250 84')}`},
 {id:'lb1',name:'나비',kind:'fly',scene:'sky',bg:'#e6dcff',art:`
  <path d="M196 140 C150 54 56 44 62 114 C66 160 146 168 196 146 Z"/><path d="M204 140 C250 54 344 44 338 114 C334 160 254 168 204 146 Z"/>
  <path d="M196 156 C150 168 86 200 114 246 C142 274 188 214 198 162 Z"/><path d="M204 156 C250 168 314 200 286 246 C258 274 212 214 202 162 Z"/>
  <circle cx="120" cy="108" r="22"/><circle cx="280" cy="108" r="22"/><circle cx="144" cy="216" r="14"/><circle cx="256" cy="216" r="14"/>
  <path d="M190 104 Q200 90 210 104 L210 222 Q200 236 190 222 Z"/>
  ${O('M194 98 Q178 62 160 52')}${O('M206 98 Q222 62 240 52')}<circle cx="158" cy="50" r="6"/><circle cx="242" cy="50" r="6"/>`},
 {id:'lb2',name:'새',kind:'bird',scene:'sky',bg:'#d8f5c8',art:`
  <path d="M120 166 L58 136 L72 172 L58 208 L122 186 Z"/>
  <ellipse cx="196" cy="172" rx="86" ry="58"/>
  <circle cx="276" cy="118" r="44"/>
  <path d="M314 108 L356 124 L314 140 Z"/>
  <path d="M150 160 Q204 104 246 166 Q202 196 150 160 Z"/>
  <circle cx="288" cy="106" r="8" fill="#2b2340"/>
  ${O('M180 228 L174 262')}${O('M218 228 L224 262')}`}
];
const S=(inner,sil)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" ${sil?'fill="#000" stroke="#000" stroke-width="8"':'fill="none" stroke="#2b2340" stroke-width="5"'} stroke-linecap="round" stroke-linejoin="round"><style>.o{fill:none}</style>${sil?inner.replace(/fill="#2b2340"/g,''):inner}</svg>`;
LIVE_TPL.forEach(t=>{t.svg=S(t.art);t.sil=S(t.art,true)});
const LIVE_THEME={id:'live',name:'살아나는 그림',bg:'#cdeeff',pics:LIVE_TPL};
const url=s=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);
const loadImg=src=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src});

/* ---------- 화면 만들기 ---------- */
const back='<svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
document.body.insertAdjacentHTML('beforeend',`
<section id="livePick" class="scr pick">
 <button class="rbtn yb" id="livePickBack" aria-label="처음으로">${back}</button>
 <h2>색칠하면 살아나요!</h2>
 <div class="plist" id="liveList"></div>
</section>
<section id="tank" class="scr">
 <canvas id="tankCv"></canvas>
 <button class="rbtn yb" id="tankBack" aria-label="뒤로">${back}</button>
 <div id="tankTabs"><button data-s="sea">🐠 바다</button><button data-s="sky">🦋 하늘</button></div>
 <button id="tankNew">+ 새로 만들기</button>
 <p id="tankEmpty"></p>
</section>`);
document.head.insertAdjacentHTML('beforeend',`<style>
#tank{background:#7cc8ff}#tankCv{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#tankTabs{position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;gap:8px;z-index:2}
#tankTabs button{background:#fff;border-radius:22px;padding:8px 18px;font-size:20px;box-shadow:0 4px 0 rgba(0,0,0,.15);opacity:.7}
#tankTabs button.sel{opacity:1;background:#ffd84d}
#tankNew{position:absolute;right:14px;top:14px;background:#ff7eb6;color:#fff;border:4px solid #fff;border-radius:24px;padding:8px 16px;font-size:20px;box-shadow:0 5px 0 rgba(0,0,0,.15);z-index:2}
#tankBack{z-index:2}
#tankEmpty{position:absolute;left:0;right:0;top:44%;text-align:center;font-size:clamp(20px,5vmin,30px);color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.25);margin:0;pointer-events:none}
#done{position:absolute;right:10px;top:10px;display:none;background:#ff7eb6;color:#fff;border:4px solid #fff;border-radius:26px;padding:8px 18px;font-size:clamp(18px,4.4vmin,26px);box-shadow:0 5px 0 rgba(0,0,0,.18);animation:pulse 1.4s ease-in-out infinite;z-index:3}
#draw.live #done{display:block}
#stk{position:absolute;inset:0;display:none;touch-action:none;z-index:2;overflow:hidden}
#draw.deco #stk{display:block}
#draw.deco .tools,#draw.deco .sizes,#draw.deco #colors{display:none}
#draw.deco #wrap{grid-column:2/4}
#stray{display:none}#draw.deco #stray{display:flex}
#stray button{flex:none;width:50px;height:50px;font-size:34px;line-height:50px;border-radius:14px;background:#fff;box-shadow:0 3px 0 rgba(0,0,0,.12)}
.st{position:absolute;left:0;top:0;line-height:1;transform-origin:50% 50%;will-change:transform}
.st span{display:block;transition:transform .15s}
.st.sel span{filter:drop-shadow(0 0 6px #fff) drop-shadow(0 0 3px #ff7eb6)}
.st.new span{animation:stIn .35s}
@keyframes stIn{0%{transform:scale(0)}70%{transform:scale(1.25)}100%{transform:scale(1)}}
#trash.drop{transform:scale(1.2);background:#ff3b4f}
</style>`);
$('#wrap').insertAdjacentHTML('beforeend','<div id="stk"></div><button id="done">완성!</button>');
$('#draw .bottom').insertAdjacentHTML('beforeend','<div class="colors" id="stray"></div>');

/* 첫 화면 카드 */
$('.cards').insertAdjacentHTML('beforeend',`<button class="card c4" id="goLive" style="background:#d8f5c8">
 <svg viewBox="0 0 100 100"><path d="M74 50 L94 34 Q88 50 94 66 Z" fill="#ffb94d" stroke="#3a2c5a" stroke-width="4" stroke-linejoin="round"/><path d="M12 50 C26 22 66 22 76 50 C66 78 26 78 12 50 Z" fill="#ff8a1f" stroke="#3a2c5a" stroke-width="4"/><circle cx="30" cy="45" r="4" fill="#3a2c5a"/><path d="M44 30 Q38 50 44 70" fill="none" stroke="#fff" stroke-width="4"/><circle cx="84" cy="18" r="5" fill="#fff" stroke="#7cc8ff" stroke-width="3"/><circle cx="74" cy="8" r="3" fill="#fff" stroke="#7cc8ff" stroke-width="2"/></svg>
 살아나요</button>`);
$('#goLive').onclick=()=>{BJ.beep(700,.1);renderPick();BJ.show('livePick')};
function renderPick(){
 $('#liveList').innerHTML=`<button class="pcard" id="openTank" style="background:#7cc8ff;color:#fff"><img src="${url(tankIcon())}" alt="">내 수족관 보기</button>`+
  LIVE_TPL.map((t,i)=>`<button class="pcard" data-i="${i}" style="background:${t.bg}"><img src="${url(t.svg)}" alt="">${t.name}</button>`).join('')}
const tankIcon=()=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#4fb3f0"/><rect y="250" width="400" height="50" fill="#ffe3a0"/><path d="M60 250 q-20 -60 0 -120 M90 250 q20 -50 0 -100" stroke="#3fbf6a" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M180 150 c20 -40 90 -40 110 0 c-20 40 -90 40 -110 0z" fill="#ff8a1f"/><path d="M290 150 l30 -26 v52z" fill="#ffb94d"/><circle cx="208" cy="144" r="8" fill="#fff"/><circle cx="330" cy="80" r="10" fill="none" stroke="#fff" stroke-width="5"/><circle cx="350" cy="50" r="6" fill="none" stroke="#fff" stroke-width="4"/></svg>`;
$('#livePickBack').onclick=()=>{BJ.beep(400,.08);BJ.show('home')};
$('#liveList').onclick=e=>{const b=e.target.closest('.pcard');if(!b)return;BJ.beep(700,.1);
 if(b.id==='openTank'){openTank();return}
 BJ.startDraw({theme:LIVE_THEME,pic:LIVE_TPL[+b.dataset.i],live:true})};

/* ---------- 완성! → 그림을 오려서 수족관에 넣기 ---------- */
const KEY='banjjak-live-v1',MAXN=12;
const list=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){return[]}};
const putList=a=>{for(let k=0;k<6;k++){try{localStorage.setItem(KEY,JSON.stringify(a));return true}catch(e){a.shift()}}return false};
$('#done').onclick=async()=>{const m=BJ.mode;if(!m||!m.live)return;BJ.sparkle();
 const cv=BJ.cv,lv=BJ.lv,W=cv.width,H=cv.height,s=Math.min(W/400,H/300)*.94,w=400*s,h=300*s,ox=(W-w)/2,oy=(H-h)/2;
 const sil=await loadImg(url(m.pic.sil));if(!sil)return;
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 x.drawImage(cv,0,0);x.drawImage(lv,0,0);x.globalCompositeOperation='destination-in';x.drawImage(sil,ox,oy,w,h);
 const k=Math.min(1,300/w),o=document.createElement('canvas');o.width=Math.round(w*k);o.height=Math.round(h*k);
 o.getContext('2d').drawImage(c,ox,oy,w,h,0,0,o.width,o.height);
 let data=o.toDataURL('image/webp',.9);if(!data.startsWith('data:image/webp'))data=o.toDataURL('image/png');
 const a=list();a.push({id:Date.now(),t:m.pic.id,kind:m.pic.kind,scene:m.pic.scene,data});
 const sc=a.filter(q=>q.scene===m.pic.scene);if(sc.length>MAXN)a.splice(a.indexOf(sc[0]),1);
 putList(a);BJ.saveNow();
 // 다음에 같은 밑그림을 고르면 새 종이로
 try{localStorage.removeItem('banjjak-pic-'+m.pic.id)}catch(e){}
 BJ.clearPaper();
 openTank(m.pic.scene,a[a.length-1].id)};

/* ---------- 수족관 / 하늘 ---------- */
const tc=$('#tankCv'),tx=tc.getContext('2d');
let scene='sea',crit=[],food=[],bubbles=[],fx=[],raf=0,last=0,TW=0,TH=0,TD=1,bgCache=null;
function openTank(s,newId){scene=s||scene;BJ.show('tank');sizeTank();loadCrit(newId);
 document.querySelectorAll('#tankTabs button').forEach(b=>b.classList.toggle('sel',b.dataset.s===scene));
 cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(loop)}
function sizeTank(){const r=tc.getBoundingClientRect();TD=Math.min(window.devicePixelRatio||1,2);TW=r.width;TH=r.height;tc.width=Math.round(TW*TD);tc.height=Math.round(TH*TD);bgCache=null}
window.addEventListener('resize',()=>{if($('#tank').classList.contains('on'))sizeTank()});
async function loadCrit(newId){const a=list().filter(q=>q.scene===scene);food=[];fx=[];bubbles=[];
 $('#tankEmpty').textContent=a.length?'':(scene==='sea'?'물고기를 색칠해서 넣어 보세요!':'나비나 새를 색칠해서 넣어 보세요!');
 const out=[];for(const q of a){const img=await loadImg(q.data);if(!img)continue;
  const sz=Math.min(TW,TH)*(q.kind==='jelly'?.4:.48)*(.85+Math.random()*.3),isNew=q.id===newId;
  const c={q,img,kind:q.kind,w:sz,h:sz*.75,x:isNew?TW/2:Math.random()*TW*.8+TW*.1,y:isNew?TH/2:TH*(.22+Math.random()*.55),
   vx:(Math.random()<.5?-1:1)*(30+Math.random()*35),vy:0,ph:Math.random()*6,spin:0,jump:0,tx:null,ty:null,born:isNew?1:0,hold:null};
  if(c.kind==='bird')c.vx=Math.abs(c.vx)*1.4;
  out.push(c)}
 crit=out;if(newId){BJ.cheerSound();for(let i=0;i<18;i++)fx.push(spark(TW/2,TH/2,'✨'))}}
$('#tankTabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;BJ.beep(650,.08);scene=b.dataset.s;bgCache=null;
 document.querySelectorAll('#tankTabs button').forEach(x=>x.classList.toggle('sel',x===b));loadCrit()};
$('#tankBack').onclick=()=>{BJ.beep(400,.08);cancelAnimationFrame(raf);renderPick();BJ.show('livePick')};
$('#tankNew').onclick=()=>{BJ.beep(700,.1);cancelAnimationFrame(raf);renderPick();BJ.show('livePick')};
const spark=(x,y,ch)=>({x,y,vx:(Math.random()-.5)*260,vy:-Math.random()*240-40,life:1,ch,s:18+Math.random()*16});

function drawBg(){if(bgCache)return bgCache;const c=document.createElement('canvas');c.width=tc.width;c.height=tc.height;const x=c.getContext('2d');x.scale(TD,TD);
 if(scene==='sea'){let g=x.createLinearGradient(0,0,0,TH);g.addColorStop(0,'#6fd0ff');g.addColorStop(1,'#1f6fc4');x.fillStyle=g;x.fillRect(0,0,TW,TH);
  x.fillStyle='rgba(255,255,255,.12)';for(let i=0;i<5;i++){x.beginPath();x.moveTo(TW*(.1+i*.22),0);x.lineTo(TW*(.18+i*.22),0);x.lineTo(TW*(.05+i*.22)+60,TH);x.lineTo(TW*(.0+i*.22)+20,TH);x.fill()}
  x.fillStyle='#ffe3a0';x.beginPath();x.moveTo(0,TH*.9);for(let X=0;X<=TW;X+=20)x.lineTo(X,TH*.9+Math.sin(X/60)*6);x.lineTo(TW,TH);x.lineTo(0,TH);x.fill();
  x.lineCap='round';[[.06,'#3fbf6a',.32],[.1,'#2fa85a',.22],[.88,'#3fbf6a',.3],[.93,'#57d07c',.2],[.5,'#2fa85a',.14]].forEach(([p,col,hh])=>{x.strokeStyle=col;x.lineWidth=12;x.beginPath();x.moveTo(TW*p,TH*.93);x.quadraticCurveTo(TW*p-30,TH*(.93-hh/2),TW*p,TH*(.93-hh));x.stroke()});
  [['#ff8fb3',.25],['#ffd84d',.7],['#b58cff',.4]].forEach(([col,p])=>{x.fillStyle=col;x.beginPath();x.ellipse(TW*p,TH*.93,18,10,0,0,7);x.fill()})}
 else{let g=x.createLinearGradient(0,0,0,TH);g.addColorStop(0,'#8fd3ff');g.addColorStop(1,'#e8f7ff');x.fillStyle=g;x.fillRect(0,0,TW,TH);
  x.fillStyle='#ffe066';x.beginPath();x.arc(TW*.9,TH*.14,34,0,7);x.fill();
  x.fillStyle='#fff';[[.15,.2,1],[.55,.12,.8],[.78,.32,.7]].forEach(([p,q,s])=>{x.beginPath();x.ellipse(TW*p,TH*q,60*s,22*s,0,0,7);x.ellipse(TW*p+30*s,TH*q-14*s,36*s,24*s,0,0,7);x.fill()});
  x.fillStyle='#7ed957';x.beginPath();x.moveTo(0,TH*.86);x.quadraticCurveTo(TW*.3,TH*.78,TW*.6,TH*.86);x.quadraticCurveTo(TW*.8,TH*.9,TW,TH*.84);x.lineTo(TW,TH);x.lineTo(0,TH);x.fill();
  ['#ff6fc2','#ffd400','#ff3b4f','#8a5cff','#fff'].forEach((col,i)=>{const fx0=TW*(.08+i*.2),fy=TH*.93;x.strokeStyle='#3fa34d';x.lineWidth=4;x.beginPath();x.moveTo(fx0,TH);x.lineTo(fx0,fy);x.stroke();
   x.fillStyle=col;for(let k=0;k<5;k++){x.beginPath();x.arc(fx0+Math.cos(k*1.26)*9,fy+Math.sin(k*1.26)*9,7,0,7);x.fill()}x.fillStyle='#ffd84d';x.beginPath();x.arc(fx0,fy,6,0,7);x.fill()})}
 return bgCache=c}

function loop(t){const dt=Math.min(.05,(t-last)/1000);last=t;
 tx.setTransform(1,0,0,1,0,0);tx.drawImage(drawBg(),0,0);tx.setTransform(TD,0,0,TD,0,0);
 if(scene==='sea'){if(Math.random()<dt*2.2)bubbles.push({x:Math.random()*TW,y:TH,r:3+Math.random()*7,v:30+Math.random()*40});
  crit.forEach(c=>{if(Math.random()<dt*.35)bubbles.push({x:c.x+(c.vx<0?-c.w*.45:c.w*.45),y:c.y,r:3+Math.random()*4,v:40})})}
 bubbles=bubbles.filter(b=>{b.y-=b.v*dt;b.x+=Math.sin(b.y/20)*.4;tx.strokeStyle='rgba(255,255,255,.8)';tx.lineWidth=2;tx.beginPath();tx.arc(b.x,b.y,b.r,0,7);tx.stroke();return b.y>-10});
 food=food.filter(f=>{f.y+=40*dt;f.age+=dt;tx.fillStyle=f.col;tx.beginPath();tx.arc(f.x,f.y,6,0,7);tx.fill();return f.y<TH*.9&&!f.eaten&&f.age<10});
 crit.forEach(c=>move(c,dt,t/1000));
 crit.forEach(c=>drawC(c,t/1000));
 fx=fx.filter(p=>{p.life-=dt*.9;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=300*dt;tx.globalAlpha=Math.max(0,p.life);tx.font=p.s+'px sans-serif';tx.textAlign='center';tx.fillText(p.ch,p.x,p.y);tx.globalAlpha=1;return p.life>0});
 raf=requestAnimationFrame(loop)}

function move(c,dt,T){c.ph+=dt;if(c.born>0)c.born=Math.max(0,c.born-dt*.8);
 if(c.jump>0)c.jump=Math.max(0,c.jump-dt*1.6);if(c.spin>0)c.spin=Math.max(0,c.spin-dt*2);
 const top=TH*.14,bot=TH*(scene==='sea'?.8:.72);
 // 먹이 쫓기
 if(scene==='sea'&&c.kind==='fish'&&food.length){let best=null,bd=1e9;food.forEach(f=>{const d=Math.hypot(f.x-c.x,f.y-c.y);if(d<bd){bd=d;best=f}});
  if(best){const sp=120;c.vx=Math.sign(best.x-c.x||1)*Math.min(sp,Math.abs(best.x-c.x)*2+20);c.y+=Math.sign(best.y-c.y)*Math.min(sp*dt,Math.abs(best.y-c.y));
   if(bd<c.w*.35){best.eaten=true;BJ.beep(300,.06,'square',.08);setTimeout(()=>BJ.beep(420,.06,'square',.08),80);c.jump=.6;fx.push(spark(c.x,c.y-c.h*.4,'💖'))}}}
 if(c.kind==='fish'){c.x+=c.vx*dt;c.y+=Math.sin(c.ph*1.6)*12*dt;
  if(c.x<c.w*.4){c.x=c.w*.4;c.vx=Math.abs(c.vx)}if(c.x>TW-c.w*.4){c.x=TW-c.w*.4;c.vx=-Math.abs(c.vx)}
  if(!food.length&&Math.abs(c.vx)>80)c.vx*=.98}
 else if(c.kind==='jelly'){const pulse=Math.sin(c.ph*2.4);c.vy=pulse>0?-50*pulse:18;c.y+=c.vy*dt;c.x+=Math.sin(c.ph*.4)*14*dt}
 else{ // 나비·새: 목표점을 향해 둥실
  if(c.tx===null||Math.hypot(c.tx-c.x,c.ty-c.y)<30){c.tx=TW*(.1+Math.random()*.8);c.ty=TH*(.2+Math.random()*.5)}
  const sp=c.kind==='bird'?90:60,dx=c.tx-c.x,dy=c.ty-c.y,d=Math.hypot(dx,dy)||1;
  c.vx+=(dx/d*sp-c.vx)*dt*1.5;c.vy=(dy/d*sp)*.6;c.x+=c.vx*dt;c.y+=c.vy*dt+Math.sin(c.ph*(c.kind==='fly'?5:3))*(c.kind==='fly'?30:18)*dt}
 c.y=Math.max(top,Math.min(bot,c.y))}

function drawC(c,T){const w=c.w,h=c.h;tx.save();tx.translate(c.x,c.y-Math.sin(c.jump*Math.PI)*h*.5);
 if(c.spin>0)tx.rotate((1-c.spin)*Math.PI*2);
 const b=c.born?1-c.born:1,bs=c.born?(.2+.8*b)+Math.sin(b*Math.PI)*.25:1;tx.scale(bs,bs);
 let sx=1,sy=1;
 if(c.kind==='fish'){sx=c.vx>0?-1:1;tx.rotate(Math.sin(c.ph*3)*.05)}
 else if(c.kind==='bird'){sx=c.vx<0?-1:1;sy=1+Math.sin(c.ph*8)*.06}
 else if(c.kind==='fly'){sx=(c.vx<0?-1:1)*(.55+.45*Math.abs(Math.cos(c.ph*9)))}
 else if(c.kind==='jelly'){const p=Math.sin(c.ph*2.4);sx=1+p*.07;sy=1-p*.07}
 tx.scale(sx,sy);tx.drawImage(c.img,-w/2,-h/2,w,h);tx.restore()}

/* 수족관 만지기 */
let tdown=null;
tc.addEventListener('pointerdown',e=>{const r=tc.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 let hit=null;for(let i=crit.length-1;i>=0;i--){const c=crit[i];if(Math.abs(x-c.x)<c.w*.42&&Math.abs(y-c.y)<c.h*.42){hit=c;break}}
 tdown={x,y,hit,t:performance.now()};
 if(hit){hit.hold=setTimeout(()=>{ // 꾹 누르면 빼기 (부모용)
   crit.splice(crit.indexOf(hit),1);const a=list();const k=a.findIndex(q=>q.id===hit.q.id);if(k>=0){a.splice(k,1);putList(a)}
   for(let i=0;i<10;i++)fx.push(spark(hit.x,hit.y,'💨'));BJ.beep(250,.15,'triangle');tdown=null},1200)}});
tc.addEventListener('pointerup',()=>{if(!tdown)return;const {x,y,hit}=tdown;tdown=null;
 if(hit){clearTimeout(hit.hold);hit.jump=1;hit.spin=Math.random()<.5?1:0;if(hit.kind!=='fish'&&hit.kind!=='jelly'){hit.tx=null}
  BJ.beep(500+Math.random()*300,.12,'triangle');setTimeout(()=>BJ.beep(900,.08),90);for(let i=0;i<8;i++)fx.push(spark(x,y,['💖','⭐','✨'][i%3]));return}
 if(scene==='sea'){const cols=['#ff8a1f','#ff3b4f','#ffd400','#8a5cff'];for(let i=0;i<4;i++)food.push({x:x+(Math.random()-.5)*40,y:y+(Math.random()-.5)*20,col:cols[i],age:0});BJ.beep(700,.05)}
 else{for(let i=0;i<10;i++)fx.push(spark(x,y,['🌸','⭐','💛'][i%3]));crit.forEach(c=>{c.tx=x+(Math.random()-.5)*120;c.ty=y+(Math.random()-.5)*80});BJ.sparkle()}});
tc.addEventListener('pointercancel',()=>{if(tdown&&tdown.hit)clearTimeout(tdown.hit.hold);tdown=null});

/* ---------- 내 그림 꾸미기 (스티커) ---------- */
const EMO=['👑','💖','⭐','🌈','🎀','🌸','🦋','✨','🍭','🧁','🍓','🎈','💎','🌙','☁️','🦄','🐰','🐱','🌻','🍀','🕶️','🎵'];
const stk=$('#stk'),stray=$('#stray');
stray.innerHTML=EMO.map(e=>`<button data-e="${e}">${e}</button>`).join('');
let stickers=[],sel=null,decoKey=null;
const SZ=[.16,.24,.34];
function decoStart(m){decoKey='banjjak-ph-'+m.photo.id+'-deco';stk.innerHTML='';sel=null;
 try{stickers=JSON.parse(localStorage.getItem(decoKey)||'[]')}catch(e){stickers=[]}stickers.forEach(s=>mk(s))}
function decoSave(){try{localStorage.setItem(decoKey,JSON.stringify(stickers.map(({el,...s})=>s)))}catch(e){}}
function place(s){const r=stk.getBoundingClientRect(),fs=SZ[s.z]*r.height;s.el.style.fontSize=fs+'px';
 s.el.style.transform=`translate(${s.x*r.width-fs*.55}px,${s.y*r.height-fs*.6}px) rotate(${s.r||0}deg)`}
function mk(s,isNew){const d=document.createElement('div');d.className='st'+(isNew?' new':'');d.innerHTML=`<span>${s.e}</span>`;s.el=d;stk.appendChild(d);place(s);return s}
function select(s){if(sel)sel.el.classList.remove('sel');sel=s;if(s)s.el.classList.add('sel')}
stray.onclick=e=>{const b=e.target.closest('button');if(!b)return;
 const s=mk({e:b.dataset.e,x:.35+Math.random()*.3,y:.3+Math.random()*.3,z:1,r:Math.round((Math.random()-.5)*20)},true);
 stickers.push(s);select(s);BJ.sparkle();decoSave()};
new ResizeObserver(()=>stickers.forEach(place)).observe(stk);
let drag=null;
stk.addEventListener('pointerdown',e=>{const el=e.target.closest('.st');if(!el){select(null);return}
 const s=stickers.find(q=>q.el===el);if(!s)return;e.preventDefault();stk.setPointerCapture(e.pointerId);
 select(s);stk.appendChild(el);stickers.push(stickers.splice(stickers.indexOf(s),1)[0]);
 const r=stk.getBoundingClientRect();drag={s,id:e.pointerId,dx:s.x-(e.clientX-r.left)/r.width,dy:s.y-(e.clientY-r.top)/r.height,sx:e.clientX,sy:e.clientY,moved:false}});
stk.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const r=stk.getBoundingClientRect();
 if(Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>8)drag.moved=true;if(!drag.moved)return;
 drag.s.x=(e.clientX-r.left)/r.width+drag.dx;drag.s.y=(e.clientY-r.top)/r.height+drag.dy;place(drag.s);
 $('#trash').classList.toggle('drop',overTrash(e))});
const overTrash=e=>{const t=$('#trash').getBoundingClientRect();return e.clientX>=t.left-10&&e.clientX<=t.right+10&&e.clientY>=t.top-10&&e.clientY<=t.bottom+10};
const endDrag=e=>{if(!drag||e.pointerId!==drag.id)return;const s=drag.s;$('#trash').classList.remove('drop');
 if(drag.moved&&overTrash(e)){removeS(s);BJ.beep(260,.15,'triangle')}
 else if(!drag.moved){s.z=(s.z+1)%3;s.r=Math.round((Math.random()-.5)*24);s.el.classList.remove('new');void s.el.offsetWidth;s.el.classList.add('new');place(s);BJ.pop()}
 else{s.x=Math.max(0,Math.min(1,s.x));s.y=Math.max(0,Math.min(1,s.y));place(s);BJ.pop()}
 drag=null;decoSave()};
stk.addEventListener('pointerup',endDrag);stk.addEventListener('pointercancel',endDrag);
function removeS(s){s.el.remove();stickers.splice(stickers.indexOf(s),1);if(sel===s)sel=null;decoSave()}
const decoUndo=()=>{const s=stickers[stickers.length-1];if(!s){BJ.beep(200,.08,'triangle');return}removeS(s);BJ.beep(450,.07)};
const decoClear=()=>{stickers.forEach(s=>s.el.remove());stickers=[];sel=null;decoSave()};

window.LIVE={onStart(m){const d=$('#draw').classList;d.toggle('live',!!(m&&m.live));d.toggle('deco',!!(m&&m.photo&&m.play==='deco'));
  if(m&&m.photo&&m.play==='deco')decoStart(m);else{stk.innerHTML='';stickers=[]}},
 decoUndo,decoClear,back(m){if(m&&m.live){renderPick();return 'livePick'}return null}};
})();
