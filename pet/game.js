/* 반짝 키우기: 하루 일과로 동물을 돌보고, 동전으로 집을 꾸미는 게임 */
(()=>{
const A=window.ART,{IC,IT,WALL,FLOOR,SCN,CLOTH,FOOD,SP,ST}=A;
const $=s=>document.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms)),rnd=n=>Math.floor(Math.random()*n),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pick=(a,n)=>{a=a.slice();const o=[];while(n--&&a.length)o.push(a.splice(rnd(a.length),1)[0]);return o};
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const el=(cls,html='',par)=>{const d=document.createElement('div');d.className=cls;d.innerHTML=html;par&&par.appendChild(d);return d};
// 받침에 맞는 조사
const jo=(w,a,b)=>{const c=w.charCodeAt(w.length-1);return w+(c>=0xac00&&c<=0xd7a3&&(c-0xac00)%28?a:b)};
let U=1;const size=()=>{U=innerHeight/100;document.documentElement.style.setProperty('--u',U+'px')};size();addEventListener('resize',size);

/* ───── 하루 일과 ───── */
const DAY=[
 {k:'wake',h:7,cue:'쿨쿨…',do:'톡톡 깨워 주세요'},
 {k:'wash',h:7.5,cue:'아직 졸려… 얼굴이 끈적끈적해',do:'세수하자!'},
 {k:'meal',h:8,cue:'꼬르륵~ 아침이라 배고파!',do:'아침밥 먹자!',t:'아침밥'},
 {k:'brush',h:8.5,cue:'다 먹었더니 이가 간질간질해',do:'밥 먹고 양치하자!'},
 {k:'play',h:10,cue:'심심해~ 몸을 움직이고 싶어!',do:'신나게 놀자!'},
 {k:'meal',h:12,cue:'꼬르륵~ 점심이 됐나 봐!',do:'점심밥 먹자!',t:'점심밥'},
 {k:'brush',h:12.5,cue:'이 사이에 뭐가 끼었어!',do:'밥 먹고 양치하자!'},
 {k:'nap',h:13,cue:'하아암~ 눈이 스르르 감겨',do:'낮잠 자자!'},
 {k:'snack',h:15,cue:'푹 잤더니 입이 심심해!',do:'간식 먹자!'},
 {k:'bath',h:17,cue:'뛰어놀아서 온몸이 꼬질꼬질해',do:'목욕하자!'},
 {k:'meal',h:18,cue:'꼬르륵~ 저녁 냄새가 나!',do:'저녁밥 먹자!',t:'저녁밥'},
 {k:'brush',h:19.5,cue:'자기 전에 입 안을 깨끗하게!',do:'밥 먹고 양치하자!'},
 {k:'sleep',h:21,cue:'별님이 떴어~ 너무 졸려…',do:'이제 코 자자!'}];
const ACT=[['wash','세수'],['meal','밥'],['brush','양치'],['play','놀이'],['snack','간식'],['bath','목욕'],['sleep','잠']];
const btnOf=k=>k==='nap'?'sleep':k;
const hour=h=>{const H=Math.floor(h),x=H>12?H-12:H;return (H<12?'아침 ':H<13?'낮 ':H<17?'낮 ':H<20?'저녁 ':'밤 ')+x+'시'+(h%1?' 반':'')};
const clockSvg=h=>{const m=(h%1)*360,a=(h%12)*30;return A.S(A.C(32,32,29,'#fff2a8')+A.C(32,32,29,'none','stroke="#ffb02e" stroke-width="5"')+[0,90,180,270].map(r=>A.R(30.5,8,3,6,1.5,A.INK,`transform="rotate(${r} 32 32)"`)).join('')+A.L('M32,32L32,20',A.INK,5.5,`transform="rotate(${a} 32 32)"`)+A.L('M32,32L32,13',"#ff4f8f",3.5,`transform="rotate(${m} 32 32)"`)+A.C(32,32,3.5,A.INK))};
const PLACES=[['room','방',0],['yard','마당',1],['cloud','구름나라',2]];
const GIFT=[null,{c:50,i:'tree'},{c:100,i:'rainbow'},{c:150,w:'flowercrown'},{c:300,w:'crown'}];

/* ───── 저장 ───── */
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
const fresh=()=>({v:1,coins:60,step:1,pets:[],cur:0,own:{bed:1,window:1},wear:{},bg:{wall:'cream',floor:'wood',yard:'meadow',cloud:'cloudland'},bgs:{cream:1,wood:1,meadow:1,cloudland:1},
 put:{room:[{id:'bed',x:.24,y:.8,s:1,f:0,c:0},{id:'window',x:.52,y:.5,s:1,f:0,c:4}],yard:[],cloud:[]},place:'room',open:0,day:{d:today(),n:0},self:[],earn:0,limit:3,voice:1});
let slot=0,S=null;
const load=i=>{try{const s=JSON.parse(ls.get('bj-pet-'+i));return s&&s.pets&&s.pets.length?Object.assign(fresh(),s):null}catch(e){return null}};
const save=()=>{if(S&&S.pets.length)ls.set('bj-pet-'+slot,JSON.stringify(S))};
const names=()=>{try{const n=JSON.parse(ls.get('bj-names'));if(Array.isArray(n)&&n.length===2)return n}catch(e){}return['첫째','둘째']};
const me=()=>S.pets[S.cur];
const stageOf=p=>{let s=0;ST.forEach((t,i)=>{if(p.nights>=t.at)s=i});return s};
const dayN=()=>{if(S.day.d!==today())S.day={d:today(),n:0};return S.day.n};
const resting=()=>S.step===0&&S.limit>0&&dayN()>=S.limit;

/* ───── 소리 ───── */
let ac=null,mute=ls.get('bj-pet-mute')==='1';
const audio=()=>{if(!ac){const K=window.AudioContext||window.webkitAudioContext;if(K)try{ac=new K()}catch(e){}}if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});return ac};
function tone(f,d=.15,t=0,type='sine',v=.16,f2){if(mute||!audio())return;const n=ac.currentTime+t,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,n);if(f2)o.frequency.exponentialRampToValueAtTime(f2,n+d);
 g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+.012);g.gain.exponentialRampToValueAtTime(.001,n+d);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+d+.02)}
function noise(d=.12,fq=2500,v=.12,t=0){if(mute||!audio())return;const n=ac.currentTime+t,l=Math.floor(ac.sampleRate*d),b=ac.createBuffer(1,l,ac.sampleRate),x=b.getChannelData(0);for(let i=0;i<l;i++)x[i]=(Math.random()*2-1)*(1-i/l);
 const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=fq;g.gain.value=v;s.connect(f).connect(g).connect(ac.destination);s.start(n)}
const N={tap:()=>tone(620,.09,0,'triangle',.14,820),pop:()=>tone(420,.12,0,'sine',.2,980),bub:()=>tone(300+rnd(300),.1,0,'sine',.12,900),coin:()=>{tone(988,.08,0,'square',.05);tone(1319,.22,.07,'square',.05)},
 no:()=>{tone(300,.14,0,'triangle',.14,240);tone(240,.18,.13,'triangle',.14,190)},yay:()=>[523,659,784,1047].forEach((f,i)=>tone(f,.24,i*.1,'triangle',.15)),
 grow:()=>[392,523,659,784,1047,1319].forEach((f,i)=>tone(f,.4,i*.13,'triangle',.15)),crunch:()=>{noise(.09,1800,.3);noise(.07,1200,.25,.1)},brush:()=>noise(.07,4200,.13),water:()=>noise(.16,1400,.09),buy:()=>{tone(784,.1,0,'triangle',.15);tone(1175,.25,.09,'triangle',.15)},
 gargle:()=>{for(let i=0;i<14;i++)tone(220+rnd(160),.07,i*.1,'triangle',.12,420)},spit:()=>noise(.25,900,.3)};
