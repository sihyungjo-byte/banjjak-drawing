// the hill that is a hare: terrain, turf, walls, orchard, sky
#pragma once
#include "models.h"
const float ST=1.5f; // terrace step
const float PX=0,PY=-13.2f,PRX=11.f,PRY=6.6f; // pond
inline float cv(float x){return .02f*x*x/(1+x*x/1200);}
inline float prof(float y){static const float K[][2]={{-60,1.0f},{-40,.7f},{-22,.25f},{-6,.2f},{2,1.2f},{9,4.0f},{16,7.7f},{26,12.0f},{36,15.6f},{47,18.3f},{58,18.6f},{70,14},{84,4.5f},{97,.6f},{140,.6f}};int n=15;if(y<=K[0][0])return K[0][1];for(int i=0;i<n-1;i++)if(y<K[i+1][0]){float t=(y-K[i][0])/(K[i+1][0]-K[i][0]);auto P=[&](int k){k=max(0,min(n-1,k));return k;};auto sl=[&](int k){int a=P(k-1),b=P(k+1);return (K[b][1]-K[a][1])/(K[b][0]-K[a][0]);};float h=K[i+1][0]-K[i][0],m0=sl(i)*h,m1=sl(i+1)*h;float t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*K[i][1]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*K[i+1][1]+(t3-t2)*m1;}return K[n-1][1];}
inline float pondD(float x,float y){float a=atan2f((y-PY)/PRY,(x-PX)/PRX);return hypotf((x-PX)/PRX,(y-PY)/PRY)/(1+.05f*sinf(a*3+1)+.04f*sinf(a*5));}
inline float hSm(float x,float y){float a=y-cv(x);float f=powf(max(0.f,1-powf(fabsf(x)/48,2.4f)),.8f);float b=.55f+.35f*fbm(x*.05f,y*.05f,21);float h=prof(a);h=mix(b,h,h>1?f:1);h+=.55f*fbm(x*.085f+3,y*.085f,11,3)*sstep(1.2f,5,h);return h;}
inline float terr(float h){float q=h/ST;float k=floorf(q),f=q-k;float t=ST*(k+.07f*f+.93f*sstep(.84f,.99f,f));return mix(h*.35f,t,sstep(.9f,1.5f,h));}
// ---- head of the hare (rest pose = part of the hill)
const V HC(0,7,2.6f);
inline float ell(V p,V c,V r){V q=p-c;V a(q.x/r.x,q.y/r.y,q.z/r.z),b(a.x/r.x,a.y/r.y,a.z/r.z);float k=len(a);return k*(k-1)/(len(b)+1e-6f);}
inline float smin(float a,float b,float k){float h=clampf(.5f+.5f*(b-a)/k);return mix(b,a,h)-k*h*(1-h);}
inline float sdHead(V p){p.x=fabsf(p.x);float d=ell(p,V(0,9.3f,2.3f),V(8.0f,8.6f,6.0f));d=smin(d,ell(p,V(0,-1.0f,2.0f),V(2.9f,5.3f,3.1f)),2.6f);d=smin(d,ell(p,V(4.2f,2.6f,1.1f),V(4.0f,4.6f,3.3f)),2.2f);d=smin(d,ell(p,V(1.05f,-5.0f,1.35f),V(1.35f,1.35f,1.15f)),.55f);d=smin(d,ell(p,V(4.3f,2.9f,3.9f),V(2.3f,2.6f,2.1f)),1.8f);return d;}
inline float headR(V d){float t=17;for(int i=0;i<60;i++){float s=sdHead(HC+d*t);if(s<.008f)break;t-=s*.8f;if(t<.5f)break;}return t;}
struct HGrid{static const int N=220;float x0=-11,y0=-8.5f,s=.125f;vector<float>h;float at(float x,float y)const{float u=(x-x0)/s,v=(y-y0)/s;if(u<0||v<0||u>=N-1||v>=N-1)return -9;int i=u,j=v;u-=i;v-=j;float a=h[j*N+i],b=h[j*N+i+1],c=h[(j+1)*N+i],d=h[(j+1)*N+i+1];if(min(min(a,b),min(c,d))<-5)return -9;return mix(mix(a,b,u),mix(c,d,u),v);}
 void init(){h.assign(N*N,-9);
 #pragma omp parallel for
 for(int j=0;j<N;j++)for(int i=0;i<N;i++){float z=11;V p(x0+i*s,y0+j*s,z);bool hit=false;for(int k=0;k<80&&p.z>-3;k++){float d=sdHead(p);if(d<.01f){hit=true;break;}p.z-=max(.01f,d*.8f);}if(hit)h[j*N+i]=p.z;}}};
