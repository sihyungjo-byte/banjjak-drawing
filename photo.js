/* 반짝 그림판: 내 사진 저장(기기 안 IndexedDB)과 사진 → 선 그림 / 점 잇기 변환 */
window.PHOTO=(()=>{
/* ---------- 저장 ---------- */
let dbp=null;
function db(){return dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('banjjak',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('photos',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))}
function tx(mode,fn){return db().then(d=>new Promise((res,rej)=>{const t=d.transaction('photos',mode),s=t.objectStore('photos');const q=fn(s);
 t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}))}
const all=()=>tx('readonly',s=>s.getAll()).then(a=>(a||[]).sort((x,y)=>y.id-x.id));
const put=p=>tx('readwrite',s=>s.put(p));
const del=id=>tx('readwrite',s=>s.delete(id));

/* 사진 파일 → 긴 변 1400px JPEG */
function fileToData(f){return new Promise((res,rej)=>{const u=URL.createObjectURL(f),im=new Image();
 im.onload=()=>{const k=Math.min(1,2200/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.92))};
 im.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('img'))};im.src=u})}

/* ---------- 공통: 화면 안에 맞추기 ---------- */
function fit(W,H,iw,ih,m=.94){const s=Math.min(W/iw,H/ih)*m,w=iw*s,h=ih*s;return{x:(W-w)/2,y:(H-h)/2,w,h,s}}

/* 작업용 회색조 배열 (긴 변 최대 MAXW) */
function grayOf(img,MAXW=700){const k=Math.min(1,MAXW/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(1,Math.round(img.naturalWidth*k)),h=Math.max(1,Math.round(img.naturalHeight*k));
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);
 const d=x.getImageData(0,0,w,h).data,g=new Float32Array(w*h);for(let i=0;i<w*h;i++)g[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];return{g,w,h}}
function blur(g,w,h,r){if(r<1)return g.slice();const I=new Float64Array((w+1)*(h+1));
 for(let y=0;y<h;y++){let s=0;for(let x=0;x<w;x++){s+=g[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+s}}
 const o=new Float32Array(w*h);for(let y=0;y<h;y++){const y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);for(let x=0;x<w;x++){const x0=Math.max(0,x-r),x1=Math.min(w,x+r+1);
  o[y*w+x]=(I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0])/((x1-x0)*(y1-y0))}}return o}
function dilate(m,w,h){const o=m.slice();for(let y=0;y<h;y++)for(let x=0;x<w;x++){const j=y*w+x;if(m[j])continue;
 if((x>0&&m[j-1])||(x<w-1&&m[j+1])||(y>0&&m[j-w])||(y<h-1&&m[j+w]))o[j]=1}return o}