// 브람스 자장가 첫 부분 (1868년 곡, 저작권 없음)
const LULL=[[330,.5],[330,.5],[392,1.4],[330,.5],[330,.5],[392,1.4],[330,.5],[392,.5],[523,1],[494,1],[440,1],[440,.5],[392,1.4]];
let lullT=[];const lull=()=>{let t=0;LULL.forEach(([f,d])=>{lullT.push(setTimeout(()=>{tone(f,d*.75,0,'sine',.13);tone(f*2,d*.5,0,'sine',.03)},t*1000));t+=d*.48})};const lullStop=()=>{lullT.forEach(clearTimeout);lullT=[]};
function speak(t){if(mute||(S&&!S.voice)||!window.speechSynthesis)return;try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t.replace(/[~…♪]/g,' '));u.lang='ko-KR';u.pitch=1.5;u.rate=1;speechSynthesis.speak(u)}catch(e){}}
let toT;const toast=t=>{const b=$('#toast');b.textContent=t;b.classList.add('on');clearTimeout(toT);toT=setTimeout(()=>b.classList.remove('on'),2200);speak(t)};

/* ───── 반짝임과 동전 ───── */
function burst(x,y,n=12,par=document.body,kinds=['star','heart']){for(let i=0;i<n;i++){const a=Math.random()*6.28,r=(14+Math.random()*26)*U,d=el('pf',IC[kinds[i%kinds.length]],par);d.style.cssText=`position:${par===document.body?'fixed':'absolute'};left:${x}px;top:${y}px;--x:${Math.cos(a)*r}px;--y:${Math.sin(a)*r}px;animation-delay:${Math.random()*.15}s`;setTimeout(()=>d.remove(),1200)}}
const mid=e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]};
function paintCoins(){$('#coins b').textContent=S.coins.toLocaleString('ko-KR')}
function award(n,from){S.coins+=n;S.earn+=n;save();const [x,y]=from||[innerWidth/2,innerHeight*.6],[tx,ty]=mid($('#coins .ci')),k=Math.min(n,8);
 for(let i=0;i<k;i++)setTimeout(()=>{const c=el('fc',IC.coin,$('#fly'));c.style.left=x+(rnd(20)-10)*U+'px';c.style.top=y+(rnd(16)-8)*U+'px';c.getBoundingClientRect();requestAnimationFrame(()=>{c.style.left=tx+'px';c.style.top=ty+'px'});
  setTimeout(()=>{c.remove();N.coin();const b=$('#coins');b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop');if(i===k-1)paintCoins()},720)},i*80)}

/* ───── 첫 화면 ───── */
const show=id=>{document.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on',s.id===id))};
const houseSvg=c=>{const p=c?['#6cc8ff','#4aaeea','#d9f3ff']:['#ff8fb8','#f0709f','#ffe3ee'];return `<svg viewBox="0 0 220 220">${A.R(150,18,22,50,4,'#e0a566')}${A.P('M110,6L214,96L6,96Z',p[0],`stroke="${p[0]}" stroke-width="10" stroke-linejoin="round"`)}${A.R(26,92,168,112,8,p[2])}${A.P('M60,204L60,142Q60,96 110,96Q160,96 160,142L160,204Z','#fffaf0')}${A.R(14,200,192,10,5,p[1])}${A.heart(110,56,16,'#fff')}</svg>`};
function home(){clearTimeout(hintT);closeDeco(true);S=null;show('home');const n=names();
 $('#houses').innerHTML=[0,1].map(i=>{const s=load(i),p=s&&s.pets[s.cur];return `<button class="house" data-i="${i}">${houseSvg(i)}<span class="pin">${p?A.pet(p.sp,stageOf(p),s.wear[s.cur]||[]):`<span style="display:block;width:70%;margin:auto">${A.egg(i?'#cdeeff':'#ffd3e6',i?'#8fd0ff':'#ff9ecb')}</span>`}</span><span class="nm">${esc(n[i])}${jo(n[i],'이','').slice(n[i].length)}네 집</span></button>`}).join('');
 document.querySelectorAll('.house').forEach(b=>b.onclick=()=>enter(+b.dataset.i))}
async function enter(i){audio();N.tap();full();slot=i;S=load(i);if(!S){S=fresh();choose(false)}else startGame()}
async function full(){const d=document.documentElement;try{await (d.requestFullscreen?d.requestFullscreen({navigationUI:'hide'}):d.webkitRequestFullscreen&&d.webkitRequestFullscreen())}catch(e){}try{await screen.orientation.lock('landscape')}catch(e){}try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}}

/* ───── 새 친구 만나기 ───── */
function choose(more){show('hatch');const h=$('#hatch');const have=S.pets.map(p=>p.sp);
 h.innerHTML=`<div class="htitle">누구랑 살고 싶어?</div><div class="picks">${Object.keys(SP).filter(k=>!have.includes(k)).map(k=>`<button class="pick" data-k="${k}">${A.pet(k,0,[])}${SP[k].n}</button>`).join('')}</div>${more?`<button class="rb" style="position:absolute;left:var(--sl);top:8px">${IC.back}</button>`:''}`;
 speak('누구랑 살고 싶어?');if(more)h.querySelector('.rb').onclick=startGame;
 h.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{N.pop();speak(SP[b.dataset.k].n);hatch(b.dataset.k)})}
function hatch(sp){const h=$('#hatch'),cs={rabbit:['#ffd3e6','#ff9ecb'],cat:['#ffe0b8','#ffb057'],puppy:['#f6dcb8','#d9a066'],hamster:['#fff2a8','#ffc93d'],unicorn:['#e6dbff','#b48cff'],panda:['#e4e0ef','#8a84a0']}[sp];let n=0;
 h.innerHTML=`<div class="htitle">알을 톡톡톡!</div><div class="eggbox">${A.egg(...cs,0)}</div><div class="ptr" style="position:absolute;left:58%;top:62%">${IC.hand}</div>`;speak('알을 톡톡톡 두드려 봐!');
 const b=h.querySelector('.eggbox');b.onpointerdown=()=>{n++;N.tap();b.classList.remove('sh');void b.offsetWidth;b.innerHTML=A.egg(...cs,n);b.classList.add('sh');const p=h.querySelector('.ptr');p&&p.remove();if(n===3){b.onpointerdown=null;setTimeout(()=>{N.grow();burst(innerWidth/2,innerHeight/2,24);naming(sp)},350)}}}
function naming(sp){const h=$('#hatch'),L=['콩이','별이','솜이','구름이','딸기','초코'].filter(n=>!S.pets.some(p=>p.n===n));
 h.innerHTML=`<div class="htitle">안녕! 내 이름은 뭐야?</div><div class="born">${A.pet(sp,0,[],'happy')}</div><div class="names">${L.map(n=>`<button>${n}</button>`).join('')}<input id="nmIn" maxlength="6" placeholder="직접 쓰기"><button class="ok">좋아!</button></div>`;speak('안녕! 내 이름은 뭐야?');
 const go=n=>{n=n.trim();if(!n)return;S.pets.push({sp,n,nights:0});S.cur=S.pets.length-1;S.wear[S.cur]=[];if(S.step===0)S.step=1;save();N.yay();startGame();setTimeout(()=>toast(`${jo(n,'아','야')}, 만나서 반가워!`),300)};
 h.querySelectorAll('.names button:not(.ok)').forEach(b=>b.onclick=()=>go(b.textContent));const inp=$('#nmIn');h.querySelector('.ok').onclick=()=>go(inp.value);inp.onkeydown=e=>{if(e.key==='Enter')go(inp.value)}}

/* ───── 집 화면 ───── */
const g=$('#game');let hintT=0,wrong=false,hinted=false,live=null,friends=[],wakeN=0,busy=false;
$('#bHome').innerHTML=IC.back;$('#bSnd').innerHTML=IC.snd;$('#coins .ci').innerHTML=IC.coin;$('#bDeco span').innerHTML=IC.deco;$('#decoDone').innerHTML=IC.ok;
document.body.classList.toggle('mute',mute);
$('#bHome').onclick=()=>{N.tap();lullStop();home()};
// 소리: 톡 = 켜고 끄기, 꾹 = 어른 메뉴
{let t,long=false;const b=$('#bSnd');b.onpointerdown=()=>{long=false;t=setTimeout(()=>{long=true;adult()},1100)};b.onpointerup=b.onpointerleave=b.onpointercancel=()=>clearTimeout(t);b.oncontextmenu=e=>e.preventDefault();
 b.onclick=()=>{if(long)return;mute=!mute;ls.set('bj-pet-mute',mute?'1':'0');document.body.classList.toggle('mute',mute);if(mute){try{speechSynthesis.cancel()}catch(e){}}else N.tap()}}
addEventListener('contextmenu',e=>e.preventDefault());
function startGame(){show('game');const p=me();if(!S.place||PLACES.find(x=>x[0]===S.place)[2]>S.open)S.place='room';
 $('#acts').innerHTML=ACT.map(([k,n])=>`<button class="act" data-k="${k}">${IC[k]}${n}</button>`).join('');
 document.querySelectorAll('.act').forEach(b=>b.onclick=()=>press(b.dataset.k,b));paintCoins();drawPlace();refresh()}
function timeClass(){const h=DAY[S.step].h;g.classList.remove('morning','evening','night','asleep');if(S.step===0)g.classList.add('night','asleep');else if(h<9)g.classList.add('morning');else if(h>=19)g.classList.add('night');else if(h>=17)g.classList.add('evening')}
function who(){const p=me(),s=stageOf(p),a=ST[s].at,b=ST[s+1]?ST[s+1].at:a;$('#who .face').innerHTML=A.pet(p.sp,s,[]);$('#who b').textContent=p.n;$('#who .bar i').style.width=(ST[s+1]?(p.nights-a)/(b-a)*100:100)+'%'}
function refresh(){ // 지금 할 일에 맞춰 화면 갱신
 clearTimeout(hintT);hinted=wrong=false;wakeN=0;timeClass();who();const st=DAY[S.step],r=resting();
 $('#clock').innerHTML=clockSvg(S.step===0?6.5:st.h)+(S.step===0?(r?'쿨쿨 밤':'아침 6시 반'):hour(st.h));
 $('#track').innerHTML=DAY.map((d,i)=>`<i class="${i<S.step?'on':i===S.step?'now':''}">${i<S.step?IC[btnOf(d.k)]||'':''}</i>`).join('');
 document.querySelectorAll('.act').forEach(b=>b.classList.remove('hint'));
 if(!live)return;live.classList.toggle('sleep',S.step===0);friends.forEach(f=>f.classList.toggle('sleep',S.step===0));const z=live.querySelector('.zz');z&&z.remove();
 if(S.step===0){el('zz','<i>z</i><i>z</i><i>Z</i>',live);bub(r?'오늘은 푹 잘래. 내일 만나!':'톡톡 깨워 줘!');if(!r)speak('아침이야! 톡톡 깨워 주세요')}
 else{bub(st.cue);speak(st.cue);hintT=setTimeout(hint,me().nights===0&&S.pets.length===1?1800:8000)}}
function hint(){hinted=true;const k=btnOf(DAY[S.step].k),b=document.querySelector(`.act[data-k=${k}]`);b&&b.classList.add('hint')}
function bub(t){const b=$('#bub');if(!b)return;b.textContent=t;const r=()=>{b.style.marginLeft='0px';const q=b.getBoundingClientRect();let d=0;if(q.left<70)d=70-q.left;else if(q.right>innerWidth-8)d=innerWidth-8-q.right;b.style.marginLeft=d+'px'};r()}
async function press(k,b){if(busy||S.step===0)return;const st=DAY[S.step];audio();
 if(k!==btnOf(st.k)){wrong=true;N.no();live.classList.remove('no');void live.offsetWidth;live.classList.add('no');const t=`${ACT.find(a=>a[0]===k)[1]}? 지금은… ${st.do}`;bub(t);speak(t);hint();return}
 busy=true;clearTimeout(hintT);N.pop();const self=!hinted&&!wrong,i=S.step;document.querySelectorAll('.act').forEach(x=>x.classList.remove('hint'));
 const ok=await care(st.k,st);busy=false;if(!ok){refresh();return}
 if(self)S.self.push(i);if(st.k==='sleep'){nightEnd(self);return}
 S.step++;save();refresh();cheer();award(5+(self?2:0),mid(live));if(self)floatTxt('스스로 척척! +2')}
function floatTxt(t){const i=S.step;bub(t);$('#bub').classList.add('gold');setTimeout(()=>{const b=$('#bub');if(!S||!b)return;b.classList.remove('gold');if(S.step===i&&b.textContent===t)bub(DAY[i].cue)},1700)}
function cheer(){live.classList.add('happy','hop');N.yay();burst(...mid(live),10);setTimeout(()=>live&&live.classList.remove('happy','hop'),1300)}

/* 잠든 뒤 하루 정리 */
function nightEnd(){const p=me(),before=stageOf(p);award(5+(S.self.includes(12)?2:0)+15);p.nights++;dayN();S.day.n++;S.step=0;const after=stageOf(p),self=S.self.slice(),earn=S.earn;S.self=[];S.earn=0;
 if(after>before)S.grew=after;save();drawPlace();refresh();$('#bub').textContent='';
 const nx=ST[after+1],rest=resting();
 modal(`<h2>오늘도 참 잘했어요!</h2><div class="done13">${DAY.slice(1).map((d,i)=>`<span>${IC[btnOf(d.k)]}${self.includes(i+1)?`<em>${IC.star}</em>`:''}</span>`).join('')}</div>
 <div class="row" style="gap:10px"><span style="width:calc(var(--u)*9)">${IC.coin}</span>동전 ${earn}개를 모았어요</div>
 <div>${S.grew?`${esc(jo(p.n,'이가','가'))} 자고 나면 쑥 커져요!`:nx?`${nx.at-p.nights}밤 더 자면 ${nx.n}${jo(nx.n,'이','가').slice(nx.n.length)} 돼요`:`${p.nights}밤을 함께 잤어요`}</div>
 <div class="row"><button class="big ${rest?'no1':'pk'}">${rest?IC.sleep+'내일 또 만나요':IC.wake+'아침이 됐어요'}</button></div>`);
 speak(`오늘도 참 잘했어요! 동전 ${earn}개를 모았어요`);N.yay();$('#modal .big').onclick=()=>{N.tap();unmodal();refresh()}}
function wake(){if(resting()){N.tap();const t='쿨쿨… 오늘은 푹 잘래. 내일 만나!';bub(t);speak(t);return}
 wakeN++;N.tap();live.classList.remove('hop');void live.offsetWidth;live.classList.add('no');setTimeout(()=>live.classList.remove('no'),400);if(wakeN<3){bub(wakeN===1?'으음… 조금만 더…':'하아암~');return}
 S.step=1;save();const gr=S.grew;if(gr&&stageOf(me())===gr){delete S.grew;growUp(gr)}else{delete S.grew;refresh();cheer();award(5)}}
function growUp(s){const p=me(),gi=GIFT[s];S.open=Math.max(S.open,Math.min(2,s));let gift='';if(!p.g)p.g={};if(!p.g[s]){p.g[s]=1;S.coins+=gi.c;if(gi.i){S.own[gi.i]=(S.own[gi.i]||0)+1;gift=`<div style="width:calc(var(--u)*20)">${A.item(gi.i,0)}</div>${IT[gi.i][1]}`}else{S.cl=S.cl||{};S.cl[gi.w]=1;gift=`<div style="width:calc(var(--u)*20)">${A.pet(p.sp,s,[gi.w])}</div>${CLOTH[gi.w][0]}`}}
 save();paintCoins();drawPlace();refresh();clearTimeout(hintT);const np=PLACES.find(x=>x[2]===s);
 modal(`<h2>${esc(jo(p.n,'이가','가'))} 쑥 자랐어요!</h2><div class="row" style="align-items:flex-end;margin-top:0"><div style="width:calc(var(--u)*24);opacity:.5">${A.pet(p.sp,s-1,[])}</div><div style="width:calc(var(--u)*42)">${A.pet(p.sp,s,S.wear[S.cur]||[],'happy')}</div>
 <div style="text-align:center">${gift?`<div style="width:calc(var(--u)*13);margin:auto">${IC.gift}</div>선물이 왔어요!<div class="row" style="margin-top:6px;gap:8px">${gift}</div>동전 ${gi.c}개`:''}</div></div>
 <div style="margin-top:8px">이제 <b style="font-weight:400;color:#ff4f8f">${ST[s].n}</b>${jo(ST[s].n,'이에요','예요').slice(ST[s].n.length)}!${np?` ${np[1]}${jo(np[1],'이','가').slice(np[1].length)} 열렸어요`:''}</div><div class="row" style="margin-top:8px"><button class="big pk">우와!</button></div>`);
 N.grow();speak(`${jo(p.n,'이가','가')} 쑥 자랐어요! 선물이 왔어요!`);burst(innerWidth/2,innerHeight/2,26);$('#modal .big').onclick=()=>{N.pop();unmodal();refresh()}}

/* ───── 장소와 물건 ───── */
const sky=()=>`<div class="sky0"></div><div class="sunny"></div><div class="cl" style="left:12%;top:16%"></div><div class="cl" style="left:52%;top:26%;scale:.7"></div>`;
function backHtml(pl){return pl==='room'?`<div class="wall" style='background:${WALL[S.bg.wall][2]()}'></div><div class="base"></div><div class="floor" style='background:${FLOOR[S.bg.floor][2]()}'></div>`:sky()+`<div class="land ${pl==='cloud'?'full':''}">${SCN[S.bg[pl]][3]()}</div>`}
const zOf=o=>IT[o.id][0]==='깔개'?1:IT[o.id][0]==='벽'&&S.place==='room'?0:10+Math.round(o.y*1000);
let sel=-1;
function drawPlace(){$('#back').innerHTML=backHtml(S.place);drawObjs();
 $('#places').innerHTML=PLACES.map(([k,n,o])=>`<button class="pl ${S.place===k?'on':''} ${S.open<o?'lock':''}" data-k="${k}" aria-label="${n}">${IC[k]}${S.open<o?`<span class="lk">${IC.lock}</span>`:''}</button>`).join('');
 document.querySelectorAll('.pl').forEach(b=>b.onclick=()=>{const x=PLACES.find(q=>q[0]===b.dataset.k);if(S.open<x[2]){N.no();toast(`${ST[x[2]].at}밤 자면 ${jo(x[1],'이','가')} 열려요`);return}if(S.place===x[0])return;N.pop();speak(x[1]);S.place=x[0];save();sel=-1;drawPlace();refreshQuiet();if(g.classList.contains('decoing')){tools();cards()}})}
function refreshQuiet(){live.classList.toggle('sleep',S.step===0);if(S.step===0)el('zz','<i>z</i><i>z</i><i>Z</i>',live);bub(S.step===0?(resting()?'오늘은 푹 잘래. 내일 만나!':'톡톡 깨워 줘!'):DAY[S.step].cue)}
function styleObj(d,o){const i=IT[o.id];d.style.left=o.x*100+'%';d.style.top=o.y*100+'%';d.style.width=`calc(var(--u)*${i[3]*o.s})`;d.style.zIndex=zOf(o);d.style.transform=o.f?'scaleX(-1)':''}
function drawObjs(){const O=$('#objs');O.innerHTML='';S.put[S.place].forEach((o,i)=>{const d=el('obj'+(o.lit?' lit':'')+(i===sel?' sel':''),A.item(o.id,o.c),O);styleObj(d,o);d.dataset.i=i;grab(d,i)});
 friends=[];S.pets.forEach((p,i)=>{const s=stageOf(p),m=i===S.cur,d=el('live',`<div class="flipx">${A.pet(p.sp,s,S.wear[i]||[])}</div>`+(m?'<div id="bub"></div>':''),O);d.style.width=`calc(var(--u)*${ST[s].size*200/170*(m?1:.85)})`;const y=m?.815:.72+i*.012;d.style.top=y*100+'%';d.style.zIndex=10+Math.round(y*1000);d.style.left=(m?55:[16,84,30,72,90,8][i])+'%';
  if(m)live=d;else{friends.push(d);d.classList.toggle('sleep',S.step===0)}
  d.addEventListener('click',()=>{if(g.classList.contains('decoing'))return;audio();if(m&&S.step===0)return wake();if(S.step===0)return;N.pop();d.classList.remove('hop');void d.offsetWidth;d.classList.add('happy','hop');const [x,yy]=mid(d);burst(x,yy,5,document.body,['heart']);if(m&&!hinted)speak(DAY[S.step].cue);setTimeout(()=>d.classList.remove('happy','hop'),1200)})})}
setInterval(()=>{if(!S||!live||!g.classList.contains('on')||g.classList.contains('decoing')||S.step===0||document.hidden)return;const all=[live,...friends],d=all[rnd(all.length)],x=d===live?38+rnd(36):10+rnd(80),f=x<parseFloat(d.style.left);d.style.left=x+'%';d.querySelector('.flipx').style.transform=f?'scaleX(-1)':'';if(d===live)setTimeout(()=>bub($('#bub').textContent),1700)},5200);
document.addEventListener('visibilitychange',()=>{if(document.hidden){lullStop();return}if(S&&live&&S.step===0&&g.classList.contains('on')&&!$('#modal').classList.contains('on')&&!busy)refresh()});
function grab(d,i){let st=null;d.onpointerdown=e=>{const deco=g.classList.contains('decoing'),o=S.put[S.place][i];
  if(!deco){N.tap();d.classList.remove('wig');void d.offsetWidth;d.classList.add('wig');if(o.id==='lamp'||o.id==='moon'){o.lit=!o.lit;d.classList.toggle('lit',o.lit);save()}if(o.id==='piano')[523,659,784].forEach((f,k)=>tone(f,.3,k*.13,'triangle',.15));return}
  e.preventDefault();try{d.setPointerCapture(e.pointerId)}catch(_){}sel=i;document.querySelectorAll('.obj').forEach(x=>x.classList.toggle('sel',x===d));tools();N.tap();const r=$('#objs').getBoundingClientRect();st={r,dx:o.x-(e.clientX-r.left)/r.width,dy:o.y-(e.clientY-r.top)/r.height}};
 d.onpointermove=e=>{if(!st)return;const o=S.put[S.place][i];o.x=clamp((e.clientX-st.r.left)/st.r.width+st.dx,.03,.97);o.y=clampY(o,(e.clientY-st.r.top)/st.r.height+st.dy);styleObj(d,o)};
 d.onpointerup=d.onpointercancel=()=>{if(st){st=null;save()}}}
const clampY=(o,y)=>S.place!=='room'?clamp(y,.18,.98):IT[o.id][0]==='벽'?clamp(y,.16,.58):clamp(y,.63,.98);

/* ───── 꾸미기 + 가게 ───── */
const TABS=[['가구','가구'],['장난감','장난감'],['벽','벽 장식'],['깔개','깔개'],['바깥','바깥'],['bg','벽지·바닥'],['옷','옷']];let tab='가구';
$('#bDeco').onclick=()=>{if(busy)return;N.pop();clearTimeout(hintT);g.classList.add('decoing');sel=-1;tab=S.place==='room'?'가구':'바깥';tabs();cards();tools();speak('예쁘게 꾸며 볼까?')};
function closeDeco(q){if(!g.classList.contains('decoing'))return;g.classList.remove('decoing');sel=-1;if(!q){N.yay();save();drawPlace();refresh()}}
$('#decoDone').onclick=()=>closeDeco();
function tabs(){$('#tabs').innerHTML=TABS.map(([k,n])=>`<button class="${k===tab?'on':''}" data-k="${k}">${k==='bg'&&S.place!=='room'?'풍경':n}</button>`).join('');document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{N.tap();tab=b.dataset.k;speak(b.textContent);tabs();cards();$('#cards').scrollLeft=0})}
const spare=id=>(S.own[id]||0)-Object.values(S.put).reduce((n,a)=>n+a.filter(o=>o.id===id).length,0);
const list=()=>{ // 지금 탭에 보여 줄 물건
 if(tab==='bg'){const mk=(o,key)=>Object.keys(o).filter(k=>o[k][2]===key||o!==SCN).map(k=>({t:'bg',k,key,n:o[k][0],p:o[k][1],pic:`<div class="sw" style='${o===SCN?'':'background:'+o[k][2]()}'>${o===SCN?o[k][3]():''}</div>`,own:S.bgs[k],use:S.bg[key]===k}));return S.place==='room'?[...mk(WALL,'wall'),...mk(FLOOR,'floor')]:mk(SCN,S.place)}
 if(tab==='옷'){const w=S.wear[S.cur]||[];return Object.keys(CLOTH).map(k=>({t:'cl',k,n:CLOTH[k][0],p:CLOTH[k][1],pic:A.pet(me().sp,2,[k]),own:S.cl&&S.cl[k],use:w.includes(k)}))}
 return Object.keys(IT).filter(k=>IT[k][0]===tab).map(k=>({t:'it',k,n:IT[k][1],p:IT[k][2],pic:A.item(k,Object.keys(IT).indexOf(k)%7),own:spare(k)>0,cnt:spare(k)})).filter(x=>x.p>0||x.cnt>0)};
function cards(){const L=list().sort((a,b)=>(a.t==='it'?(b.cnt>0)-(a.cnt>0)||a.p-b.p:0)),c=$('#cards');c.innerHTML=L.map((x,i)=>`<button class="cd t-${x.t} ${x.own?'have':''} ${x.use?'use':''} ${!x.own&&S.coins<x.p?'poor':''}" data-i="${i}" aria-label="${x.n}"><span class="pic">${x.pic}</span><span class="pr">${x.own?(x.t==='it'?`${x.cnt}개 있어요`:x.use?'쓰는 중':'있어요'):IC.coin+x.p}</span></button>`).join('');
 c.querySelectorAll('.cd').forEach(b=>b.onclick=()=>take(L[+b.dataset.i],b))}
function take(x,b){audio();if(x.own){N.pop();use(x);return}
 if(S.coins<x.p){N.no();b.classList.add('wig');toast(`동전 ${x.p-S.coins}개만 더 모으자!`);return}
 N.tap();modal(`<button class="rb cx">${IC.x}</button><h2>${x.n}</h2><div style="height:calc(var(--u)*34);width:calc(var(--u)*50);margin:auto" class="cd t-${x.t}"><span class="pic">${x.pic}</span></div><div class="row"><button class="big no1 n">아니</button><button class="big y">${IC.coin}${x.p} 살래!</button></div>`);
 speak(`${x.n}, 동전 ${x.p}개야. 살까?`);$('#modal .cx').onclick=$('#modal .n').onclick=()=>{N.tap();unmodal()};
 $('#modal .y').onclick=()=>{unmodal();S.coins-=x.p;paintCoins();N.buy();if(x.t==='it')S.own[x.k]=(S.own[x.k]||0)+1;else if(x.t==='bg')S.bgs[x.k]=1;else{S.cl=S.cl||{};S.cl[x.k]=1}use(x);burst(innerWidth/2,innerHeight*.35,14)}}
function use(x){if(x.t==='it'){const wl=IT[x.k][0]==='벽';const o={id:x.k,x:.35+Math.random()*.3,y:wl?.42:.86,s:1,f:0,c:Object.keys(IT).indexOf(x.k)%7};S.put[S.place].push(o);sel=S.put[S.place].length-1;drawObjs();tools()}
 else if(x.t==='bg'){S.bg[x.key]=x.k;$('#back').innerHTML=backHtml(S.place)}
 else{const w=S.wear[S.cur]=S.wear[S.cur]||[],sl=A.WEAR[x.k].s,on=w.includes(x.k);S.wear[S.cur]=w.filter(k=>k!==x.k&&(A.WEAR[k].s!==sl));if(!on)S.wear[S.cur].push(x.k);drawObjs();live.classList.add('happy','hop');setTimeout(()=>live.classList.remove('happy','hop'),1200)}
 save();const sc=$('#cards').scrollLeft;cards();$('#cards').scrollLeft=sc}
function tools(){const t=$('#tools'),o=S.put[S.place][sel];t.classList.toggle('on',!!o);if(!o)return;
 t.innerHTML=[['big','크게'],['small','작게'],['flip','뒤집기'],['color','색 바꾸기'],['box','넣기']].map(([k,n])=>`<button class="rb" data-k="${k}" aria-label="${n}">${IC[k]}</button>`).join('');
 t.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k;N.tap();if(k==='big')o.s=Math.min(1.7,+(o.s*1.15).toFixed(2));if(k==='small')o.s=Math.max(.5,+(o.s/1.15).toFixed(2));if(k==='flip')o.f=o.f?0:1;if(k==='color')o.c=(o.c+1)%A.PAL.length;if(k==='box'){S.put[S.place].splice(sel,1);sel=-1;N.pop()}save();drawObjs();tools();if(k==='box')cards()})}
$('#back').onpointerdown=()=>{if(g.classList.contains('decoing')&&sel>=0){sel=-1;drawObjs();tools()}};

/* ───── 창: 성장 앨범, 어른 메뉴 ───── */
function modal(h){$('#modal').innerHTML=`<div class="card">${h}</div>`;$('#modal').classList.add('on')}
function unmodal(){$('#modal').classList.remove('on');$('#modal').innerHTML=''}
$('#who').onclick=()=>{if(busy)return;N.pop();const p=me(),s=stageOf(p),nx=ST[s+1],can=S.pets.every(q=>stageOf(q)>=3)&&S.pets.length<Object.keys(SP).length;
 modal(`<button class="rb cx">${IC.x}</button><h2>${esc(p.n)}</h2><div class="stg">${ST.map((t,i)=>`<div class="${i===s?'me':''}"><div class="${i>s?'nx':''}" style="width:${62+i*9}%;margin:auto">${A.pet(p.sp,i,i===s?S.wear[S.cur]||[]:[])}</div>${t.n}<br>${t.at?t.at+'밤':'태어남'}</div>`).join('')}</div>
 <div style="margin-top:6px">${p.nights}밤 잤어요.${nx?` ${nx.at-p.nights}밤 더 자면 ${nx.n}!`:' 다 자랐어요!'}</div>
 ${S.pets.length>1||can?`<div class="frs" style="margin-top:8px">${S.pets.map((q,i)=>`<button data-i="${i}" class="${i===S.cur?'on':''}">${A.pet(q.sp,stageOf(q),[])}${esc(q.n)}</button>`).join('')}${can?`<button class="new">${A.egg()}새 친구</button>`:''}</div>`:''}`);
 speak(nx?`${nx.at-p.nights}밤 더 자면 ${jo(nx.n,'이','가')} 돼!`:'다 자랐어!');
 $('#modal .cx').onclick=()=>{N.tap();unmodal()};document.querySelectorAll('.frs button[data-i]').forEach(b=>b.onclick=()=>{N.pop();S.cur=+b.dataset.i;save();unmodal();drawPlace();refresh()});
 const n=$('.frs .new');if(n)n.onclick=()=>{unmodal();if(S.step===0){toast('아침에 만나자!');return}clearTimeout(hintT);choose(true)}};
function adult(){clearTimeout(hintT);const n=names(),seg=(id,o,v)=>`<div class="seg" id="${id}">${o.map(([k,t])=>`<button data-v="${k}" class="${k===v?'on':''}">${t}</button>`).join('')}</div>`;
 modal(`<button class="rb cx">${IC.x}</button><h2>어른 메뉴</h2><div class="set"><span>실제 하루에 자는 밤</span>${seg('lim',[[1,'1밤'],[2,'2밤'],[3,'3밤'],[0,'제한 없음']],S.limit)}<span>말소리</span>${seg('voi',[[1,'켜기'],[0,'끄기']],S.voice)}<span>아이 이름</span><input id="kid" maxlength="8" value="${esc(n[slot])}"><span>이 집 처음부터</span><button class="pill" id="rst" style="color:#e04848">3초 꾹 누르면 모두 지워져요</button></div>`);
 $('#modal .cx').onclick=()=>{const v=$('#kid').value.trim();if(v){n[slot]=v;ls.set('bj-names',JSON.stringify(n))}unmodal();save();refresh()};
 const on=(id,f)=>document.querySelectorAll(id+' button').forEach(b=>b.onclick=()=>{N.tap();f(+b.dataset.v);save();document.querySelectorAll(id+' button').forEach(x=>x.classList.toggle('on',x===b))});on('#lim',v=>S.limit=v);on('#voi',v=>S.voice=v);
 let t;const r=$('#rst');r.onpointerdown=()=>{r.textContent='누르고 있어요…';t=setTimeout(()=>{ls.del('bj-pet-'+slot);unmodal();home()},3000)};r.onpointerup=r.onpointerleave=r.onpointercancel=()=>{clearTimeout(t);r.textContent='3초 꾹 누르면 모두 지워져요'}}

/* ───── 돌보기 놀이 ───── */
const K=$('#care');let quit=null,alive=0;
function care(k,st){return new Promise(res=>{$('#toast').classList.remove('on');alive++;const my=alive;K.className='on k-'+({nap:'sleep',snack:'meal'}[k]||k)+' '+['morning','evening','night'].filter(c=>g.classList.contains(c)).join(' ');
 K.innerHTML=`<button class="rb bk" aria-label="나가기">${IC.back}</button><div class="say"></div><div class="meter"><i></i></div>`;K.onpointerdown=K.onpointermove=K.onpointerup=K.onpointercancel=null;
 const end=ok=>{if(my!==alive)return;alive++;lullStop();cancelAnimationFrame(raf);K.className='';K.innerHTML='';K.onpointerdown=K.onpointermove=K.onpointerup=K.onpointercancel=null;res(ok)};K.querySelector('.bk').onclick=()=>{N.tap();end(false)};
 const x={ok:()=>my===alive,say:t=>{K.querySelector('.say').textContent=t;speak(t)},bar:v=>{K.querySelector('.meter i').style.width=v*100+'%'},end:()=>end(true),
  pet:(h,bot=0,wear)=>{const p=me(),d=el('cp',A.pet(p.sp,stageOf(p),wear||[]),K);d.style.width=`calc(var(--u)*${h*200/232})`;d.style.bottom=`calc(var(--u)*${bot})`;return d},
  after:async(d,t)=>{x.bar(1);x.say(t);N.yay();d.classList.add('happy');const c=mid(d);burst(c[0],c[1],18,K);await wait(1900);if(my===alive)end(true)}};
 ({wash:()=>scrub(x,false),bath:()=>scrub(x,true),meal:()=>eat(x,st),snack:()=>eat(x,null),brush:()=>brush(x),play:()=>play(x),nap:()=>sleep(x,false),sleep:()=>sleep(x,true)})[k]()})}
let raf=0;
const headOf=d=>{const c=mid(d.querySelector('.hc')),s=ST[stageOf(me())];return{x:c[0],y:c[1],k:d.querySelector('svg').getBoundingClientRect().width/200*s.hs}};
// 얼굴 가운데가 화면 높이 y% 에 오도록 맞춤
const headTo=(d,y)=>{const h=headOf(d);d.style.bottom=parseFloat(getComputedStyle(d).bottom)+h.y-y*U+'px'};
// 손가락을 따라다니는 도구. 지나간 선 위의 목표를 모두 찾음
function rub(tool,cb){let last=null;const mv=e=>{const p=[e.clientX,e.clientY];tool.style.left=p[0]+'px';tool.style.top=p[1]+'px';const a=last||p;last=p;cb((x,y,r)=>{const dx=p[0]-a[0],dy=p[1]-a[1],l=dx*dx+dy*dy,t=l?clamp(((x-a[0])*dx+(y-a[1])*dy)/l,0,1):0;return Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y)<r},Math.hypot(p[0]-a[0],p[1]-a[1]))};
 let down=false;K.onpointerdown=e=>{if(e.target.closest('.rb'))return;down=true;last=null;tool.classList.remove('idle');mv(e)};K.onpointermove=e=>{if(down)mv(e)};K.onpointerup=K.onpointercancel=()=>{down=false;last=null}}