inline HGrid HG;
inline float faceMask(float y){return sstep(-2.2f,1.2f,y);}
inline float headTop(float x,float y){float h=HG.at(x,y);if(h<-5)return -9;float m=faceMask(y)*(1-.75f*sstep(3.2f,4.2f,fabsf(x))*(1-sstep(4.5f,6.5f,y)));return mix(h,terr(h),m);}
// ---- ears
inline V EA(int k){return V(k?4.0f:-4.0f,15.2f,0);} inline V EB(int k){return V(k?12.5f:-12.5f,38.5f,0);}
inline float earW(float u){return u<0||u>1?0:3.05f*powf(max(0.f,sinf(PI*powf(u*.97f+.03f,.72f))),.62f);}
inline bool earUV(int k,float x,float y,float&u,float&v){V a=EA(k),b=EB(k);V d=b-a;float L2=dot(d,d);V q(x-a.x,y-a.y,0);u=dot(q,d)/L2;float L=sqrtf(L2);v=(q.x*d.y-q.y*d.x)/L;float w=earW(u);if(w<=0)return false;v/=w;return fabsf(v)<1;}
inline float gBase(float x,float y){float h=hSm(x,y);float d=pondD(x,y);float z=terr(h);if(d<1.12f)z=mix(-1.35f,z,sstep(.72f,1.10f,d));{float a=y-cv(x);if(a>26.15f&&a<27.1f&&z>11.6f&&z<12.6f)z-=.32f*sstep(26.15f,26.28f,a)*(1-sstep(26.95f,27.08f,a));}return z+.05f*vnoise(x*1.3f,y*1.3f,3)*sstep(.9f,1.2f,d);}
inline float earTop(float x,float y,float v){return gBase(x,y)+.16f*(1-v*v);}
inline float gLow(float x,float y){float z=gBase(x,y);float u,v;for(int k=0;k<2;k++)if(earUV(k,x,y,u,v))z-=.9f*(1-sstep(.86f,1.f,fabsf(v)))*sstep(0,.05f,u)*(1-sstep(.95f,1,u));float hh=HG.at(x,y);if(hh>-5&&hh>z-.4f)z=min(z,hh)-1.6f*sstep(-.4f,.8f,hh-z);return z;}
inline float topAt(float x,float y,Skin*sk=0){float z=gLow(x,y);if(sk)*sk=GROUND;float u,v;for(int k=0;k<2;k++)if(earUV(k,x,y,u,v)){float e=earTop(x,y,v);if(e>z){z=e;if(sk)*sk=k?EARR:EARL;}}float h=headTop(x,y);if(h>z){z=h;if(sk)*sk=HEADS;}return z;}
inline V topN(float x,float y){float e=.25f;return norm(V(topAt(x-e,y)-topAt(x+e,y),topAt(x,y-e)-topAt(x,y+e),2*e));}
inline float pathY(float x,float a=28.0f){return a+cv(x);}
const float CHY0=26.25f,CHY1=27.0f; // the irrigation channel on the gardener's terrace (in curved coordinates)
const float CHZ=11.93f+.10f;
// ---------------------------------------------------------------- turf on any mesh triangles
struct TurfP{std::function<int(V)>mt=nullptr;float dens=60,len=.34f,wid=.05f;float up=1;float sk=0;std::function<float(V)>dn=nullptr;bool fur=false;};
inline void turf(Bd&b,TurfP tp){int n=b.p.t.size();float carry=0;for(int i=b.m0;i<n;i++){Vert A=b.p.v[b.p.t[i].a],B=b.p.v[b.p.t[i].b],C=b.p.v[b.p.t[i].c];V c=(A.p+B.p+C.p)/3;float k=tp.dn?tp.dn(c):1;if(k<=0)continue;float sz=1/sqrtf(tp.sk>0?tp.sk:k);float ar=len(cross(B.p-A.p,C.p-A.p))*.5f*tp.dens*k+carry;int m=(int)ar;carry=ar-m;
  for(int q=0;q<m;q++){float u=b.r.f(),v=b.r.f();if(u+v>1){u=1-u;v=1-v;}V P=A.p+(B.p-A.p)*u+(C.p-A.p)*v,N=norm(A.n+(B.n-A.n)*u+(C.n-A.n)*v);
   float pa=fbm(P.x*.22f+P.z*.13f,P.y*.22f,31,3),pb=fbm(P.x*.6f+7,P.y*.6f+P.z*.4f,37,3);int mat=pa>.16f?GRASS2:pa<-.20f?MOSS:GRASS;if(b.r.f()<.10f)mat=GRASS2;if(tp.mt){int q=tp.mt(P);if(q>=0&&b.r.f()<.8f)mat=q;}V down=norm(V(N.x,N.y,0)+V(.001f,0,0));
   float r=b.r.f();float jv=pb*.9f+b.r.g()*.45f,jh=b.r.g()*.8f+pa;
   if(r<(tp.fur?.10f:.26f)){V t=cross(N,V(b.r.g(),b.r.g(),.4f));b.stroke(P+N*.01f,N,t,tp.len*(tp.fur?.8f:1.5f)*sz*b.r.r(.7f,1.3f),tp.wid*(tp.fur?1.3f:3.4f)*sz,mat,(int)(b.r.f()*6),SURF,jv-.25f,jh);}
   else{V d;if(tp.fur){V fl=tp.len<.7f?mix(V(0,.55f,.25f),V(P.x*.10f,.12f,-.62f),1-sstep(.2f,3.0f,P.z+.6f*vnoise(P.x,P.z,8)))+V((P.x>0?.5f:-.5f)*expf(-powf((P.z-1.7f)/1.2f,2)),0,0):V(0,.55f,.25f);fl=fl-N*dot(fl,N);d=norm(norm(fl)+N*(tp.len<.7f?.22f:.6f)+b.r.sph()*.25f);}else d=norm(V(0,0,tp.up)+N*.4f+down*.25f+b.r.sph()*.38f);float s=b.r.r(.55f,1.35f);b.stroke(P,norm(N+V(0,0,.6f)),d,tp.len*s*sz,tp.wid*b.r.r(.8f,1.4f)*sz,mat,b.r.f()<.6f?BLADE0:BLADE1,HAIR,jv+.15f,jh);}}}}
// dry-stone wall pieces along the level sets of a height function
inline bool b_f(V p){return vnoise(p.x*.7f,p.y*.7f,66)>-.2f;}
inline void addStone(Bd&b,V c,V out,V sz,float det){V t=norm(cross(V(0,0,1),out));V up=cross(out,t);M34 M(t,out,V(0,0,1),c);u32 v0=b.p.v.size();int m=b.r.f()<.72f?STONE:STONE2;float jv=b.r.g()*.7f;b.sphere(V(),V(sz.x*.52f,sz.y*.5f,sz.z*.52f),m,8,5,M);for(size_t i=v0;i<b.p.v.size();i++)b.p.v[i].jv=(int8_t)(jv*60);
 float hu=b.r.g();V N0=norm(out+V(0,0,.25f));b.stroke(c+out*(sz.y*.48f),N0,t+up*b.r.g()*.10f,sz.x*1.02f,sz.z*.98f,m,STONEB,SURF,jv*.7f,hu);
 int n=(int)(6*det+.5f);for(int i=0;i<n;i++){float a=b.r.r(-.27f,.27f),h=b.r.r(-.22f,.22f);V p=c+t*(a*sz.x)+out*(sz.y*.5f+.012f)+up*(h*sz.z);V N=norm(out+t*(a*2.2f)+up*(h*2.4f+.2f));b.stroke(p,N,t+up*b.r.g()*.5f,sz.x*b.r.r(.22f,.45f),sz.z*b.r.r(.14f,.28f),m,(int)(b.r.f()*6),SURF,jv*.6f+h*1.1f+b.r.g()*.5f,hu+b.r.g()*.4f);}
 if(det>.5f){b.stroke(c+out*(sz.y*.46f)+up*(sz.z*.40f),norm(out*.4f+V(0,0,1)),t,sz.x*b.r.r(.35f,.8f),sz.z*.13f,m,DRY0,SURF,.25f,hu);b.stroke(c+out*(sz.y*.40f)-up*(sz.z*.50f),out,t,sz.x*1.05f,sz.z*.15f,DARKV,BR0,SURF,-.8f);b.stroke(c+out*(sz.y*.36f)+t*(sz.x*.50f),out,up,sz.z*.9f,sz.z*.13f,DARKV,BR0,SURF,-.8f);}
 if(b.r.f()<.55f)for(int i=0;i<4*det;i++)b.stroke(c+up*(sz.z*.5f)+t*(b.r.r(-.45f,.45f)*sz.x)+out*(sz.y*.38f),norm(up+out*.5f),t,b.r.r(.09f,.2f),b.r.r(.05f,.11f),MOSS,DAB,SURF,b.r.g()*.6f,b.r.g());}