/* 연결된 덩어리 크기 */
function components(m,w,h){const lab=new Int32Array(w*h).fill(-1),sizes=[],st=[];
 for(let i=0;i<w*h;i++){if(!m[i]||lab[i]>=0)continue;const id=sizes.length;let n=0;st.push(i);lab[i]=id;
  while(st.length){const j=st.pop();n++;const x=j%w,y=(j-x)/w;
   for(const k of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(k>=0&&m[k]&&lab[k]<0){lab[k]=id;st.push(k)}}
  sizes.push(n)}return{lab,sizes}}

/* ---------- 사진 → 선 그림 (level 0 자세히, 1 보통, 2 단순하게) ---------- */
function lineMaskOf(img,level){
 const {g,w,h}=grayOf(img),sm=blur(g,w,h,level===0?0:1),bg=blur(g,w,h,[5,7,9][level]);
 const K=[7,12,18][level],m=new Uint8Array(w*h);
 for(let i=0;i<w*h;i++)if(sm[i]<bg[i]-K||sm[i]<55)m[i]=1;
 const {lab,sizes}=components(m,w,h),MIN=Math.round(w*h*[.00004,.00015,.0005][level])+3;
 for(let i=0;i<w*h;i++)if(m[i]&&sizes[lab[i]]<MIN)m[i]=0;
 return{m:level>0?dilate(m,w,h):m,w,h,g}}
function lineCanvas(img,W,H,level,color='#2b2340'){
 const L=lineMaskOf(img,level),c=document.createElement('canvas');c.width=L.w;c.height=L.h;const x=c.getContext('2d'),id=x.createImageData(L.w,L.h);
 const n=parseInt(color.slice(1),16),r=n>>16&255,gg=n>>8&255,b=n&255;
 for(let i=0;i<L.w*L.h;i++)if(L.m[i]){id.data[i*4]=r;id.data[i*4+1]=gg;id.data[i*4+2]=b;id.data[i*4+3]=255}
 x.putImageData(id,0,0);
 const out=document.createElement('canvas');out.width=W;out.height=H;const o=out.getContext('2d'),f=fit(W,H,img.naturalWidth,img.naturalHeight);
 o.imageSmoothingEnabled=true;o.drawImage(c,f.x,f.y,f.w,f.h);return out}

/* ---------- 점 잇기: 큰 윤곽을 찾아 번호 점 만들기 ---------- */
function otsu(g){const hist=new Float64Array(256);for(const v of g)hist[Math.max(0,Math.min(255,v|0))]++;const N=g.length;let sum=0;for(let i=0;i<256;i++)sum+=i*hist[i];
 let sB=0,wB=0,best=0,th=128;for(let t=0;t<256;t++){wB+=hist[t];if(!wB)continue;const wF=N-wB;if(!wF)break;sB+=t*hist[t];const mB=sB/wB,mF=(sum-sB)/wF,v=wB*wF*(mB-mF)**2;if(v>best){best=v;th=t}}return th}
function largest(m,w,h){const {lab,sizes}=components(m,w,h);if(!sizes.length)return null;let bi=0;sizes.forEach((s,i)=>{if(s>sizes[bi])bi=i});
 const o=new Uint8Array(w*h);for(let i=0;i<w*h;i++)if(lab[i]===bi)o[i]=1;return{m:o,area:sizes[bi]}}
function fillHoles(m,w,h){const out=new Uint8Array(w*h).fill(1),st=[];const push=j=>{if(!m[j]&&out[j]){out[j]=0;st.push(j)}};
 for(let x=0;x<w;x++){push(x);push((h-1)*w+x)}for(let y=0;y<h;y++){push(y*w);push(y*w+w-1)}
 while(st.length){const j=st.pop(),x=j%w,y=(j-x)/w;if(x>0)push(j-1);if(x<w-1)push(j+1);if(y>0)push(j-w);if(y<h-1)push(j+w)}return out}
function silhouette(img){
 const L=lineMaskOf(img,2),{w,h}=L;let lines=L.m;for(let i=0;i<2;i++)lines=dilate(lines,w,h);
 // 방법 1: 선으로 닫힌 안쪽 = 테두리에서 닿지 않는 곳
 let fg=fillHoles(lines,w,h),big=largest(fg,w,h);
 const ok=b=>b&&b.area>w*h*.04&&b.area<w*h*.88;
 if(!ok(big)){ // 방법 2: 밝기로 나누기 (테두리에 덜 닿는 쪽을 물체로)
  const sm=blur(L.g,w,h,3),t=otsu(sm),dark=new Uint8Array(w*h);let edgeDark=0,edge=0;
  for(let i=0;i<w*h;i++)dark[i]=sm[i]<t?1:0;
  for(let x=0;x<w;x++){edgeDark+=dark[x]+dark[(h-1)*w+x];edge+=2}for(let y=0;y<h;y++){edgeDark+=dark[y*w]+dark[y*w+w-1];edge+=2}
  const fgm=new Uint8Array(w*h);for(let i=0;i<w*h;i++)fgm[i]=edgeDark/edge<.5?dark[i]:1-dark[i];
  big=largest(fillHoles(fgm,w,h),w,h);
 }
 if(!big)return null;return{m:fillHoles(big.m,w,h),w,h}}
/* 윤곽 따라가기 (Moore) */
function trace(m,w,h){let s=-1;for(let i=0;i<w*h;i++)if(m[i]){s=i;break}if(s<0)return[];
 const D=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]],at=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&m[y*w+x];
 let x=s%w,y=(s-x)/w;const sx=x,sy=y,pts=[[x,y]];let dir=0;
 for(let step=0;step<w*h*2;step++){let moved=false;
  for(let i=0;i<8;i++){const nd=(dir+6+i)%8,nx=x+D[nd][0],ny=y+D[nd][1];if(at(nx,ny)){x=nx;y=ny;dir=nd;moved=true;break}}
  if(!moved||(x===sx&&y===sy))break;pts.push([x,y])}
 return pts}
