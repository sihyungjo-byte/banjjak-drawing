/* 반짝 그림판: 아이별 프로필 (그림·진행 상황을 따로 저장). 이름은 기기 안에만 저장 */
(()=>{
const SP=Storage.prototype,og=SP.getItem,os=SP.setItem,orm=SP.removeItem;
let cur=+(og.call(localStorage,'bj-profile')||0)===1?1:0;
// 'banjjak-…' 저장값은 둘째 프로필일 때 'banjjak-p2-…'로 따로 보관 (첫째는 기존 저장값 그대로)
const map=k=>(cur===1&&typeof k==='string'&&k.startsWith('banjjak-')&&!k.startsWith('banjjak-p2-'))?'banjjak-p2-'+k.slice(8):k;
SP.getItem=function(k){return og.call(this,this===localStorage?map(k):k)};
SP.setItem=function(k,v){return os.call(this,this===localStorage?map(k):k,v)};
SP.removeItem=function(k){return orm.call(this,this===localStorage?map(k):k)};

// 내 사진(IndexedDB)도 프로필별로
const P=window.PHOTO,all0=P.all,put0=P.put;
P.all=()=>all0().then(a=>a.filter(p=>(p.pf||0)===cur));
P.put=p=>put0(Object.assign({},p,{pf:cur}));

const names=()=>{try{return JSON.parse(og.call(localStorage,'bj-names'))||['첫째','둘째']}catch(e){return['첫째','둘째']}};
document.head.insertAdjacentHTML('beforeend',`<style>
.pf{position:absolute;top:12px;z-index:3;display:flex;align-items:center;gap:6px;background:#fff;border:4px solid #fff;border-radius:26px;
 padding:6px 16px 6px 12px;font-size:clamp(18px,4.6vmin,26px);box-shadow:0 5px 0 rgba(0,0,0,.12);opacity:.55;transform:scale(.92);transition:all .2s}
.pf b{color:#ff4f8f;font-size:1.15em;line-height:1}
.pf.on{opacity:1;transform:scale(1.05);border-color:#ff7eb6;background:#fff0f6}
.pf.on b{animation:beat 1s ease-in-out infinite}
@keyframes beat{50%{transform:scale(1.25)}}
#pf0{left:14px}#pf1{right:14px}
#pfEdit{position:fixed;inset:0;z-index:30;background:rgba(58,44,90,.6);display:none;align-items:center;justify-content:center}
#pfEdit.on{display:flex}
#pfEdit div{background:#fff;border-radius:22px;padding:18px;display:flex;gap:10px;align-items:center;font-size:20px}
#pfEdit input{font:inherit;font-size:22px;width:9em;padding:8px 12px;border:3px solid #ffb3d4;border-radius:14px;user-select:text;-webkit-user-select:text}
#pfEdit button{background:#ff7eb6;color:#fff;border-radius:14px;padding:10px 16px}
</style>`);
const home=document.querySelector('#home');
home.insertAdjacentHTML('beforeend','<button class="pf" id="pf0"><b>♥</b><span></span></button><button class="pf" id="pf1"><b>♥</b><span></span></button>');
document.body.insertAdjacentHTML('beforeend','<div id="pfEdit"><div>이름 <input id="pfIn" maxlength="8"><button id="pfOk">확인</button></div></div>');
function paint(){const n=names();[0,1].forEach(i=>{const b=document.getElementById('pf'+i);b.querySelector('span').textContent=n[i];b.classList.toggle('on',i===cur)})}
paint();
function choose(i){if(i===cur)return;try{window.BJ&&BJ.saveNow()}catch(e){}cur=i;os.call(localStorage,'bj-profile',String(i));paint();
 try{BJ.beep(660,.08);setTimeout(()=>BJ.beep(990,.1),90)}catch(e){}}
// 톡: 프로필 바꾸기 / 꾹(1.2초): 이름 바꾸기 (부모용)
let lt=null,longed=false,editing=0;
[0,1].forEach(i=>{const b=document.getElementById('pf'+i);
 b.addEventListener('pointerdown',()=>{longed=false;clearTimeout(lt);lt=setTimeout(()=>{longed=true;editing=i;const e=document.getElementById('pfEdit');document.getElementById('pfIn').value=names()[i];e.classList.add('on');setTimeout(()=>document.getElementById('pfIn').focus(),50)},1200)});
 ['pointerup','pointerleave','pointercancel'].forEach(v=>b.addEventListener(v,()=>clearTimeout(lt)));
 b.addEventListener('click',()=>{if(longed){longed=false;return}choose(i)})});
document.getElementById('pfOk').onclick=()=>{const v=document.getElementById('pfIn').value.trim();if(v){const n=names();n[editing]=v;os.call(localStorage,'bj-names',JSON.stringify(n))}
 document.getElementById('pfEdit').classList.remove('on');paint()};
document.getElementById('pfIn').addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('pfOk').click()});
window.PROFILE={get cur(){return cur},names};
})();