/* 세수·목욕: 비누 거품 → 물로 헹구기 */
function scrub(x,body){const d=x.pet(body?84:118,body?4:-34);if(body)el('tub',`<svg viewBox="0 0 208 74">${A.P('M6,14L202,14Q200,70 160,70L48,70Q8,70 6,14Z','#ff9ecb')}${A.R(0,4,208,17,8.5,'#fff')}${A.star(104,44,12,'#ffe066')}</svg>`,K);
 if(!body)headTo(d,58);const h=headOf(d),sp=[];const add=(px,py)=>sp.push({x:px,y:py});
 [[0,-.72],[-.66,-.3],[.66,-.3],[0,-.15],[-.74,.32],[.74,.32],[-.34,.62],[.34,.62]].forEach(([a,b])=>add(h.x+a*56*h.k,h.y+b*48*h.k));
 if(body){const r=d.getBoundingClientRect(),top=h.y+50*h.k,bot=Math.min(r.bottom,innerHeight-27*U);[[-.5,.35],[.5,.35],[0,.6]].forEach(([a,b])=>add(h.x+a*56*h.k,top+(bot-top)*b))}
 pick(sp,body?6:4).forEach(s=>{s.d=el('sp',IC.dirt,K);s.d.style.cssText=`left:${s.x}px;top:${s.y}px;width:${25*h.k}px`});
 let ph=1,n=0;const T=el('tool idle',IC.soap,K);T.style.left='74%';T.style.top='52%';x.say(body?'온몸을 비누로 쓱쓱!':'비누로 얼굴을 쓱쓱!');
 const tot=sp.length*2,rings=()=>{if(!x.ok())return;K.querySelectorAll('.ring').forEach(e=>e.remove());const left=sp.filter(s=>ph===1?!s.f:s.f);if(left.length<=3)left.forEach(s=>{const r=el('sp ring','',K);r.style.cssText=`left:${s.x}px;top:${s.y}px;width:${15*U}px;height:${15*U}px`})};
 let snd=0;rub(T,hit=>{const now=performance.now();if(now-snd>110){snd=now;ph===1?N.bub():ph===2&&N.water()}
  if(ph===2&&Math.random()<.5){const w=el('drop','',K);w.style.left=parseFloat(T.style.left)+(rnd(20)-14)*U+'px';w.style.top=parseFloat(T.style.top)+8*U+'px';setTimeout(()=>w.remove(),600)}
  let ch=false;sp.forEach(s=>{if(ph===1&&!s.f&&hit(s.x,s.y,11*U)){s.f=el('sp foam',IC.foam,K);s.f.style.cssText=`left:${s.x}px;top:${s.y}px;width:${(30+rnd(10))*h.k}px`;n++;ch=true}
   else if(ph===2&&s.f&&hit(s.x,s.y,12*U)){s.f.remove();s.f=null;s.d&&s.d.remove();n++;ch=true}});
  if(!ch)return;x.bar(n/tot);rings();
  if(ph===1&&sp.every(s=>s.f)){ph=0;N.pop();setTimeout(()=>{if(!x.ok())return;ph=2;T.innerHTML=IC.shower;x.say('물로 깨끗이 헹구자!');rings()},500)}
  else if(ph===2&&sp.every(s=>!s.f)){ph=3;K.onpointermove=null;T.remove();x.after(d,body?'뽀송뽀송! 개운해!':'뽀득뽀득! 상쾌해!')}})}