function resample(pts,n){if(pts.length<3)return[];const L=[0];for(let i=1;i<=pts.length;i++){const a=pts[i-1],b=pts[i%pts.length];L.push(L[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1]))}
 const tot=L[L.length-1],out=[];let j=0;for(let k=0;k<n;k++){const t=k*tot/n;while(L[j+1]<t)j++;const a=pts[j],b=pts[(j+1)%pts.length],u=(t-L[j])/Math.max(1e-6,L[j+1]-L[j]);out.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u])}return out}
/* 모서리는 살리고 남는 점은 고르게 */
function dotsOf(img,n=20){const S=silhouette(img);if(!S)return null;const raw=trace(S.m,S.w,S.h);if(raw.length<20)return null;
 // 시계 방향 시작점을 맨 위로
 let top=0;raw.forEach((p,i)=>{if(p[1]<raw[top][1])top=i});const pts=raw.slice(top).concat(raw.slice(0,top));
 let r=resample(pts,n+6);const md=Math.max(S.w,S.h)*.07,keep=[r[0]];
 for(const p of r.slice(1)){const q=keep[keep.length-1];if(Math.hypot(p[0]-q[0],p[1]-q[1])>=md)keep.push(p)}
 while(keep.length>3&&Math.hypot(keep[keep.length-1][0]-keep[0][0],keep[keep.length-1][1]-keep[0][1])<md)keep.pop();
 if(keep.length<6)return null;return{pts:keep,w:S.w,h:S.h}}


/* ---------- 캐리커처: 사진을 큰 색 덩어리로 나누기 ----------
   level 0 자세히, 1 보통, 2 단순하게. 결과: 화면 크기(W,H)의 칸 번호 지도 */
function rgbOf(img,MAXW){const k=Math.min(1,MAXW/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.max(2,Math.round(img.naturalWidth*k)),h=Math.max(2,Math.round(img.naturalHeight*k));
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,w,h);x.filter='blur(1.5px)';x.drawImage(img,0,0,w,h);
 return{d:x.getImageData(0,0,w,h).data,w,h}}
function kmeans(d,n,k){const C=[];for(let i=0;i<k;i++){const j=Math.floor((i+.5)/k*n);C.push([d[j*4],d[j*4+1],d[j*4+2]])}
 const lab=new Uint8Array(n);for(let it=0;it<10;it++){const S=C.map(()=>[0,0,0,0]);
  for(let i=0;i<n;i++){let b=0,bd=1e9;const r=d[i*4],g=d[i*4+1],bl=d[i*4+2];for(let c=0;c<k;c++){const q=C[c],dd=(r-q[0])**2*.6+(g-q[1])**2+(bl-q[2])**2*.5;if(dd<bd){bd=dd;b=c}}lab[i]=b;const s=S[b];s[0]+=r;s[1]+=g;s[2]+=bl;s[3]++}
  S.forEach((s,c)=>{if(s[3])C[c]=[s[0]/s[3],s[1]/s[3],s[2]/s[3]]})}
 return lab}
function majority(lab,w,h,k){const o=lab.slice(),cnt=new Uint16Array(k);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){cnt.fill(0);let b=lab[y*w+x],bc=0;
 for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const v=lab[(y+dy)*w+x+dx];if(++cnt[v]>bc){bc=cnt[v];b=v}}if(bc>=5)o[y*w+x]=b}return o}