// ---------------------------------------------------------------- the static set
struct Placed{int proto;M34 m;Skin sk;V base;float wind;};
struct Hang{V p;float r,phase;V pd;Skin sk;int tree;M34 rot;};
struct Flower{V p;float s;Skin sk;float open;int hue;float ph;};
struct Set{
 vector<Proto>chunks;vector<V>chunkC;Proto headP,earP[2],lid,eye,fur,paw,sky,stars,clouds;vector<Proto>far;
 vector<TreeP>trees;vector<Placed>treeI;vector<Hang>hang;vector<Flower>flowers;
 Proto bush[4],fern[2],mush[3],moon,moonLo,stem,cres,ladder,ladderS,crate,barrow,wheel,lantern,lanternS,scare,snail,hedge,rabB,rabE,rabH,rabF,mothW,web,rootP_,cottage,petal,stalk,heart,sapling;GardenerP G;
 vector<Placed>props; // proto index into propP
 vector<const Proto*>propP;
 std::function<float(float,float)>pxAt; // finest pixels-per-unit the camera ever sees here
 std::function<bool(V,float)>blocks;    // would this sphere hide the traveller?
 V tapP,tapN;std::function<float(float,float)>pathD;// distance to the rolling moon's path
 Placed place(int idx,float x,float y,float rot,float sc,float wind=0,float dz=0){Placed q;Skin sk;float z=topAt(x,y,&sk);q.proto=idx;q.sk=sk;q.base=V(x,y,z+dz);q.m=T(q.base)*RZ(rot)*S(sc);q.wind=wind;return q;}
 void contourStones(vector<Bd>&bd,std::function<int(V)>which,std::function<float(float,float)>h,std::function<bool(float,float)>dom,float x0,float x1,float y0,float y1,float lift,float maxz){
  // walk the rows: marching squares cells, one short segment each; stones are stepped by accumulated length per level
  const float c=.42f;Rng r(5);for(int k=1;k<14;k++){float lv=ST*(k+.915f);if(lv>maxz)break;for(float y=y0;y<y1;y+=c)for(float x=x0;x<x1;x+=c){float a=h(x,y)-lv,b=h(x+c,y)-lv,d=h(x,y+c)-lv,e=h(x+c,y+c)-lv;if(a<-90||b<-90||d<-90||e<-90)continue;V p[4];int n=0;auto E=[&](float u,float v,V P,V Q){if((u<0)!=(v<0)&&n<4)p[n++]=mix(P,Q,u/(u-v));};E(a,b,V(x,y),V(x+c,y));E(b,e,V(x+c,y),V(x+c,y+c));E(d,e,V(x,y+c),V(x+c,y+c));E(a,d,V(x,y),V(x,y+c));if(n<2)continue;V m=(p[0]+p[1])*.5f;float L=len(p[1]-p[0]);if(L<c*.35f&&r.f()<.6f)continue;if(!dom(m.x,m.y))continue;
    float gx=h(m.x+.3f,m.y)-h(m.x-.3f,m.y),gy=h(m.x,m.y+.3f)-h(m.x,m.y-.3f);if(gx<-50||gy<-50)continue;V out=norm(V(-gx,-gy,0));float px=pxAt(m.x,m.y);float g=len(V(gx,gy,0))/.6f;float run=ST*.15f/max(.12f,g);if(run>.9f)continue;
    int rows=px>38?3:px>16?2:1;float hz=ST*.95f/rows;if(px<9)continue;V t=norm(cross(V(0,0,1),out));for(int i=0;i<rows;i++){if(rows==3&&r.f()<.04f)continue;float ln=min(1.2f,max(L,.3f)*r.r(1.05f,1.45f));V q=m+t*((i&1?.2f:-.05f)*c+r.g()*.05f)+out*(run*(.55f-.5f*i/(float)rows)+.02f+r.g()*.05f);q.z=ST*k+lift+hz*(i+.5f)+r.g()*.03f;int w=which(q);if(w<0)continue;addStone(bd[w],q,out,V(ln,.34f,hz*r.r(.95f,1.2f)),px>60?1.f:px>25?.6f:.3f);}}}}
 void build(){
  Rng r(2024);HG.init();
  // protos in parallel
  vector<std::function<void()>>J;trees.resize(8);for(int i=0;i<8;i++)J.push_back([=,this]{static const float H[8]={4.4f,4.9f,4.0f,5.2f,4.5f,3.6f,2.7f,3.0f};trees[i]=mkTree(i+1,H[i],H[i]*(i>=6?.40f:.36f),i>=6?3000:5200,i%3);});
  for(int i=0;i<4;i++)J.push_back([=,this]{bush[i]=mkBush(50+i,i==0?LEAFA:i==1?LEAFC:i==2?LEAFB:GRASS2);});for(int i=0;i<2;i++)J.push_back([=,this]{fern[i]=mkFern(60+i);});for(int i=0;i<3;i++)J.push_back([=,this]{mush[i]=mkMush(70+i);});
  J.push_back([this]{moon=mkMoon();moonLo=mkMoonLo();moon.lo=&moonLo;moon.loPx=60;stem=mkStem();cres=mkCrescent();ladder=mkLadder(3.2f);ladderS=mkLadder(1.9f);crate=mkCrate();});J.push_back([this]{barrow=mkBarrow();wheel=mkWheel();lantern=mkLantern(1);lanternS=mkLantern(.42f);scare=mkScare();});J.push_back([this]{snail=mkSnail();hedge=mkHedge();rabB=mkRabBody();rabE=mkRabEar();rabH=mkRabLeg(true);rabF=mkRabLeg(false);mothW=mkMothWing();web=mkWeb();});J.push_back([this]{cottage=mkCottage();petal=mkPetal();stalk=mkStalk();heart=mkHeart();sapling=mkSapling();});J.push_back([this]{G=mkGardener();});J.push_back([this]{mkHare();});J.push_back([this]{mkSky();});
  #pragma omp parallel for schedule(dynamic,1)
  for(int i=0;i<(int)J.size();i++)J[i]();
  // ---- ground chunks
  const float CS=5;int nx=32,ny=36;float X0=-80,Y0=-60;vector<Bd>bd;for(int i=0;i<nx*ny+3;i++)bd.emplace_back(1000+i);
  auto which=[&](V p){int i=(int)floorf((p.x-X0)/CS),j=(int)floorf((p.y-Y0)/CS);return i<0||j<0||i>=nx||j>=ny?-1:j*nx+i;};
  #pragma omp parallel for schedule(dynamic,4)
  for(int c=0;c<nx*ny;c++){Bd&b=bd[c];float ax=X0+(c%nx)*CS,ay=Y0+(c/nx)*CS;float px=max(pxAt(ax+CS/2,ay+CS/2),max(max(pxAt(ax,ay),pxAt(ax+CS,ay)),max(pxAt(ax,ay+CS),pxAt(ax+CS,ay+CS))));if(px<=.5f)continue;int g=px>60?22:px>25?14:px>12?9:5;b.mark();
   b.grid(g,g,[=](float u,float v){float x=ax-.04f+u*(CS+.08f),y=ay-.04f+v*(CS+.08f);return V(x,y,gLow(x,y));},GRASS,false,[=](float u,float v){return .35f*fbm((ax+u*CS)*.5f,(ay+v*CS)*.5f,33)-.25f;});
   for(auto&v:b.p.v){float a=v.p.y-cv(v.p.x);if(a>27.3f&&a<28.7f&&v.p.x>-26&&v.p.x<24)v.mat=SOIL;if(hypotf(v.p.x-11.4f,v.p.y+9.6f)<.75f)v.mat=SOIL;if(pondD(v.p.x,v.p.y)<1.02f)v.mat=DARKV;}
   float k=powf(clampf(px/120.f,.015f,1),1.55f);TurfP tp;tp.dens=105;tp.sk=k;tp.dn=[=](V p){float a=p.y-cv(p.x);if(pondD(p.x,p.y)<.97f)return 0.f;if(p.y<-8&&p.z<2){float q=hypotf(p.x-11.4f,(p.y+9.6f)*(p.y<-9.6f?.42f:1.f));if(q<1.0f)return k*(q<.5f?.05f:.05f+.5f*(q-.5f));}if(a>CHY0&&a<CHY1&&p.z>11&&p.x>-28&&p.x<22)return 0.f;if(a>27.45f&&a<28.55f&&p.z>11&&p.x>-26&&p.x<24)return k*.10f;return k;};turf(b,tp);
   // worn soil path with wheel ruts and pebbles
   if(px>30)for(int i=0;i<2600;i++){float x=ax+b.r.f()*CS,a=b.r.r(27.35f,28.65f),y=a+cv(x);if(y<ay||y>ay+CS||x<-26||x>24)continue;float z=gLow(x,y);if(z<11.6f)continue;float rut=expf(-powf((a-27.75f)/.07f,2))+expf(-powf((a-28.25f)/.07f,2));b.stroke(V(x,y,z+.008f),topN(x,y),V(1,cv(x+.5f)-cv(x-.5f),0)+b.r.sph()*.25f,b.r.r(.16f,.42f),b.r.r(.04f,.10f),b.r.f()<.75f?SOIL:WOOD2,(int)(b.r.f()*6),SURF,b.r.g()*.6f-.4f*rut,b.r.g());if(i%23==0){V c(x,y,z+.02f);b.stroke(c,V(0,-.3f,1),V(1,b.r.g(),0),b.r.r(.06f,.13f),b.r.r(.05f,.09f),STONE,STONEB,SURF,b.r.g()*.6f+.2f);}}
   // tiny meadow flowers
   int nf=(int)(26*clampf(px/90));for(int i=0;i<nf;i++){float x=ax+b.r.f()*CS,y=ay+b.r.f()*CS;if(vnoise(x*.35f,y*.35f,90)<.05f||pondD(x,y)<1.05f)continue;float a=y-cv(x);if(a>26.2f&&a<28.7f)continue;float z=gLow(x,y);b.line(V(x,y,z),V(x+.02f,y,z+.24f),.018f,LEAFC);int m=b.r.f()<.5f?FLOWER:FLOWER2;for(int q=0;q<5;q++){float an=q*TAU/5;b.stroke(V(x+.02f,y,z+.25f),V(-cosf(an)*.4f,-sinf(an)*.4f-.3f,.8f),V(cosf(an),sinf(an),.35f),.09f,.055f,m,PETAL,LEAFK,.2f,b.r.g());}}}
  Bd&hb=bd[nx*ny];{hb.r=Rng(71);hb.mark();hb.grid(150,90,[](float u,float v){float a=u*TAU,q=(v-.5f)*PI;V d(cosf(q)*cosf(a),cosf(q)*sinf(a),sinf(q));V p=HC+d*headR(d);if(d.z>-.12f){float h=HG.at(p.x,p.y);if(h>-5&&fabsf(h-p.z)<.25f)p.z=headTop(p.x,p.y);}return p;},FUR,false,[](float u,float v){return .3f*fbm(u*20,v*14,3)-.2f;});
   auto onFace=[](V p){float h=HG.at(p.x,p.y);bool top=h>-5&&p.z>h-1.0f;return !top||p.y<faceMask(p.y)*0+(-.8f);};int n0=hb.p.t.size();Bd tmp(72);tmp.p.v=hb.p.v;vector<Tri>fa,to;for(int i=0;i<n0;i++){V c=(hb.p.v[hb.p.t[i].a].p+hb.p.v[hb.p.t[i].b].p+hb.p.v[hb.p.t[i].c].p)/3;(onFace(c)?fa:to).push_back(hb.p.t[i]);}
   auto run=[&](vector<Tri>&tr,TurfP tp){tmp.p.t=tr;tmp.p.s.clear();tmp.m0=0;turf(tmp,tp);for(auto&s:tmp.p.s)hb.p.s.push_back(s);};TurfP a;a.dens=85;a.dn=[](V p){return p.y<4?1.f:.8f;};run(to,a);TurfP f;f.mt=[](V p){float x=fabsf(p.x);if(p.y<-1.f+.35f*x&&p.z<4.2f-.22f*x&&x<5.5f)return x<2.6f||p.z<1.6f?(int)PINK:(int)GRASS2;return -1;};f.dens=105;f.fur=true;f.len=.50f;f.wid=.052f;f.dn=[](V p){return p.y<5&&p.z>-1.5f?1.f:.4f;};run(fa,f);
   // the face, hidden in plain sight: nose, mouth crease, reed-whiskers
   V nd=norm(V(0,-1,.02f));V np=HC+nd*headR(nd);hb.mark();hb.grid(22,14,[=](float u,float v){float a=u*TAU,b=v*PI;float z=-cosf(b);float w=(.52f+.34f*z)*1.05f;return np+V(0,.32f,.62f)+V(w*sinf(b)*cosf(a),.50f*sinf(b)*sinf(a),.44f*z);},PINK);hb.paint(26,.36f,.13f,PINK,{BR0,BR1,BR2},[](V p,V n){return V(p.x,0,.6f);},.5f,.01f,SURF,.7f,nullptr,FLOWER,.12f);for(int e=-1;e<=1;e+=2)hb.stroke(np+V(e*.36f,-.17f,.62f),V(e*.25f,-1,-.1f),V(e*.7f,0,.6f),.38f,.17f,DARKV,LEAF0,SURF,-.3f);
   for(int i=0;i<9;i++)hb.stroke(np+V(0,-.10f+.015f*i,.18f-.105f*i),V(0,-1,-.2f),V(0,0,1),.20f,.07f,DARKV,BR0,SURF,-.2f);
   if(0)for(int e=-1;e<=1;e+=2){V d0=norm(V(e*.028f,-1,-.215f));V tp=HC+d0*(headR(d0)-.02f);hb.mark();hb.box(V(.46f,.20f,.82f),T(tp+V(0,.02f,-.10f)),SNOW);hb.paint(26,.40f,.12f,SNOW,{BR0,BR1},UP,.4f,.01f);}
   for(int e=-1;e<=1;e+=2){for(int i=0;i<16;i++){float q=i/15.f;V d=norm(V(e*mix(.01f,.21f,q),-1,-.150f-.045f*sinf(q*PI)+.03f*q));V p=HC+d*(headR(d)+.03f);hb.stroke(p,d,V(e,.3f,-.5f+1.1f*q),.26f,.10f,DARKV,BR1,SURF,-.2f);}
    for(int i=0;i<9;i++){V d=norm(V(e*(.32f+.03f*(i%3)),-1,-.03f-.05f*(i/3)));V p=HC+d*headR(d);V v=norm(V(e*1.f,-.28f+.13f*(i%3),.32f-.16f*(i/3)));V q=p;for(int s=0;s<5;s++){V n=q+v*1.05f;hb.stroke(q,V(0,-.6f,.8f),v,1.12f,.085f-.012f*s,PINK,s==4?HAIR0:SOLID,HAIR,.1f);q=n;v=norm(v+V(0,0,-.09f));}}
    for(int i=0;i<60;i++){V d=norm(V(e*hb.r.r(.2f,.42f),-1,hb.r.r(-.24f,.02f)));V p=HC+d*(headR(d)+.02f);hb.stroke(p,d,V(1,0,0),.10f,.10f,DARKV,DAB,SURF);}}}
  for(int k=0;k<2;k++){Bd&b=bd[nx*ny+1+k];b.r=Rng(80+k);auto f=[=](float u,float v,bool top){V a=EA(k),c=EB(k),d=c-a;float w=earW(clampf(u,.0005f,.9995f));V s=norm(V(d.y,-d.x,0));float q=(v*2-1);V p=a+d*u+s*(q*w*.995f);p.z=top?earTop(p.x,p.y,q):gBase(p.x,p.y)-(.75f*(1-q*q)*sstep(0,.08f,u)*(1-u*.6f))+.12f*(1-q*q);return p;};b.mark();b.grid(20,120,[=](float v,float u){return f(u,v,true);},GRASS,false);TurfP tp;tp.dens=95;tp.mt=[=](V p){float u,v;if(earUV(k,p.x,p.y,u,v)&&fabsf(v)<.50f&&u>.08f&&u<.93f)return b_f(p)?(int)PINK:(int)GRASS2;return -1;};turf(b,tp);
   b.mark();b.grid(14,60,[=](float v,float u){return f(u,v,false);},FUR,true);TurfP g;g.fur=true;g.dens=22;g.len=.8f;g.wid=.11f;turf(b,g);}
  // ---- dry stone walls
  auto dom=[](float x,float y){if(pondD(x,y)<1.15f)return false;float h=HG.at(x,y);return !(h>-5&&h>gBase(x,y)-.3f);};
  contourStones(bd,[&](V p){float u,v;for(int k=0;k<2;k++)if(earUV(k,p.x,p.y,u,v)&&fabsf(v)<.97f)return nx*ny+1+k;return which(p);},hSm,dom,-46,46,-4,60,0,19);
  contourStones(bd,[&](V){return nx*ny;},[](float x,float y){float h=HG.at(x,y);return h<-5?-99.f:h;},[](float x,float y){float h=HG.at(x,y);return h>gBase(x,y)-.2f&&y>.8f&&!(fabsf(x)>3.1f&&y<6);},-9,9,0,16,0,9);
  // one great root of the tapped tree spills over the wall down to the path: this is what he knocks on
  {Bd b(77);auto rt=[&](V a,V c,float r0,float r1,int n,bool main){vector<V>P;vector<float>R;for(int i=0;i<n;i++){float u=i/(n-1.f);float x=mix(a.x,c.x,u)+.05f*sinf(u*9+a.x*5),q=mix(a.y,c.y,u);float y=pathY(x,q);float z=0;for(int k=-2;k<=2;k++)z+=topAt(x,pathY(x,q+k*.09f))*.2f;z=max(z,topAt(x,y));float r=mix(r0,r1,powf(u,.8f));P.push_back(V(x,y,z+r*(u>.93f?-.4f:.55f)));R.push_back(r);}b.tube(P,R,BARK,12,5);if(main)for(int i=0;i+1<n;i++)if(P[i].z>=12.78f&&P[i+1].z<12.78f){float f=(P[i].z-12.78f)/(P[i].z-P[i+1].z);tapP=mix(P[i],P[i+1],f);}};
   b.mark();rt(V(.10f,29.45f,0),V(.98f,28.42f,0),.23f,.11f,13,true);rt(V(.74f,28.78f,0),V(1.42f,28.55f,0),.10f,.04f,7,false);rt(V(-.02f,29.35f,0),V(-.38f,28.62f,0),.14f,.05f,10,false);rt(V(.80f,28.62f,0),V(.62f,28.28f,0),.08f,.03f,6,false);
   b.paint(170,.24f,.05f,BARK,{BR0,BR1,BR3,DRY0},[](V p,V n){return V(.5f,-.5f,-.8f)+cross(n,V(0,0,1))*.2f;},.8f,.004f,SURF,.9f,nullptr,STONE2,.14f);for(int i=0;i<60;i++){V p=tapP+V(b.r.g()*.22f,b.r.g()*.1f,b.r.r(.15f,.75f));p=V(p.x-(p.z-tapP.z)*.5f,p.y+(p.z-tapP.z)*.5f-.17f,p.z);b.stroke(p,V(0,-.8f,.5f),V(1,0,b.r.g()),.10f,.06f,MOSS,DAB,SURF,b.r.g()*.6f,b.r.g());}for(auto&t:b.p.t){b.p.cast.push_back(b.p.v[t.a].p);b.p.cast.push_back(b.p.v[t.b].p);b.p.cast.push_back(b.p.v[t.c].p);}b.p.finish(77);rootP_=b.p;}
  // pond rim
  {Rng q(9);for(int i=0;i<74;i++){float a=i*TAU/74+q.g()*.03f;if(q.f()<.22f)continue;float R=1.045f*(1+.05f*sinf(a*3+1)+.04f*sinf(a*5));V p(PX+cosf(a)*PRX*R,PY+sinf(a)*PRY*R,.06f);if(HG.at(p.x,p.y)>-5&&p.y>-9)continue;if(hypotf(p.x-11.9f,p.y+11.4f)<1.25f)continue;int w=which(p);if(w>=0)addStone(bd[w],p,V(-cosf(a),-sinf(a),.6f),V(q.r(.5f,1.0f),q.r(.45f,.7f),q.r(.3f,.5f)),1.f);}
   // channel kerbs
   for(float x=-27;x<21;x+=.42f)for(int e=0;e<2;e++){float a=e?CHY1+.03f:CHY0-.03f;V p(x+q.g()*.04f,a+cv(x),12.06f);if(topAt(p.x,p.y)<11.5f)continue;int w=which(p);if(w>=0)addStone(bd[w],p,V(0,e?-1:-1,.8f),V(.46f*q.r(.9f,1.15f),.20f,.17f),.55f);}}
  #pragma omp parallel for schedule(dynamic,4)
  for(int c=0;c<(int)bd.size();c++){for(auto&t:bd[c].p.t)if(bd[c].p.v[t.a].mat!=STONE&&bd[c].p.v[t.a].mat!=STONE2){Proto&p=bd[c].p;p.cast.push_back(p.v[t.a].p);p.cast.push_back(p.v[t.b].p);p.cast.push_back(p.v[t.c].p);}bd[c].p.finish(c+1);}
  headP=std::move(bd[nx*ny].p);earP[0]=std::move(bd[nx*ny+1].p);earP[1]=std::move(bd[nx*ny+2].p);for(int c=0;c<nx*ny;c++)if(bd[c].p.t.size())chunks.push_back(std::move(bd[c].p));
  // ---- orchard
  auto addTree=[&](float x,float y,int k,float sc,int want){Placed p=place(k,x,y,r.f()*TAU,sc,1.f);treeI.push_back(p);const TreeP&t=trees[k];int id=treeI.size()-1;int n=0;for(V h:t.hang){if(n>=want)break;V w=p.m.pt(h);if(w.z<p.base.z+.9f)w.z=p.base.z+.9f+r.f()*.4f;n++;Hang q;q.p=w;q.r=r.r(.17f,.34f);q.phase=r.f()<.34f?1.f:r.r(.15f,.8f);if(q.phase<.4f)q.r*=.8f;float a=mix(PI*.86f,0.f,q.phase),sg=r.f()<.5f?-1:1;q.pd=norm(V(sinf(a)*sg,-cosf(a)*.86f,cosf(a)*.5f+.12f));q.sk=p.sk;q.tree=id;q.rot=RZ(r.r(-.6f,.6f))*RX(r.r(-.2f,.2f));hang.push_back(q);}};
  auto ok=[&](float x,float y,float R,float H,float sep){Skin sk;float z=topAt(x,y,&sk);float a=y-cv(x);if(pondD(x,y)<1.25f)return false;if(a>25.9f&&a<29.1f&&fabsf(x)<30)return false;if(fabsf(x)>6.5f&&x<15.f&&y<-3&&y>-15)return false;if(sk==HEADS&&(y<8.5f))return false;if(sk==HEADS&&fabsf(x)<3)return false;if(pathD(x,y)<1.9f+R*.35f)return false;if(blocks(V(x,y,z+H*.62f),R*.95f))return false;for(auto&t:treeI)if(hypotf(t.base.x-x,t.base.y-y)<sep*(R+trees[t.proto].H*.36f*len(t.m.x)))return false;return true;};
  addTree(.05f,pathY(0,29.45f),0,1.0f,5); // the tapped tree
  for(float x:{-9.6f,-6.2f,-3.1f,3.9f,7.4f,11.0f})addTree(x,pathY(x,29.6f+r.r(-.1f,.25f)),r.i(6),r.r(.92f,1.1f),5);
  for(float x=-13;x<10;x+=1.45f){float a=24.95f+.25f*sinf(x*1.7f)+r.r(-.15f,.15f);float y=pathY(x,a);if(pathD(x,y)<1.35f||fabsf(x+3.f)<.9f)continue;addTree(x,y,6+r.i(2),r.r(.30f,.42f),3);for(int q=hang.size()-1;q>=0&&hang[q].tree==(int)treeI.size()-1;q--){hang[q].r*=.62f;hang[q].p.z=max(treeI.back().base.z+.42f,hang[q].p.z-.45f);if(q%2)hang[q].phase=1;}}
  for(int i=0;i<16000;i++){float x=r.r(-46,46),y=r.r(-3,66);if(topAt(x,y)<1.2f)continue;bool sm=r.f()<.35f;int k=sm?6+r.i(2):r.i(6);float sc=r.r(.85f,1.15f)*(pxAt(x,y)<22?1.25f:1);float H=trees[k].H*sc;if(ok(x,y,H*.38f,H,.80f))addTree(x,y,k,sc,pxAt(x,y)>22?5:3);if(treeI.size()>190)break;}
  for(int i=0;i<3000;i++){float x=r.r(-75,75),y=r.r(-52,30);if(topAt(x,y)>1.3f||pondD(x,y)<1.6f)continue;int k=r.i(6);float sc=r.r(.9f,1.3f);float H=trees[k].H*sc;if(ok(x,y,H*.38f,H,1.05f))addTree(x,y,k,sc,3);if(treeI.size()>250)break;}
  // ---- props
  auto P=[&](const Proto*p){for(size_t i=0;i<propP.size();i++)if(propP[i]==p)return (int)i;propP.push_back(p);return (int)propP.size()-1;};
  auto put=[&](const Proto&p,float x,float y,float rot,float sc,float wind=0,float dz=0){props.push_back(place(P(&p),x,y,rot,sc,wind,dz));};
  auto clear=[&](float x,float y,float R){float a=y-cv(x);if(pondD(x,y)<1.12f)return false;if(a>26.1f&&a<28.9f&&fabsf(x)<30)return false;if(pathD(x,y)<1.0f+R)return false;if(hypotf(x-12.0f,y+9.6f)<2.4f)return false;return true;};
  for(int i=0;i<5200;i++){float x=r.r(-44,44),y=r.r(-30,58);if(!clear(x,y,.5f))continue;float px=pxAt(x,y);if(r.f()>clampf(px/45.f,.12f,1))continue;Skin sk;float z=topAt(x,y,&sk);V n=topN(x,y);if(n.z<.75f)continue;if(sk==HEADS&&y<1)continue;(void)z;float q=r.f();if(q<.36f)put(bush[r.i(4)],x,y,r.f()*TAU,r.r(.55f,1.15f),.6f,-.05f);else if(q<.62f)put(fern[r.i(2)],x,y,r.f()*TAU,r.r(.5f,.95f),.6f);else if(q<.86f)put(mush[r.i(3)],x,y,r.f()*TAU,r.r(.5f,1.15f));else if(px>25)put(crate,x,y,r.r(-.5f,.5f),r.r(.75f,.95f));if(props.size()>1500)break;}
  // flowers beside the moon's road, and everywhere for the finale
  for(int i=0;i<9000&&flowers.size()<620;i++){float x,y;if(i<5000){x=r.r(-6,8);y=r.r(-6,27);}else{x=r.r(-26,30);y=r.r(-24,36);}float d=pathD(x,y);if(i<5000&&(d>2.6f||d<.55f))continue;float a=y-cv(x);if(a>26.1f&&a<28.9f)continue;if(pondD(x,y)<1.1f||topN(x,y).z<.8f)continue;Flower f;Skin sk;f.p=V(x,y,topAt(x,y,&sk));if(sk==HEADS&&y<6.5f&&r.f()<.86f)continue;f.sk=sk;f.s=r.r(.75f,1.5f);f.open=-1;f.hue=r.i(2);f.ph=r.f();flowers.push_back(f);}
 }
 void mkHare(){
  {Bd b(90);b.mark();b.sphere(V(),V(1,1,1),FUR,40,26);b.paint(120,.28f,.045f,FUR,{HAIR1,DRY0,BR1},[](V p,V n){return V(p.x*.4f,p.y*.4f,-1);},.8f,.004f,SURF,1.f,nullptr,GRASS2,.25f);for(int i=0;i<1500;i++){V d=b.r.sph();b.stroke(d,d,d*.35f+V(d.x*.3f,d.y*.3f,-.8f)+b.r.sph()*.3f,b.r.r(.14f,.30f),b.r.r(.018f,.034f),b.r.f()<.7f?FUR:GRASS2,HAIR0+b.r.i(2),HAIR,b.r.g()*.7f,b.r.g());}b.p.finish();fur=b.p;}
  {Bd b(91);b.mark();b.sphere(V(),V(1,1,.72f),FUR,30,20);for(int i=0;i<3;i++)b.sphere(V((i-1)*.48f,-.72f,-.06f),V(.36f,.46f,.44f),FUR,18,12);b.paint(170,.22f,.045f,FUR,{HAIR1,BR0,BR1},[](V p,V n){return V(0,-1,-.2f);},.8f,.004f,SURF,1.f,nullptr,GRASS2,.3f);for(int i=0;i<2;i++)for(int j=0;j<7;j++)b.stroke(V((i-.5f)*.48f,-1.02f+.02f*j,.22f-.08f*j),V(0,-1,.1f),V(0,0,1),.12f,.05f,DARKV,BR0,SURF,-.3f);b.p.finish();paw=b.p;}
  {Bd b(92);b.mark();b.sphere(V(),V(1,1,1),DARKV,40,28);for(auto&v:b.p.v){float d=-v.n.y;v.mat=EYEW;v.jv=(int8_t)(127*clampf(d>.93f?-1:-.4f,-1,1));}for(int i=0;i<900;i++){float a=b.r.f()*TAU,q=sqrtf(b.r.f())*.95f;V n(cosf(a)*q,-sqrtf(max(0.f,1-q*q)),sinf(a)*q);bool pu=q<.52f;b.stroke(n*1.004f,n,pu?V(-n.z,0,n.x):V(n.x,0,n.z),pu?.16f:.26f,pu?.07f:.045f,pu?DARKV:(q<.84f?BRASS:DARKV),(int)(b.r.f()*4),SURF,pu?-.9f:(q>.76f&&q<.84f?-.5f:.25f)+b.r.g()*.4f,b.r.g());}b.stroke(V(-.30f,-.93f,.32f),V(-.3f,-.93f,.3f),V(1,0,.4f),.30f,.26f,DEW,DAB,SURF,.5f);b.stroke(V(.24f,-.95f,-.26f),V(.24f,-.95f,-.26f),V(1,0,.4f),.14f,.12f,DEW,DAB,SURF,0);b.p.finish();eye=b.p;}
  {Bd b(93);b.mark();b.grid(34,18,[](float u,float v){float a=mix(-1.25f,1.25f,u),q=mix(-.52f,1.75f,v);return V(sinf(a)*cosf(q*.9f),-cosf(a)*cosf(q*.9f),sinf(q*.9f))*1.07f;},FUR);for(auto&v:b.p.v)v.n=norm(v.p);b.paint(90,.30f,.05f,FUR,{HAIR1,BR0,BR1},[](V p,V n){return V(p.x*.3f,.6f,1);},.7f,.006f,SURF,1.f,nullptr,GRASS2,.25f);for(int i=0;i<700;i++){float a=b.r.r(-1.2f,1.2f),q=b.r.r(-.4f,1.5f);V n(sinf(a)*cosf(q),-cosf(a)*cosf(q),sinf(q));b.stroke(n*1.07f,n,n*.5f+V(0,.3f,.9f)+b.r.sph()*.3f,b.r.r(.10f,.22f),.028f,b.r.f()<.7f?GRASS:GRASS2,BLADE0,HAIR,b.r.g()*.6f,b.r.g());}
   for(int i=0;i<44;i++){float a=mix(-1.15f,1.15f,i/43.f);float q=-.47f;V n(sinf(a)*cosf(q),-cosf(a)*cosf(q),sinf(q));b.stroke(n*1.08f,n,n+V(sinf(a)*.8f,0,-.55f+b.r.g()*.2f),b.r.r(.22f,.40f),.036f,DARKV,BLADE0,HAIR,-.3f);}b.p.finish();lid=b.p;}}
 void mkSky(){
  {Bd b(95);for(int i=0;i<15000;i++){float a=b.r.f()*TAU,e=asinf(b.r.r(-.12f,1));float R=640;V d(cosf(e)*cosf(a),cosf(e)*sinf(a),sinf(e));V n=-d;float sw=fbm(a*2.2f+20,e*3.2f,51,3)*3.2f;V t=cross(d,V(0,0,1));V u=cross(t,d);float k=.92f-1.05f*powf(max(0.f,e/1.2f),.55f)+.35f*fbm(a*3+sw,e*5,53,3);b.stroke(d*(R+b.r.r(0,30)),n,t*cosf(sw)+u*sinf(sw)*.8f,b.r.r(34,78),b.r.r(8,17),SKY,(int)(b.r.f()*6),SURF,(k*2-1)+b.r.g()*.10f,b.r.g());}b.p.noCast=true;b.p.finish();sky=b.p;}
  {Bd b(96);for(int i=0;i<1300;i++){float a=b.r.f()*TAU,e=asinf(b.r.r(.02f,1));V d(cosf(e)*cosf(a),cosf(e)*sinf(a),sinf(e));float s=powf(b.r.f(),5)*7.5f+1.7f;b.stroke(d*600,-d,V(0,0,1),s,s,STARM,s>4?STARX:DAB,FACE,b.r.g()*.7f,b.r.g());}b.p.noCast=true;b.p.finish();stars=b.p;}
  {Bd b(97);for(int c=0;c<34;c++){float a=b.r.f()*TAU,e=b.r.r(.03f,.42f);float W=b.r.r(.10f,.26f);for(int i=0;i<150;i++){float q=b.r.g(),h=b.r.g();float A=a+q*W,E=e+h*.028f*(1-q*q*.6f)+.02f*sinf(q*5);V d(cosf(E)*cosf(A),cosf(E)*sinf(A),sinf(E));b.stroke(d*b.r.r(540,575),-d,cross(d,V(0,0,1))+V(0,0,b.r.g()*.25f),b.r.r(24,62),b.r.r(6,13),CLOUD,(int)(b.r.f()*6),SURF,-.15f-h*.7f+b.r.g()*.4f,b.r.g());}}b.p.noCast=true;b.p.finish();clouds=b.p;}
  // far orchard ridges
  for(int k=0;k<5;k++){Bd b(98+k);float y0=118+k*46,H=9+k*7.5f;auto h=[=](float x,float v){float r=.55f+.45f*vnoise(x*.012f+k*3.7f,k,61)+.22f*vnoise(x*.035f,k+9,62);return H*r*sinf(clampf(v)*PI*.5f)-1.5f;};b.mark();float X=230+k*55;b.grid(120,8,[=](float u,float v){float x=mix(-X,X,u);return V(x,y0+(v-1)*44,h(x,v));},FARH);b.paint(.34f,4.6f,1.4f,k&1?FARH2:FARH,{BR0,BR1,BR2,DRY0},[](V p,V n){return V(1,0,.1f);},.9f,.05f,SURF,1.f,nullptr,FARH2,.3f);
   for(int i=0;i<520;i++){float x=b.r.r(-X,X),v=powf(b.r.f(),.6f);V p(x,y0+(v-1)*44,h(x,v));float s=b.r.r(1.6f,3.2f)*(1+k*.18f);b.line(p,p+V(0,0,s),.5f,BARK);for(int q=0;q<8;q++){V d=b.r.sph();b.stroke(p+V(d.x*s*.7f,d.y*s*.7f,s*1.25f+d.z*s*.5f),norm(d+V(0,-.4f,.5f)),V(1,0,b.r.g()),s*1.1f,s*.65f,b.r.f()<.6f?LEAFA:LEAFC,DAB2,LEAFK,d.z*.6f+b.r.g()*.4f,b.r.g());}if(i%3==0)b.stroke(p+V(b.r.g()*s,-s*.8f,s*.9f),V(0,-1,0),V(1,0,0),s*.42f,s*.42f,GLOWW,DAB,FACE,b.r.g()*.6f);}
   for(int i=0;i<7;i++){float x=b.r.r(-X*.7f,X*.7f);V p(x,y0-6,h(x,.8f));for(int q=0;q<9;q++)b.stroke(p+V((q%3-1)*1.4f,-1,1+(q/3)*1.0f),V(0,-1,.2f),V(1,0,0),2.2f,1.3f,SNOW,BR0,SURF,b.r.g()*.4f);b.stroke(p+V(0,-1.2f,4.6f),V(0,-1,.6f),V(1,0,0),6.2f,2.9f,CAPR,LEAF0,SURF,.2f);b.stroke(p+V(.3f,-1.6f,2),V(0,-1,0),V(1,0,0),1.1f,1.1f,GLOWW,DAB,FACE,.6f);}
   b.p.noCast=true;b.p.finish(k+1);far.push_back(b.p);}
 }
};