/* 밥과 간식 */
const MENU=[['rice','onigiri','sandwich','noodle'],['egg','fish','chicken','tofu'],['broccoli','carrot','tomato','cucumber']],SNK=['strawberry','apple','banana','milk','yogurt','cookie'];
function eat(x,st){const d=x.pet(82,20,S.wear[S.cur]),meal=!!st,fs=meal?MENU.map(m=>m[rnd(4)]):pick(SNK,3);el('table','',K);const h=headOf(d),mx=h.x,my=h.y+24*h.k;let n=0,eating=false;
 x.say(meal?`${st.t}! 골고루 먹여 줘!`:'간식은 하나만 골라 줘!');
 fs.forEach((f,i)=>{const D=el('dish',`<span>${A.food(f)}</span>`,K);D.style.left=[17,50,83][i]+'%';D.style.top='84%';let m=null,moved=0,sx,sy;
  D.onpointerdown=e=>{if(eating||D.classList.contains('gone')||m)return;e.preventDefault();try{D.setPointerCapture(e.pointerId)}catch(_){}N.pop();speak(FOOD[f][0]);m=el('morsel drag',A.food(f),K);moved=0;sx=e.clientX;sy=e.clientY;m.style.left=sx+'px';m.style.top=sy+'px';D.classList.add('gone');d.classList.add('open')};
  D.onpointermove=e=>{if(!m||m.done)return;moved=Math.max(moved,Math.hypot(e.clientX-sx,e.clientY-sy));m.style.left=e.clientX+'px';m.style.top=e.clientY+'px'};
  const up=async e=>{if(!m||m.done)return;const near=Math.hypot(e.clientX-mx,e.clientY-my)<36*U||e.clientY<innerHeight*.62;if(moved>12&&!near){m.remove();m=null;D.classList.remove('gone');d.classList.remove('open');return}
   m.done=1;eating=true;const q=m;q.classList.remove('drag');q.style.left=mx+'px';q.style.top=my+4*U+'px';d.classList.remove('open');d.classList.add('munch');
   for(const s of [.8,.52,.25,0]){await wait(330);if(!x.ok())return;N.crunch();q.style.transform=`scale(${s})`}q.remove();m=null;await wait(200);if(!x.ok())return;d.classList.remove('munch');eating=false;n++;
   if(!meal){K.querySelectorAll('.dish:not(.gone)').forEach(o=>o.style.opacity=.3);eating=true;x.after(d,'냠냠! 딱 하나만 먹기 성공!')}else{x.bar(n/3);if(n===3)x.after(d,'골고루 다 먹었다! 잘 먹었습니다!');else{d.classList.add('happy');setTimeout(()=>d.classList.remove('happy'),600)}}};
  D.onpointerup=up;D.onpointercancel=up})}