function regions(lab,w,h){const id=new Int32Array(w*h).fill(-1),size=[],st=[];
 for(let i=0;i<w*h;i++){if(id[i]>=0)continue;const r=size.length,v=lab[i];let n=0;id[i]=r;st.push(i);
  while(st.length){const j=st.pop();n++;const x=j%w,y=(j-x)/w;for(const q of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(q>=0&&id[q]<0&&lab[q]===v){id[q]=r;st.push(q)}}
  size.push(n)}return{id,size}}
function segmentLow(img,level){
 const MAXW=[260,200,150][level],K=[9,7,5][level],MINF=[.004,.009,.018][level];
 const {d,w,h}=rgbOf(img,MAXW),n=w*h;let lab=kmeans(d,n,K);lab=majority(majority(lab,w,h,K),w,h,K);
 // 작은 조각은 이웃 큰 칸에 합치기
 let lab2=new Int32Array(lab);const minA=Math.max(8,Math.round(n*MINF));
 for(let pass=0;pass<6;pass++){const {id,size}=regions(lab2,w,h);let changed=false;const nb=new Map();
  for(let i=0;i<n;i++){const r=id[i];if(size[r]>=minA)continue;const x=i%w,y=(i-x)/w;
   for(const q of [x>0?i-1:-1,x<w-1?i+1:-1,y>0?i-w:-1,y<h-1?i+w:-1]){if(q<0)continue;const r2=id[q];if(r2===r)continue;let m=nb.get(r);if(!m){m=new Map();nb.set(r,m)}m.set(r2,(m.get(r2)||0)+(size[r2]))}}
  const to=new Map();nb.forEach((m,r)=>{let best=-1,bv=-1;m.forEach((v,r2)=>{if(v>bv){bv=v;best=r2}});if(best>=0)to.set(r,best)});
  if(!to.size)break;const first=new Int32Array(size.length).fill(-1);for(let j=0;j<n;j++)if(first[id[j]]<0)first[id[j]]=j;const prev=lab2.slice();
  for(let i=0;i<n;i++){const r=id[i];if(to.has(r)){let t=to.get(r),g=0;while(to.has(t)&&g++<20)t=to.get(t);lab2[i]=prev[first[t]];changed=true}}
  if(!changed)break}
 let {id,size}=regions(lab2,w,h);
 // 배경: 테두리에 많이 닿은 칸들
 const touch=new Float64Array(size.length),per=2*(w+h);
 for(let x=0;x<w;x++){touch[id[x]]++;touch[id[(h-1)*w+x]]++}for(let y=0;y<h;y++){touch[id[y*w]]++;touch[id[y*w+w-1]]++}
 const isBg=size.map((s,r)=>touch[r]/per>.06);
 // 번호 다시 매기기: 0=배경
 const map=new Int32Array(size.length);let m=1;size.forEach((s,r)=>{map[r]=isBg[r]?0:m++});
 const out=new Int32Array(n);for(let i=0;i<n;i++)out[i]=map[id[i]];
 return{lab:out,w,h,count:m}}
/* 낮은 해상도 칸 지도 → 화면 크기로 부드럽게 키우기 */
function segment(img,W,H,level){
 if(isLineArt(img))return segmentLA(img,W,H);
 const S=segmentLow(img,level),f=fit(W,H,img.naturalWidth,img.naturalHeight),fw=Math.max(1,Math.round(f.w)),fh=Math.max(1,Math.round(f.h));
 const best=new Float32Array(fw*fh),lab=new Int32Array(fw*fh);
 const sm=document.createElement('canvas');sm.width=S.w;sm.height=S.h;const sx=sm.getContext('2d');const id=sx.createImageData(S.w,S.h);
 const big=document.createElement('canvas');big.width=fw;big.height=fh;const bx=big.getContext('2d',{willReadFrequently:true});bx.imageSmoothingEnabled=true;bx.imageSmoothingQuality='high';
 for(let r=0;r<S.count;r++){id.data.fill(0);let any=false;for(let i=0;i<S.w*S.h;i++)if(S.lab[i]===r){id.data[i*4+3]=255;any=true}if(!any)continue;
  sx.putImageData(id,0,0);bx.clearRect(0,0,fw,fh);bx.drawImage(sm,0,0,fw,fh);const a=bx.getImageData(0,0,fw,fh).data;
  for(let i=0;i<fw*fh;i++){const v=a[i*4+3];if(v>best[i]){best[i]=v;lab[i]=r}}}
 return{lab,w:fw,h:fh,x:Math.round(f.x),y:Math.round(f.y),count:S.count,f}}

/* ---------- 선 그림(흰 바탕 + 진한 선)은 변환 없이 그대로 ---------- */
function isLineArt(img){if(img._la!==undefined)return img._la;const {d,w,h}=rgbOf(img,160);let white=0,color=0,n=w*h;
 for(let i=0;i<n;i++){const r=d[i*4],g=d[i*4+1],b=d[i*4+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mn>200)white++;else if(mx-mn>60)color++}
 return img._la=(white/n>.4&&color/n<.04)}
function segmentLA(img,W,H){const f=fit(W,H,img.naturalWidth,img.naturalHeight),fw=Math.max(1,Math.round(f.w)),fh=Math.max(1,Math.round(f.h)),n=fw*fh;
 const c=document.createElement('canvas');c.width=fw;c.height=fh;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,fw,fh);x.drawImage(img,0,0,fw,fh);
 const d=x.getImageData(0,0,fw,fh).data,line=new Uint8Array(n);for(let i=0;i<n;i++){const g=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];if(g<150)line[i]=1}
 const open=new Uint8Array(n);for(let i=0;i<n;i++)open[i]=line[i]?0:1;
 const {lab:cl,sizes}=components(open,fw,fh),touch=new Uint8Array(sizes.length);
 for(let X=0;X<fw;X++){touch[cl[X]]=1;touch[cl[(fh-1)*fw+X]]=1}for(let Y=0;Y<fh;Y++){touch[cl[Y*fw]]=1;touch[cl[Y*fw+fw-1]]=1}
 const map=new Int32Array(sizes.length);let m=1;const minA=Math.max(20,n*.0004);sizes.forEach((sz,r)=>{map[r]=touch[r]?0:sz<minA?-1:m++});
 const lab=new Int32Array(n);for(let i=0;i<n;i++)lab[i]=line[i]?-1:(cl[i]>=0?map[cl[i]]:-1);
 const lm=new Uint8Array(n);for(let i=0;i<n;i++)lm[i]=lab[i]===-1?1:0;
 return{lab,w:fw,h:fh,x:Math.round(f.x),y:Math.round(f.y),count:m,f,lineArt:true,lineMask:lm}}

