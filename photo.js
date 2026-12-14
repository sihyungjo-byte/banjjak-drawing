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
 im.onload=()=>{const k=Math.min(1,1400/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
  c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.85))};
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

return{all,put,del,fileToData,fit,lineCanvas,dotsOf};
})();