/* 양치: 이 12개를 하얗게 → 물로 오글오글 */
function brush(x){const d=x.pet(212,-92,S.wear[S.cur]);d.classList.add('noM');headTo(d,27);
 const tw=27,X=i=>19+i*tw,gs=pick([0,1,2,3,4,5,6,7,8,9,10,11],5);
 const M=el('mouth',`<svg viewBox="0 0 200 128">${A.R(4,2,192,124,50,'#ff8fab')}${A.R(11,9,178,110,44,'#8a2f4f')}${A.E(100,98,42,20,'#ff8fab')}<g>${[...Array(12)].map((_,i)=>{const up=i<6,c=i%6,e=c===0||c===5;return A.R(X(c)+1,up?(e?20:11):(e?78:84),tw-2,up?(e?30:38):(e?28:33),8,'#f2d77c','class="tooth"')}).join('')}</g>${gs.map(i=>`<g class="gm" data-i="${i}"><svg x="${X(i%6)+3}" y="${i<6?20:86}" width="22" height="22" viewBox="0 0 64 64">${IC.germ.replace(/<\/?svg[^>]*>/g,'')}</svg></g>`).join('')}</svg>`,K);M.style.top='39%';
 const te=[...M.querySelectorAll('.tooth')].map((e,i)=>({e,i,n:0,go:0,c:mid(e)})),T=el('tool idle',IC.brush,K);T.style.left='80%';T.style.top='66%';x.say('이를 쓱쓱 싹싹 닦아 줘!');let snd=0,fin=false;const col=['#f2d77c','#f7e5a8','#fbf1cf','#ffffff'];
 rub(T,(hit,len)=>{if(fin)return;const now=performance.now();if(len>2&&now-snd>120){snd=now;N.brush()}let ch=0;te.forEach(t=>{if(t.n>=3||!hit(t.c[0],t.c[1],11*U))return;t.go+=len;if(t.go>7*U){t.go=0;t.n++;ch=1;t.e.setAttribute('fill',col[t.n]);if(t.n===3){const q=M.querySelector(`.gm[data-i="${t.i}"]`);if(q&&!q.classList.contains('off')){q.classList.add('off');N.pop()}burst(t.c[0],t.c[1],2,K,['star'])}}});
  if(!ch)return;x.bar(te.reduce((a,t)=>a+t.n,0)/40);if(te.every(t=>t.n>=3)){fin=true;K.onpointerdown=K.onpointermove=null;T.remove();cup()}});
 function cup(){x.say('컵을 톡! 물로 오글오글~');const c=el('tool','',K);c.innerHTML=IC.cup;c.style.cssText='left:84%;top:66%;pointer-events:auto;cursor:pointer';const p=el('ptr',IC.hand,K);p.style.cssText='left:87%;top:72%';
  c.onclick=async()=>{c.onclick=null;p.remove();c.remove();N.pop();M.style.display='none';d.style.bottom='';d.style.width=`calc(var(--u)*${110*200/232})`;d.style.bottom='0px';headTo(d,56);d.classList.remove('noM');d.classList.add('gargle');x.say('오글오글오글~');N.gargle();await wait(1600);if(!x.ok())return;d.classList.remove('gargle');d.classList.add('open');N.spit();x.say('퉤!');const q=headOf(d);for(let i=0;i<9;i++){const w=el('drop','',K);w.style.left=q.x+(rnd(18)-9)*U+'px';w.style.top=q.y+(16+rnd(8))*U+'px';setTimeout(()=>w.remove(),600)}await wait(800);if(!x.ok())return;d.classList.remove('open');x.after(d,'반짝반짝! 이가 하얘졌어!')}}}