/* 선 그림: 화면 캡처의 검은 띠 잘라내기 */
async function prepLA(img){if(!isLineArt(img))return img;
 const k=Math.min(1,500/Math.max(img.naturalWidth,img.naturalHeight)),w=Math.round(img.naturalWidth*k),h=Math.round(img.naturalHeight*k);
 const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,w,h);const d=x.getImageData(0,0,w,h).data;
 const g=i=>.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];
 const rowOK=y=>{let s=0;for(let X=0;X<w;X++)s+=g(y*w+X);return s/w>170},colOK=X=>{let s=0;for(let y=0;y<h;y++)s+=g(y*w+X);return s/h>170};
 let t=0,b=h-1,l=0,r=w-1;while(t<b&&!rowOK(t))t++;while(b>t&&!rowOK(b))b--;while(l<r&&!colOK(l))l++;while(r>l&&!colOK(r))r--;
 if(t<=1&&l<=1&&b>=h-2&&r>=w-2)return img;
 const sx=Math.ceil((l+1)/k),sy=Math.ceil((t+1)/k),sw=Math.floor((r-l-1)/k),sh=Math.floor((b-t-1)/k);
 const o=document.createElement('canvas');o.width=sw;o.height=sh;const ox=o.getContext('2d');ox.fillStyle='#fff';ox.fillRect(0,0,sw,sh);ox.drawImage(img,sx,sy,sw,sh,0,0,sw,sh);
 const im=new Image();im.src=o.toDataURL('image/png');try{await im.decode()}catch(_){}im._la=true;return im}
/* 선 그림을 원본 해상도 그대로, 부드러운 선으로 그리기 + 채우기용 막힌 선 마스크 */
function inkLayer(img,W,H,color,alpha,close){const f=fit(W,H,img.naturalWidth,img.naturalHeight);
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,W,H);
 x.imageSmoothingQuality='high';x.drawImage(img,f.x,f.y,f.w,f.h);const id=x.getImageData(0,0,W,H),d=id.data,n=W*H,m=new Uint8Array(n);
 const N=parseInt(color.slice(1),16),R=N>>16&255,G=N>>8&255,B=N&255;
 for(let i=0;i<n;i++){const k=i*4,gr=.299*d[k]+.587*d[k+1]+.114*d[k+2];if(gr<215)m[i]=1;
  const a=Math.max(0,Math.min(255,(245-gr)*1.45));d[k]=R;d[k+1]=G;d[k+2]=B;d[k+3]=a*alpha}
 x.putImageData(id,0,0);let mask=m;if(close>0)mask=erodeB(dilateB(m,W,H,close),W,H,close);return{c,mask}}