/* 놀이 3가지 → 장난감 정리 */
function play(x){el('grass','',K);[catchStar,bubbles,hide][me().nights%3](x,()=>x.ok()&&tidy(x))}
function catchStar(x,next){const d=x.pet(46,8,S.wear[S.cur]);x.say('별을 받아 줘! 손가락으로 움직여!');let px=innerWidth/2,tx=px,n=0,its=[],t0=0,last=0;K.onpointerdown=K.onpointermove=e=>{tx=clamp(e.clientX,14*U,innerWidth-14*U)};
 const f=t=>{if(!x.ok())return;const dt=Math.min(.04,(t-(last||t))/1000);last=t;px+=(tx-px)*Math.min(1,dt*9);d.style.left=px+'px';if(t-t0>850){t0=t;const k=pick(['star','star','heart','strawberry','apple'],1)[0],e=el('fallt',IC[k]||A.food(k),K);its.push({e,x:(.12+Math.random()*.76)*innerWidth,y:-10*U,v:(30+rnd(12))*U})}
  its=its.filter(i=>{i.y+=i.v*dt;i.e.style.transform=`translate(${i.x}px,${i.y}px)`;if(Math.abs(i.x-px)<20*U&&i.y>52*U&&i.y<90*U){i.e.remove();n++;N.coin();burst(i.x,i.y,4,K,['star']);x.bar(n/12);d.classList.add('happy');setTimeout(()=>d.classList.remove('happy'),350);return false}if(i.y>112*U){i.e.remove();return false}return true});
  if(n>=10){its.forEach(i=>i.e.remove());K.onpointerdown=K.onpointermove=null;d.remove();N.yay();next();return}raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)}
function bubbles(x,next){const d=x.pet(46,8,S.wear[S.cur]);d.style.left='14%';x.say('비눗방울을 톡톡 터뜨리자!');let n=0,its=[],t0=0,last=0;
 const f=t=>{if(!x.ok())return;const dt=Math.min(.04,(t-(last||t))/1000);last=t;if(t-t0>650&&its.length<7){t0=t;const k=pick(['star','heart','strawberry','carrot','banana'],1)[0],b={x:(.26+Math.random()*.62)*innerWidth,y:112*U,v:(15+rnd(10))*U,p:Math.random()*6};b.e=el('bubl',IC[k]||A.food(k),K);b.e.onpointerdown=()=>{if(b.off)return;b.off=1;n++;N.pop();burst(b.cx,b.y,5,K);b.e.remove();x.bar(n/14);d.classList.add('happy','hop');setTimeout(()=>d.classList.remove('happy','hop'),500)};its.push(b)}
  its=its.filter(b=>{if(b.off)return false;b.y-=b.v*dt;b.cx=b.x+Math.sin(t/700+b.p)*6*U;b.e.style.transform=`translate(${b.cx}px,${b.y}px)`;if(b.y<-14*U){b.e.remove();return false}return true});
  if(n>=12){its.forEach(b=>b.e.remove());d.remove();N.yay();next();return}raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)}