function boxPass(m,W,H,r,want){const a=new Uint8Array(W*H),o=new Uint8Array(W*H);
 for(let y=0;y<H;y++){let s=0;const b=y*W;for(let x=-r;x<W;x++){if(x+r<W)s+=m[b+x+r]===want;if(x-r-1>=0)s-=m[b+x-r-1]===want;if(x>=0)a[b+x]=s>0?want:1-want}}
 for(let x=0;x<W;x++){let s=0;for(let y=-r;y<H;y++){if(y+r<H)s+=a[(y+r)*W+x]===want;if(y-r-1>=0)s-=a[(y-r-1)*W+x]===want;if(y>=0)o[y*W+x]=s>0?want:1-want}}return o}
const dilateB=(m,W,H,r)=>boxPass(m,W,H,r,1),erodeB=(m,W,H,r)=>boxPass(m,W,H,r,0);
/* 칸 경계를 굵은 선으로 */
function edgeMask(G,th){const {lab,w,h}=G,m=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,v=lab[i];if((x<w-1&&lab[i+1]!==v)||(y<h-1&&lab[i+w]!==v))m[i]=1}
 let o=m;for(let t=0;t<th;t++)o=dilate(o,w,h);return o}
function maskCanvas(G,m,W,H,color,alpha=255){const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),id=x.createImageData(G.w,G.h);
 const n=parseInt(color.slice(1),16),r=n>>16&255,g=n>>8&255,b=n&255;for(let i=0;i<G.w*G.h;i++)if(m[i]){id.data[i*4]=r;id.data[i*4+1]=g;id.data[i*4+2]=b;id.data[i*4+3]=alpha}
 x.putImageData(id,G.x,G.y);return c}
/* 점 잇기: 캐릭터 덩어리의 볼록 껍질에서 점 n개 */
function hullDots(G,n){const pts=[];for(let y=0;y<G.h;y+=2)for(let x=0;x<G.w;x+=2)if(G.lab[y*G.w+x]>0)pts.push([x,y]);
 if(pts.length<30)return null;pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
 const lo=[],up=[];for(const p of pts){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
 for(let i=pts.length-1;i>=0;i--){const p=pts[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
 let hull=lo.slice(0,-1).concat(up.slice(0,-1));if(hull.length<3)return null;
 // 화면에서 시계 방향, 맨 위 점부터
 let top=0;hull.forEach((p,i)=>{if(p[1]<hull[top][1])top=i});hull=hull.slice(top).concat(hull.slice(0,top));
 if(cr(hull[0],hull[1],hull[2])<0)hull=[hull[0]].concat(hull.slice(1).reverse());
 return resample(hull,n).map(([x,y])=>({x:x+G.x,y:y+G.y}))}

/* 눈동자처럼 아주 진한 부분은 살려서 얼굴이 보이게 */
function darkMask(img,G){const c=document.createElement('canvas');c.width=G.w;c.height=G.h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,G.w,G.h);x.drawImage(img,0,0,G.w,G.h);
 const d=x.getImageData(0,0,G.w,G.h).data,n=G.w*G.h,m=new Uint8Array(n);for(let i=0;i<n;i++){const g=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];if(g<62&&G.lab[i]>0)m[i]=1}
 const {lab,sizes}=components(m,G.w,G.h),lo=n*.00015,hi=n*.02;for(let i=0;i<n;i++)if(m[i]&&(sizes[lab[i]]<lo||sizes[lab[i]]>hi))m[i]=0;return m}
function orMask(a,b){const o=a.slice();for(let i=0;i<o.length;i++)if(b[i])o[i]=1;return o}

return{prepLA,inkLayer,all,put,del,fileToData,fit,lineCanvas,dotsOf,isLineArt,segment,edgeMask,maskCanvas,hullDots,darkMask,orMask};
})();