async function hide(x,next){const pos=[18,40,62,84],B=[],BH=42;const d=el('hid',A.pet(me().sp,stageOf(me()),[]),K);pos.forEach((p,i)=>{const b=el('bush',IC.bush,K);b.style.left=p+'%';b.style.top=i%2?'88%':'94%';B.push(b)});let prev=-1;
 for(let r=0;r<3;r++){let a;do a=rnd(4);while(a===prev);prev=a;d.classList.remove('happy');d.style.transition='none';d.style.left=pos[a]+'%';d.style.top=(a%2?88:94)-BH+'%';d.style.transform=`translateY(${8*U}px)`;d.getBoundingClientRect();d.style.transition='';x.say('꼭꼭 숨어라! 어디 숨었게?');await wait(700);if(!x.ok())return;
  const peek=()=>{d.style.transform=`translateY(${-9*U}px)`;B[a].classList.add('wig');setTimeout(()=>{if(!d.found)d.style.transform=`translateY(${8*U}px)`;B[a].classList.remove('wig')},850)};d.found=false;peek();const iv=setInterval(()=>x.ok()?peek():clearInterval(iv),3600);
  await new Promise(ok=>B.forEach((b,i)=>b.onclick=()=>{if(d.found||!x.ok())return;if(i===a){d.found=true;clearInterval(iv);d.style.transform=`translateY(${-25*U}px)`;d.classList.add('happy');N.yay();x.say('찾았다!');burst(...mid(b),10,K);x.bar((r+1)*.27);setTimeout(ok,1300)}else{N.no();b.classList.remove('wig');void b.offsetWidth;b.classList.add('wig')}}));if(!x.ok())return}
 B.forEach(b=>b.remove());d.remove();next()}
function tidy(x){x.say('다 놀았으면 장난감 정리!');const d=x.pet(42,8,S.wear[S.cur]);d.style.left='14%';const b=el('bsk',IC.basket,K);let n=0;const P=[[30,40],[72,34],[84,70],[32,74]];
 pick(['teddy','ball','blocks','train','rocking'],4).forEach((k,i)=>{const t=el('toy',A.item(k,rnd(6)),K);t.style.cssText=`left:${P[i][0]}%;top:${P[i][1]}%;width:${k==='ball'?16:k==='train'?34:25}vh`;let on=false,mv=0,sx,sy;
  t.onpointerdown=e=>{if(t.done)return;on=true;mv=0;sx=e.clientX;sy=e.clientY;try{t.setPointerCapture(e.pointerId)}catch(_){}t.classList.add('drag');N.tap()};t.onpointermove=e=>{if(!on)return;mv=Math.max(mv,Math.hypot(e.clientX-sx,e.clientY-sy));t.style.left=e.clientX+'px';t.style.top=e.clientY+'px'};
  t.onpointerup=t.onpointercancel=()=>{if(!on)return;on=false;t.classList.remove('drag');const r=b.getBoundingClientRect(),c=mid(t);if(mv<10||(c[0]>r.left-6*U&&c[0]<r.right+6*U&&c[1]>r.top-16*U)){t.done=1;t.style.left='50%';t.style.top='80%';t.style.scale=.45;t.style.zIndex=4;N.pop();n++;x.bar(.82+n*.045);setTimeout(()=>{t.style.display='none'},420);if(n===4)setTimeout(()=>x.ok()&&x.after(d,'장난감이 제자리로! 깨끗하다!'),500)}}})}

/* 낮잠·밤잠: (불 끄기) → 이불 → 토닥토닥 */
function sleep(x,night){el('stars0','',K);el('hb','',K);el('pw','',K);const d=x.pet(80,4);d.style.zIndex=5;headTo(d,41);const b=el('bk2','',K),hand=(l,t)=>{K.querySelectorAll('.ptr').forEach(e=>e.remove());if(l!=null){const p=el('ptr',IC.hand,K);p.style.left=l;p.style.top=t}};
 const blanket=()=>{x.say('이불을 끌어 올려 덮어 주자!');hand('50%','70%');let y=null;const up=()=>{b.onpointerdown=b.onpointermove=b.onpointerup=null;b.style.transform='';b.classList.add('up');N.pop();hand();x.bar(night?.5:.35);setTimeout(()=>x.ok()&&pat(),700)};
  b.onpointerdown=e=>{y=e.clientY;try{b.setPointerCapture(e.pointerId)}catch(_){}};b.onpointermove=e=>{if(y!==null&&y-e.clientY>7*U)up()};b.onpointerup=()=>{if(y!==null)up()}};
 const pat=()=>{x.say('토닥토닥 해 주세요');hand('56%','44%');let n=0,l=0;K.onpointerdown=async e=>{if(e.target.closest('.rb'))return;const t=performance.now();if(t-l<250||n>=6)return;l=t;hand();tone(LULL[n][0],.5,0,'sine',.14);burst(e.clientX,e.clientY,2,K,['heart']);n++;x.bar((night?.5:.35)+n*.08);d.classList.remove('munch');
   if(n===4)d.classList.add('sleep');if(n===6){K.onpointerdown=null;el('zz','<i>z</i><i>z</i><i>Z</i>',d);if(!night)K.classList.add('dim');x.say(night?'잘 자~ 좋은 꿈 꿔':'새근새근… 낮잠 시간');lull();await wait(night?4800:3600);if(!x.ok())return;x.bar(1);if(night)return x.end();d.classList.remove('sleep');const z=d.querySelector('.zz');z&&z.remove();K.classList.remove('dim');x.after(d,'잘 잤다! 힘이 불끈!')}}};
 if(night){const o=el('lampb',A.item('lamp',1),K);x.say('불을 꺼 주세요');const p=()=>hand('84%','44%');p();o.onclick=()=>{o.onclick=null;N.tap();o.classList.add('off');K.classList.add('dark');x.bar(.25);hand();setTimeout(()=>x.ok()&&blanket(),900)}}else blanket()}

/* ───── 설치, 시작 ───── */
document.querySelector('.hsky').innerHTML=`<div class="sunny" style="--sun:#ffd84d;right:9%;top:9%"></div><div class="cl" style="--cloud:#fff;left:6%;top:14%"></div><div class="cl" style="--cloud:#fff;left:66%;top:34%;scale:.7"></div>`+['flowers','tree','mailbox'].map((k,i)=>`<div style="position:absolute;width:calc(var(--u)*${[34,44,15][i]});${['left:3%;bottom:6%','right:2%;bottom:16%','left:50%;translate:-50% 0;bottom:12%'][i]}">${A.item(k,[0,6,4][i])}</div>`).join('');
let inst=$('#inst'),instEv=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;inst.classList.add('on')});
inst.onclick=async()=>{if(!instEv)return;instEv.prompt();try{await instEv.userChoice}catch(_){}instEv=null;inst.classList.remove('on')};addEventListener('appinstalled',()=>inst.classList.remove('on'));
if('serviceWorker' in navigator&&location.hostname.endsWith('github.io')){const had=!!navigator.serviceWorker.controller;let re=false;navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(()=>{});
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!re){re=true;location.reload()}})}
home();
window.PETGAME={get S(){return S},save,DAY};
})();
