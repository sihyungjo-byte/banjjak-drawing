// moonpaint: a small CPU painter. Everything on screen is a brush stroke or a painted triangle.
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstdint>
#include <cstring>
#include <vector>
#include <string>
#include <map>
#include <algorithm>
#include <functional>
#include <atomic>
#include <immintrin.h>
#include <omp.h>
using std::vector; using std::min; using std::max;
typedef uint8_t u8; typedef uint32_t u32;
const float PI=3.14159265f, TAU=6.2831853f;
// ---------------------------------------------------------------- math
struct V{float x,y,z; V(float a=0,float b=0,float c=0):x(a),y(b),z(c){}
 V operator+(V o)const{return V(x+o.x,y+o.y,z+o.z);} V operator-(V o)const{return V(x-o.x,y-o.y,z-o.z);}
 V operator*(float s)const{return V(x*s,y*s,z*s);} V operator*(V o)const{return V(x*o.x,y*o.y,z*o.z);}
 V operator/(float s)const{return *this*(1.f/s);} V operator-()const{return V(-x,-y,-z);} V&operator+=(V o){x+=o.x;y+=o.y;z+=o.z;return*this;}};
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V cross(V a,V b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
inline float len(V a){return sqrtf(dot(a,a));}
inline V norm(V a){float l=len(a);return l>1e-9f?a*(1/l):V(0,0,1);}
inline float clampf(float x,float a=0,float b=1){return x<a?a:x>b?b:x;}
inline float sstep(float a,float b,float x){float t=clampf((x-a)/(b-a));return t*t*(3-2*t);}
inline float s5(float a,float b,float x){float t=clampf((x-a)/(b-a));return t*t*t*(t*(t*6-15)+10);}
inline float mix(float a,float b,float t){return a+(b-a)*t;}
inline V mix(V a,V b,float t){return a+(b-a)*t;}
inline float bump(float a,float b,float c,float d,float x){return sstep(a,b,x)*(1-sstep(c,d,x));}
struct M34{V x,y,z,p; M34():x(1,0,0),y(0,1,0),z(0,0,1){} M34(V a,V b,V c,V d):x(a),y(b),z(c),p(d){}
 V dir(V v)const{return x*v.x+y*v.y+z*v.z;} V pt(V v)const{return dir(v)+p;}
 M34 operator*(const M34&o)const{return M34(dir(o.x),dir(o.y),dir(o.z),pt(o.p));}};
inline M34 T(V p){M34 m;m.p=p;return m;} inline M34 T(float x,float y,float z){return T(V(x,y,z));}
inline M34 S(float s){M34 m;m.x=V(s,0,0);m.y=V(0,s,0);m.z=V(0,0,s);return m;}
inline M34 S(float a,float b,float c){M34 m;m.x=V(a,0,0);m.y=V(0,b,0);m.z=V(0,0,c);return m;}
inline M34 RX(float a){float c=cosf(a),s=sinf(a);return M34(V(1,0,0),V(0,c,s),V(0,-s,c),V());}
inline M34 RY(float a){float c=cosf(a),s=sinf(a);return M34(V(c,0,-s),V(0,1,0),V(s,0,c),V());}
inline M34 RZ(float a){float c=cosf(a),s=sinf(a);return M34(V(c,s,0),V(-s,c,0),V(0,0,1),V());}
inline M34 RA(V k,float a){k=norm(k);float c=cosf(a),s=sinf(a);auto r=[&](V v){return v*c+cross(k,v)*s+k*(dot(k,v)*(1-c));};return M34(r(V(1,0,0)),r(V(0,1,0)),r(V(0,0,1)),V());}
// frame whose z axis goes a->b
inline M34 along(V a,V b,V up=V(0,1,0)){V z=norm(b-a);V x=cross(up,z);if(len(x)<1e-3f)x=cross(V(1,0,0),z);x=norm(x);return M34(x,cross(z,x),z,a);}
inline M34 inv(const M34&m){ // rigid+uniform scale
 float s2=1/dot(m.x,m.x);V r0(m.x.x,m.y.x,m.z.x),r1(m.x.y,m.y.y,m.z.y),r2(m.x.z,m.y.z,m.z.z);M34 o(r0*s2,r1*s2,r2*s2,V());o.p=-(o.dir(m.p));return o;}
// ---------------------------------------------------------------- random / noise
inline u32 hashu(u32 x){x^=x>>16;x*=0x7feb352dU;x^=x>>15;x*=0x846ca68bU;x^=x>>16;return x;}
inline float h1(u32 x){return (hashu(x)&0xffffff)/16777216.f;}
inline float h2(int x,int y,u32 s=0){return h1((u32)x*73856093u^(u32)y*19349663u^s*83492791u);}
struct Rng{u32 s;Rng(u32 a=1):s(hashu(a*7919+13)){} float f(){s=s*1664525u+1013904223u;return (hashu(s)&0xffffff)/16777216.f;} float r(float a,float b){return a+(b-a)*f();} int i(int n){return (int)(f()*n)%n;} float g(){return (f()+f()+f()+f()-2)*1.0f;}
 V sph(){float z=r(-1,1),a=r(0,TAU),q=sqrtf(1-z*z);return V(q*cosf(a),q*sinf(a),z);}};
inline float vnoise(float x,float y,u32 s=0){int ix=(int)floorf(x),iy=(int)floorf(y);float fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
 return mix(mix(h2(ix,iy,s),h2(ix+1,iy,s),fx),mix(h2(ix,iy+1,s),h2(ix+1,iy+1,s),fx),fy)*2-1;}
inline float fbm(float x,float y,u32 s=0,int o=4){float a=.5f,r=0;for(int i=0;i<o;i++){r+=a*vnoise(x,y,s+i);x=x*2.03f+1.7f;y=y*2.03f+9.2f;a*=.5f;}return r;}
inline float n1(float x,u32 s=0){return vnoise(x,s*17.3f+.5f,s);}
// ---------------------------------------------------------------- colour ramps: shade is a colour
inline V hex(u32 h){auto f=[](float c){c/=255;return c<=.04045f?c/12.92f:powf((c+.055f)/1.055f,2.4f);};return V(f(h>>16&255),f(h>>8&255),f(h&255));}
enum Mat{GRASS,GRASS2,LEAFA,LEAFB,LEAFC,BARK,STONE,STONE2,WOOD,WOOD2,STRAW,HAT,COAT,COAT2,BEARD,SKIN,BOOT,BRASS,SNOW,CAPR,RABBIT,HEDGE,FUR,PINK,FLOWER,FLOWER2,SOIL,WATERP,MOTH,MOSS,DARKV,FARH,FARH2,EYEW,
 // unlit
 SKY,CLOUD,MOONM,MINT,STARM,GLOWW,FOAM,DEW,NMAT};
struct Ramp{V c[65];};
inline Ramp RAMP[NMAT]; inline bool UNLIT[NMAT];
inline void setRamp(int m,u32 a,u32 b,u32 c,u32 d,u32 e,float hot=1.f,bool unlit=false){V k[5]={hex(a),hex(b),hex(c),hex(d),hex(e)*hot};UNLIT[m]=unlit;
 for(int i=0;i<=64;i++){float x=i/16.f;int j=min(3,(int)x);float f=x-j;f=mix(f,f*f*(3-2*f),.4f);RAMP[m].c[i]=mix(k[j],k[j+1],f);}}
inline void initRamps(){
 setRamp(GRASS ,0x34148A,0x8E1A86,0xD61C4C,0xFF5440,0xFFC070,1.25f);
 setRamp(GRASS2,0x40189A,0xA82392,0xEC2F78,0xFF7A78,0xFFD690,1.25f);
 setRamp(LEAFA ,0x32148C,0x8E1880,0xDE1C40,0xFF5236,0xFFBE66,1.35f);
 setRamp(LEAFB ,0x3A1896,0xA02080,0xF24848,0xFF8A58,0xFFD98A,1.35f);
 setRamp(LEAFC ,0x3E1CA6,0xAA28A6,0xFF3C92,0xFF86A2,0xFFDCB0,1.35f);
 setRamp(BARK  ,0x26127A,0x4C2296,0x8A3A8C,0xDC8468,0xFFDC9C,1.1f);
 setRamp(STONE ,0x2A2294,0x4838B6,0x7A60CC,0xCCA2C4,0xFFE6B4,1.1f);
 setRamp(STONE2,0x321E90,0x5C36AE,0x9A62B8,0xE2A8A8,0xFFEAB8,1.1f);
 setRamp(WOOD  ,0x4E1E8A,0x8E3A82,0xC8644C,0xEEA050,0xFFE09C,1.1f);
 setRamp(WOOD2 ,0x32208E,0x5E3C9C,0x9C6A8C,0xE0AE80,0xFFE8B4,1.1f);
 setRamp(STRAW ,0x4A2490,0x9A4478,0xDC8E40,0xFFCA54,0xFFEEA8,1.15f);
 setRamp(HAT   ,0x4A109A,0x8A1AB0,0xC42CB4,0xF05CC0,0xFFC4CC,1.1f);
 setRamp(COAT  ,0x1430BC,0x1660DC,0x22A4EC,0x74E0EC,0xFFF4CC,1.1f);
 setRamp(COAT2 ,0x1A26A4,0x1A48C4,0x1C84DC,0x50C4E8,0xF4F0CC,1.1f);
 setRamp(BEARD ,0x6A56D8,0xA692EC,0xDCCAF0,0xFFF0DC,0xFFFAE4,1.2f);
 setRamp(SKIN  ,0x7A2C96,0xC0547E,0xF68A68,0xFFC290,0xFFEABC,1.1f);
 setRamp(BOOT  ,0x2C1478,0x5A2080,0x983A5A,0xDC7A54,0xFFD094,1.f);
 setRamp(BRASS ,0x5A2C98,0xA85084,0xF09C38,0xFFD45C,0xFFF6B8,1.5f);
 setRamp(SNOW  ,0x6A5CDC,0xAC9AF0,0xE4D2F2,0xFFF0DC,0xFFFBE8,1.2f);
 setRamp(CAPR  ,0x5418A0,0xB02090,0xFF3E6A,0xFF8066,0xFFDC9C,1.25f);
 setRamp(RABBIT,0x6244CC,0xA67ADC,0xEEBCCE,0xFFE6CE,0xFFF8E0,1.15f);
 setRamp(HEDGE ,0x34187E,0x6C3088,0xA85A6C,0xE2A070,0xFFE2AC,1.f);
 setRamp(FUR   ,0x30148C,0x86188A,0xD41E4A,0xFF5A3E,0xFFC474,1.25f);
 setRamp(PINK  ,0x5A22A8,0xB83AA8,0xFF6494,0xFFA2A0,0xFFE2BC,1.2f);
 setRamp(FLOWER,0x5A3CC8,0xB05AD8,0xFF8AB8,0xFFC8B0,0xFFF2C0,1.4f);
 setRamp(FLOWER2,0x4A34D0,0x7A62F0,0xB49CFF,0xF0CCF0,0xFFF2D0,1.4f);
 setRamp(SOIL  ,0x2C1478,0x561C80,0x8E2A66,0xCC5C50,0xFFB878,1.f);
 setRamp(WATERP,0x2018A6,0x2C3AD8,0x3560EE,0x5F98FF,0xA8D2FF,1.0f);
 setRamp(MOTH  ,0x6A48D0,0xAA7CE0,0xF0B4C8,0xFFE2B4,0xFFF8D8,1.2f);
 setRamp(MOSS  ,0x4420A0,0x8A2EA6,0xD8408A,0xFF8A80,0xFFD69C,1.1f);
 setRamp(DARKV ,0x20107A,0x3A1A92,0x64289A,0xB04C80,0xFFB080,1.f);
 setRamp(FARH  ,0x2E1C98,0x5A22A4,0xA82C88,0xF0605C,0xFFC87C,1.2f);
 setRamp(FARH2 ,0x34249E,0x4C34B8,0x8048B4,0xE07C8C,0xFFD690,1.2f);
 setRamp(EYEW  ,0x2A0E70,0x4A1688,0x7A2090,0xE08050,0xFFE8A0,1.2f);
 setRamp(SKY   ,0x1C1488,0x2A1EA6,0x4428B4,0x7E34B4,0xD0509C,1.f,true);
 setRamp(CLOUD ,0x3024A8,0x5030B8,0x8A3CB8,0xD85CA0,0xFFA08C,1.f,true);
 setRamp(MOONM ,0x8A4CB4,0xDC8A8C,0xF6BE78,0xFFE2A2,0xFFF3CF,1.f,true);
 setRamp(MINT  ,0x20B890,0x50E8B8,0x80FFD0,0xB0FFE0,0xE0FFF0,2.2f,true);
 setRamp(STARM ,0x8A7AE8,0xC0A8F0,0xFFE0C0,0xFFF0C8,0xFFFAE0,2.5f,true);
 setRamp(GLOWW ,0xFF9A3C,0xFFB44C,0xFFCC66,0xFFE08A,0xFFF0B0,1.8f,true);
 setRamp(FOAM  ,0x4A6CF0,0x7898F8,0xB0C6FF,0xE4E8FF,0xFFF8EC,1.1f,true);
 setRamp(DEW   ,0xA0B8FF,0xD0D8FF,0xFFF6E0,0xFFFAE8,0xFFFFFF,2.f,true);
}
inline V rampAt(int m,float x){x=clampf(x)*64;int i=min(63,(int)x);return mix(RAMP[m].c[i],RAMP[m].c[i+1],x-i);}
// ---------------------------------------------------------------- brush atlas: 24 brushes, 128 long x 32 wide. low byte alpha, next byte streak
enum Tex{BR0,BR1,BR2,BR3,DRY0,DRY1,LEAF0,LEAF1,BLADE0,BLADE1,DAB,ROPE,PETAL,STARX,MAPLE,SOLID,HAIR0,HAIR1,WING,STONEB,DAB2,NTEX,WATERTEX=63};
inline u32 ATLAS[64*4096];
inline void initAtlas(){
 for(int t=0;t<NTEX;t++){Rng R(100+t);float ends[32],ende[32],br[32];for(int v=0;v<32;v++){float a=vnoise(v*.45f,t*3.1f,5),b=vnoise(v*.45f,t*3.1f+50,6);ends[v]=.05f+.09f*(a+.6f)+.05f*R.f();ende[v]=.95f-.14f*(b+.6f)-.07f*R.f();br[v]=vnoise(v*.7f,t*7.f,9)*.65f+R.r(-.35f,.35f);}
  for(int v=0;v<32;v++)for(int u=0;u<128;u++){float x=(u+.5f)/128,y=(v+.5f)/32*2-1,ay=fabsf(y);float a=0,s=.5f+.38f*br[v]+.22f*vnoise(x*7,v*.6f,t+40);
   float bow=1-powf(fabsf(2*x-1),4)*.35f;
   if(t<=BR3){a=(x>ends[v]&&x<ende[v]&&ay<(.93f+.07f*vnoise(x*9,t+(y>0)*9,3))*bow);}
   else if(t<=DRY1){a=(x>ends[v]&&x<ende[v]&&ay<.95f*bow);float g=vnoise(x*3.5f,v*.95f,t+70)*.5f+br[v]*.6f; if(g<-.12f-.5f*(1-x))a=0;}
   else if(t==LEAF0||t==LEAF1){float w=t==LEAF0?powf(sinf(PI*powf(x,.8f)),.8f):powf(sinf(PI*powf(x,.62f)),.9f)*(.86f+.14f*sinf(x*38));a=ay<w*.96f; s=.42f+.3f*br[v]*.6f+(y>0?.2f:-.08f); if(ay<.09f)s=.95f; else if(fabsf(fmodf(x*6+ay*1.6f,1.f)-.5f)<.1f)s+=.2f;}
   else if(t<=BLADE1){float w=(1-x)*.8f+.2f*sinf(PI*x);w=powf(max(0.f,w),.7f);a=ay<w*.95f&&x<.99f;s=.25f+.55f*x+.25f*br[v];}
   else if(t==DAB||t==DAB2){float r=sqrtf((2*x-1)*(2*x-1)+y*y);float an=atan2f(y,2*x-1);a=r<.86f+.12f*vnoise(an*1.6f+9,t,4);s=.5f+.35f*br[v]*.8f+.15f*vnoise(x*6,v*.5f,8);}
   else if(t==ROPE){a=ay<.9f;float q=fmodf(x*4+y*.22f+4,1.f);s=.25f+.75f*sinf(PI*q);}
   else if(t==PETAL){float w=powf(sinf(PI*powf(x,1.5f)),.7f);a=ay<w*.98f;s=.2f+.7f*x+.15f*br[v];}
   else if(t==STARX){float X=2*x-1,Y=y;float r=sqrtf(X*X+Y*Y),an=atan2f(Y,X);float k=cosf(an*5)*.5f+.5f;a=r<mix(.36f,.98f,powf(k,1.3f));s=.9f-.4f*r;}
   else if(t==MAPLE){float X=2*x-1,Y=y;float r=sqrtf(X*X+Y*Y),an=atan2f(Y,X);float k=fabsf(cosf(an*2.5f));a=r<mix(.42f,.97f,powf(k,1.5f))*(1-.12f*fabsf(sinf(an*12)))||(X<0&&fabsf(Y)<.06f);s=.45f+.3f*br[v]+(fabsf(sinf(an*2.5f))<.1f&&r>.1f?.4f:0);}
   else if(t==SOLID){a=1;}
   else if(t<=HAIR1){float g=vnoise(v*.8f,t*5,12);a=ay<(1-x*x*.75f)*.95f&&x<.8f+.2f*fabsf(br[v])&&x>.02f; if(t==HAIR1&&g<-.35f&&x>.25f)a=0; s=.35f+.45f*br[v]+.25f*x+.25f*vnoise(x*4,v*.9f,t+7);}
   else if(t==WING){float w=powf(sinf(PI*powf(x,1.8f)),.6f);a=ay<w;s=.4f+.25f*br[v];float rr=hypotf((x-.62f)*2.2f,y*.8f);if(rr<.34f)s=rr<.18f?0:1;if(x>.88f)s=.1f;}
   else if(t==STONEB){float X=powf(fabsf(2*x-1),3.5f)+powf(ay,3.5f);a=X<.8f+.15f*vnoise(x*7,y*3+5,4);s=.45f+.25f*vnoise(x*9,v*.3f,31)+.2f*br[v]-.35f*sstep(.4f,.8f,X)*(y<0?1:-.3f);}
   ATLAS[t*4096+v*128+u]=(a>.5f?255u:0u)|((u32)(clampf(s)*255)<<8);
  }}
}
// ---------------------------------------------------------------- prototypes
enum Kind:u8{SURF,HAIR,LEAFK,FACE}; // surface dab / view-facing hair ribbon / two-sided leaf / camera billboard
struct Stroke{V p,n,t;float l,w;u8 mat,tex,kind;int8_t jv,jh;u8 seg;float ph;};
struct Vert{V p,n;u8 mat;int8_t jv;};
struct Tri{u32 a,b,c;};
struct Proto{vector<Stroke>s;vector<Vert>v;vector<Tri>t;vector<V>cast;float R=1;V c;float w0=.1f;float h=1;bool noCast=false;const Proto*lo=0;float loPx=0;
 void finish(u32 seed=1){Rng r(seed);for(size_t i=s.size();i>1;i--)std::swap(s[i-1],s[r.i(i)]);V lo(1e9f,1e9f,1e9f),hi(-1e9f,-1e9f,-1e9f);auto e=[&](V p){lo=V(min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z));hi=V(max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z));};
  for(auto&q:s)e(q.p);for(auto&q:v)e(q.p);c=(lo+hi)*.5f;R=len(hi-lo)*.5f+.3f;h=max(.01f,hi.z);double a=0;for(auto&q:s)a+=min(q.w,q.l);w0=s.size()?a/s.size():.1f;if(cast.empty()&&!noCast)for(auto&q:t){cast.push_back(v[q.a].p);cast.push_back(v[q.b].p);cast.push_back(v[q.c].p);}}};
enum Skin:u8{RIGID,GROUND,EARL,EARR,HEADS};
struct Inst{const Proto*pr;M34 m;float bx=0,by=0;   // bend: tip displacement (local, x/y) at z=pr->h, quadratic
 float wind=0;Skin skin=RIGID;float glow=1;float phase=-1;V phaseDir;bool cast=true;bool refl=true;float lodk=1;float x0=0;float grow=1;int hue=-1;float shBias=.12f;};
struct Light{V p;float I,R,r0;int sh;V col;};
// ---------------------------------------------------------------- shadows
struct Cube{static const int N=448;V p;float R;vector<float>d;bool on=false;Cube():d(6*N*N){}
 static void face(V q,int&f,float&u,float&v,float&w){float ax=fabsf(q.x),ay=fabsf(q.y),az=fabsf(q.z);if(ax>=ay&&ax>=az){f=q.x>0?0:1;w=ax;u=q.y/w;v=q.z/w;}else if(ay>=az){f=q.y>0?2:3;w=ay;u=q.x/w;v=q.z/w;}else{f=q.z>0?4:5;w=az;u=q.x/w;v=q.y/w;}}
 void clear(V P,float r){p=P;R=r;on=true;std::fill(d.begin(),d.end(),1e9f);}
 void tri(V a,V b,V c){a=a-p;b=b-p;c=c-p;V q[3]={a,b,c};
  for(int f=0;f<6;f++){float X[3],Y[3],W[3];bool ok=true;for(int i=0;i<3;i++){V v=q[i];float w=f==0?v.x:f==1?-v.x:f==2?v.y:f==3?-v.y:f==4?v.z:-v.z;if(w<.12f){ok=false;break;}float u=f<2?v.y:v.x,vv=f<4?v.z:v.y;X[i]=(u/w*.5f+.5f)*N;Y[i]=(vv/w*.5f+.5f)*N;W[i]=1/w;}
   if(!ok)continue;float mx=min(X[0],min(X[1],X[2])),Mx=max(X[0],max(X[1],X[2])),my=min(Y[0],min(Y[1],Y[2])),My=max(Y[0],max(Y[1],Y[2]));if(Mx<0||My<0||mx>N||my>N)continue;
   float D=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]);if(fabsf(D)<1e-6f)continue;D=1/D;int x0=max(0,(int)mx),x1=min(N-1,(int)Mx),y0=max(0,(int)my),y1=min(N-1,(int)My);float*Z=&d[f*N*N];
   float ux=(Y[2]-Y[0])*D,uy=-(X[2]-X[0])*D,vx=-(Y[1]-Y[0])*D,vy=(X[1]-X[0])*D;
   for(int y=y0;y<=y1;y++){float py=y+.5f-Y[0];for(int x=x0;x<=x1;x++){float px=x+.5f-X[0];float u=px*ux+py*uy,v=px*vx+py*vy;if(u<0||v<0||u+v>1)continue;float w=1/(W[0]+u*(W[1]-W[0])+v*(W[2]-W[0]));float&z=Z[y*N+x];if(w<z)z=w;}}}}
 float look(V P,float bias,u32 h)const{V q=P-p;int f;float u,v,w;face(q,f,u,v,w);w-=bias+w*.012f;float s=0;const float*Z=&d[f*N*N];float rad=1.5f+3.5f*h1(h);float a0=h1(h+7)*TAU;for(int i=0;i<4;i++){float a=a0+i*1.5708f,r=rad*(i&1?.55f:1);int x=(int)((u*.5f+.5f)*N+cosf(a)*r),y=(int)((v*.5f+.5f)*N+sinf(a)*r);x=x<0?0:x>N-1?N-1:x;y=y<0?0:y>N-1?N-1:y;s+=Z[y*N+x]>w;}return s*.25f;}
};
struct SunMap{static const int N=2048;V d,x,y,c;float ext=1;vector<float>z;bool on=false;SunMap():z(N*N){}
 void setup(V dir,V cen,float e){d=norm(dir);x=norm(cross(V(0,0,1),d));y=cross(d,x);c=cen;ext=e;on=true;std::fill(z.begin(),z.end(),-1e9f);} // d points toward the light
 void tri(V a,V b,V c3){V q[3]={a-c,b-c,c3-c};float X[3],Y[3],W[3];for(int i=0;i<3;i++){X[i]=(dot(q[i],x)/ext*.5f+.5f)*N;Y[i]=(dot(q[i],y)/ext*.5f+.5f)*N;W[i]=dot(q[i],d);}
  float mx=min(X[0],min(X[1],X[2])),Mx=max(X[0],max(X[1],X[2])),my=min(Y[0],min(Y[1],Y[2])),My=max(Y[0],max(Y[1],Y[2]));if(Mx<0||My<0||mx>N||my>N)return;float D=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]);if(fabsf(D)<1e-6f)return;D=1/D;
  for(int j=max(0,(int)my);j<=min(N-1,(int)My);j++)for(int i=max(0,(int)mx);i<=min(N-1,(int)Mx);i++){float px=i+.5f-X[0],py=j+.5f-Y[0];float u=(px*(Y[2]-Y[0])-py*(X[2]-X[0]))*D,v=(py*(X[1]-X[0])-px*(Y[1]-Y[0]))*D;if(u<0||v<0||u+v>1)continue;float w=W[0]+u*(W[1]-W[0])+v*(W[2]-W[0]);if(w>z[j*N+i])z[j*N+i]=w;}}
 float look(V P,float bias,u32 h)const{V q=P-c;float X=(dot(q,x)/ext*.5f+.5f)*N,Y=(dot(q,y)/ext*.5f+.5f)*N,w=dot(q,d)+bias;float s=0,rad=1+3*h1(h),a0=h1(h+7)*TAU;for(int i=0;i<4;i++){float a=a0+i*1.5708f;int xi=(int)(X+cosf(a)*rad),yi=(int)(Y+sinf(a)*rad);if(xi<0||yi<0||xi>=N||yi>=N){s+=1;continue;}s+=z[yi*N+xi]<w;}return s*.25f;}
};
// ---------------------------------------------------------------- frame context
struct Cam{V eye,r,u,f;float foc;float asp;bool flip=false;};
inline Cam lookAt(V eye,V tgt,float fovDeg,float roll=0){Cam c;c.eye=eye;c.f=norm(tgt-eye);V up(0,0,1);c.r=norm(cross(c.f,up));c.u=cross(c.r,c.f);if(roll){V r=c.r*cosf(roll)+c.u*sinf(roll);c.u=c.u*cosf(roll)-c.r*sinf(roll);c.r=r;}c.foc=.5f/tanf(fovDeg*PI/360);return c;}
struct Prim{float cx,cy,ux,uy,vx,vy,z,zx,zy;int16_t x0,y0,x1,y1;u8 kind,tex;u8 pad[2];};
struct PCol{V a,b,c;};
struct World{ // everything shade() needs
 vector<Light>L;Cube*cube[4]={0,0,0,0};SunMap sun;float sunI=0;V sunCol;float flood=0;float t=0;
 float amb=.0f;V rim;
 // coarse grids over the world for ground displacement, wind
 static const int GN=160;float gx0=-80,gy0=-50,gs=1.0f;vector<float>disp;vector<float>wx,wy;
 World():disp(GN*GN),wx(GN*GN),wy(GN*GN){}
 float smp(const vector<float>&g,float x,float y)const{x=clampf((x-gx0)/gs,0,GN-1.01f);y=clampf((y-gy0)/gs,0,GN-1.01f);int i=(int)x,j=(int)y;x-=i;y-=j;return mix(mix(g[j*GN+i],g[j*GN+i+1],x),mix(g[(j+1)*GN+i],g[(j+1)*GN+i+1],x),y);}
 // deforming parts of the hare
 static const int EN=48;M34 ear[2][EN+1];V earA[2],earB[2];M34 head;
 M34 earAt(int k,V p)const{V ax=earB[k]-earA[k];float u=clampf(dot(p-earA[k],ax)/dot(ax,ax))*EN;int i=min(EN-1,(int)u);float f=u-i;const M34&a=ear[k][i],&b=ear[k][i+1];return M34(mix(a.x,b.x,f),mix(a.y,b.y,f),mix(a.z,b.z,f),mix(a.p,b.p,f));}
};
struct Target{int W,H,SW,SH;float*z=0;u32*id=0;vector<float>rgb,dep;vector<u8>cov,wat; // rgb is linear, after resolve
 Target(int w,int h):W(w),H(h),SW(w*2),SH(h*2){z=(float*)aligned_alloc(64,(size_t)SW*SH*4);id=(u32*)aligned_alloc(64,(size_t)SW*SH*4);rgb.resize(W*H*3);dep.resize(W*H);cov.resize(W*H);wat.resize(W*H);}};
struct Renderer{float clipZ=-1e9f;V bg=hex(0x4A2CB4);
 static const u32 MAXP=9u<<20;static const int TS=128;Prim*P;PCol*C;std::atomic<u32>np{0};
 vector<vector<vector<u32>>>bins;
 Renderer(){P=(Prim*)aligned_alloc(64,sizeof(Prim)*(size_t)MAXP);C=(PCol*)aligned_alloc(64,((sizeof(PCol)*(size_t)MAXP)+63)/64*64);}
 long nstroke=0;
 static float lightAt(const World&w,V p,V n,bool leaf,bool hair,const Light*const*ls,int nl,float bias,u32 h,float&mint,V&dir){
  float s=0;for(int i=0;i<nl;i++){const Light&l=*ls[i];V d=l.p-p;float d2=dot(d,d);if(d2>=l.R*l.R)continue;float dl=sqrtf(d2)+1e-5f;float c=dot(n,d)/dl;c=leaf?.38f+.62f*fabsf(c):hair?max(0.f,(c+.55f)/1.55f):max(0.f,(c+.18f)/1.18f);
   float q=1-d2/(l.R*l.R);float a=l.I*q*q/(1+d2/(l.r0*l.r0))*c;if(a<.002f)continue;if(l.sh>=0&&w.cube[l.sh])a*=.04f+.96f*w.cube[l.sh]->look(p+n*.05f,bias,h);if(l.col.y>l.col.x*1.2f)mint+=a;else{s+=a;dir+=d*(a/dl);}}
  if(w.sunI>.001f){float c=dot(n,w.sun.d);c=leaf?.35f+.65f*fabsf(c):hair?max(0.f,(c+.5f)/1.5f):max(0.f,(c+.2f)/1.2f);if(c>0){float a=w.sunI*c;if(w.sun.on)a*=.03f+.97f*w.sun.look(p+n*.12f,.45f,h);s+=a;}}
  return s;}
 static V shade(const World&w,V p,V n,int mat,float jv,float jh,bool leaf,bool hair,const Light*const*ls,int nl,V view,float bias,u32 h,float x0){
  float mint=0;V dir;float s=lightAt(w,p,n,leaf,hair,ls,nl,bias,h,mint,dir);
  float amb=.055f+.075f*(n.z*.5f+.5f)+x0+w.amb;float x=.90f*(1-expf(-s*1.22f));x=amb*(1-x)+x; // two families: the ramp's foot is shade, its head is light
  x=x*(1+.30f*jv)+.045f*jv; // brush-loaded value
  V c=rampAt(mat,x);float nv=1-fabsf(dot(n,view));float rm=nv*nv*nv*(.35f+.65f*max(0.f,n.z))*(1-x);c+=w.rim*rm; // cool sky rim keeps silhouettes off the violet
  c=c*V(1+.16f*jh,1-.05f*fabsf(jh),1-.18f*jh);if(mint>0)c+=V(.10f,.62f,.42f)*mint;return c;}
 static V moonShade(V n,float jv,float jh,float phase,V pd,float glow){ // painted craters live in jv
  float lit=phase>=.995f?1:sstep(-.10f,.16f,dot(n,pd));float x=clampf(.80f+jv*.75f);V hot=rampAt(MOONM,x)*(1.02f);V dk=mix(hex(0x4A2CB0),hex(0xA85AB8),clampf(.35f+.5f*jv+.3f*n.z));V c=mix(dk*.9f,hot,lit);return c*V(1+.05f*jh,1,1-.10f*jh)*mix(1.f,glow,lit);}
 void draw(const World&w,const vector<Inst>&I,const Cam&cam,Target&t,bool reflect=false,float lodAll=1.f){
  int nt=omp_get_max_threads();int tx=(t.SW+TS-1)/TS,ty=(t.SH+TS-1)/TS;if((int)bins.size()<nt)bins.resize(nt);for(auto&b:bins){if((int)b.size()<tx*ty)b.resize(tx*ty);for(auto&v:b)v.clear();}
  np=0;float F=cam.foc*t.SH;float hx=t.SW*.5f,hy=t.SH*.5f;std::atomic<long>cnt{0};
  size_t zn=(size_t)t.SW*t.SH;
  #pragma omp parallel
  {
   #pragma omp for schedule(static)
   for(int y=0;y<t.SH;y++){float*z=t.z+(size_t)y*t.SW;u32*d=t.id+(size_t)y*t.SW;for(int x=0;x<t.SW;x++){z[x]=0;d[x]=0xffffffffu;}}
   int th=omp_get_thread_num();auto&B=bins[th];u32 cur=0,end=0;const int CH=4096;long lc=0;
   auto emit=[&](const Prim&p,const PCol&c){if(cur==end){cur=np.fetch_add(CH);end=cur+CH;if(end>MAXP){cur=end=0;np=0;static bool once=false;if(!once){once=true;fprintf(stderr,"PRIM OVERFLOW\n");}return;}}
    P[cur]=p;C[cur]=c;for(int j=p.y0/TS;j<=p.y1/TS;j++)for(int i=p.x0/TS;i<=p.x1/TS;i++)B[j*tx+i].push_back(cur);cur++;};
   #pragma omp for schedule(dynamic,4)
   for(int ii=0;ii<(int)I.size();ii++){const Inst&in=I[ii];const Proto*pp=in.pr;if(reflect&&!in.refl)continue;if(!reflect&&in.lodk<0)continue;if(pp->lo){V e=in.m.p-cam.eye;float zz=max(.5f,dot(e,cam.f));if(in.skin==RIGID&&pp->R*len(in.m.x)*F/zz<pp->loPx)pp=pp->lo;}const Proto&pr=*pp;
    M34 M=in.m;float sc=len(M.x);if(len(M.z)>sc)sc=len(M.z);
    V wc=M.pt(pr.c);float R=pr.R*sc;if(in.skin==HEADS){wc=w.head.pt(wc);}if(in.skin==EARL||in.skin==EARR){int k=in.skin-EARL;wc=w.earAt(k,wc).pt(wc);R*=1.3f;}if(in.skin==GROUND)R+=2;
    V q=wc-cam.eye;float vz=dot(q,cam.f);if(vz<-R)continue;float vx=dot(q,cam.r),vy=dot(q,cam.u);float zz=max(vz,.5f);
    {float ax=hx/F,ay=hy/F;float nx=1/sqrtf(1+ax*ax),ny=1/sqrtf(1+ay*ay);if(fabsf(vx)*nx-vz*ax*nx>R||fabsf(vy)*ny-vz*ay*ny>R)continue;}
    // lights reaching this instance
    const Light*ls[24];int nl=0;for(auto&l:w.L){V d=l.p-wc;float rr=l.R+R;if(dot(d,d)<rr*rr&&nl<24)ls[nl++]=&l;}
    float nearz=max(.5f,max(vz-R*.7f,vz*.5f));float px=pr.w0*sc*F/nearz;float want=2.6f/ (fabsf(in.lodk)*lodAll);float fr=clampf((px/want)*(px/want),.004f,1);size_t ns=pr.s.size();float nf=fr*ns;size_t n=min(ns,(size_t)ceilf(nf));float grow=fr<1?1/sqrtf(fr):1;grow=min(grow,9.f);
    float bh=1/pr.h;float ig=in.glow;bool skinG=in.skin==GROUND,skinE=in.skin==EARL||in.skin==EARR,skinH=in.skin==HEADS;if(skinH)M=w.head*M;
    auto xf=[&](V p,V&np_,V*tp)->V{ // position with bend + skin
     if(in.bx||in.by){float k=max(0.f,p.z*bh);p=p+V(in.bx*k*k,in.by*k*k,-(in.bx*in.bx+in.by*in.by)*k*k*k*.35f*bh);float g=2*k*bh;V dz(in.bx*g,in.by*g,1);np_=np_-V(0,0,1)*(np_.x*dz.x+np_.y*dz.y);if(tp)*tp=V(tp->x,tp->y,0)+dz*tp->z;}
     V o=M.pt(p);V nn=M.dir(np_);if(tp)*tp=M.dir(*tp);if(skinG)o.z+=w.smp(w.disp,o.x,o.y);else if(skinE){M34 e=w.earAt(in.skin-EARL,o);o=e.pt(o);nn=e.dir(nn);if(tp)*tp=e.dir(*tp);}np_=norm(nn);return o;};
    // ---- triangles (underpainting)
    if(pr.t.size()&&px>0){static thread_local vector<V>sp,sc_;static thread_local vector<float>sz;size_t nv=pr.v.size();sp.resize(nv);sc_.resize(nv);sz.resize(nv);
     for(size_t i=0;i<nv;i++){const Vert&v=pr.v[i];V nn=v.n;V o=xf(v.p,nn,0);V e=o-cam.eye;float z=dot(e,cam.f);sz[i]=z;float iz=1/max(z,.05f);sp[i]=V(hx+dot(e,cam.r)*F*iz,hy-dot(e,cam.u)*F*iz,iz);if(reflect&&o.z<clipZ-.02f)sz[i]=0;V view=norm(-e);int m=in.hue>=0&&v.mat==HAT?in.hue:v.mat;float jv=v.jv/127.f;
      if(z<.1f){sc_[i]=V();continue;}
      if(m==MOONM)sc_[i]=moonShade(nn,jv,0,in.phase,in.phaseDir,ig);else if(UNLIT[m])sc_[i]=rampAt(m,clampf(.5f+.5f*jv+in.x0))*ig;else sc_[i]=shade(w,o,nn,m,jv,0,false,false,ls,nl,view,in.shBias,(u32)i,in.x0);}
     for(auto&tr:pr.t){if(sz[tr.a]<.3f||sz[tr.b]<.3f||sz[tr.c]<.3f)continue;V a=sp[tr.a],b=sp[tr.b],c=sp[tr.c];float x0=min(a.x,min(b.x,c.x)),x1=max(a.x,max(b.x,c.x)),y0=min(a.y,min(b.y,c.y)),y1=max(a.y,max(b.y,c.y));if(x1<0||y1<0||x0>=t.SW||y0>=t.SH)continue;if(ceilf(x0-.5f)>x1-.5f||ceilf(y0-.5f)>y1-.5f)continue;
      float D=(b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y);if(fabsf(D)<1e-4f)continue;D=1/D;Prim p;p.cx=a.x;p.cy=a.y;p.ux=(c.y-a.y)*D;p.uy=-(c.x-a.x)*D;p.vx=-(b.y-a.y)*D;p.vy=(b.x-a.x)*D;p.z=a.z;p.zx=(b.z-a.z)*p.ux+(c.z-a.z)*p.vx;p.zy=(b.z-a.z)*p.uy+(c.z-a.z)*p.vy;
      p.x0=max(0.f,x0);p.y0=max(0.f,y0);p.x1=min(t.SW-1.f,x1);p.y1=min(t.SH-1.f,y1);p.kind=1;p.tex=pr.v[tr.a].mat==WATERP&&pr.v[tr.a].jv==127?WATERTEX:SOLID;
      V ca=sc_[tr.a],cb=sc_[tr.b]-ca,cc=sc_[tr.c]-ca;PCol q;q.b=cb*p.ux+cc*p.vx;q.c=cb*p.uy+cc*p.vy;q.a=ca;emit(p,q);}}
    // ---- strokes
    lc+=n;
    for(size_t i=0;i<n;i++){const Stroke&s=pr.s[i];float g=grow*in.grow;if(fr<1&&i+1>nf*.75f)g*=clampf((nf-i)/(nf*.25f)+.02f);
     V nn=s.n,tt=s.t;V o=xf(s.p,nn,&tt);tt=norm(tt);bool leaf=s.kind==LEAFK,hair=s.kind==HAIR;
     if(leaf&&in.wind>0){float a=sinf(w.t*(2.2f+s.ph*2.5f)+s.ph*40)*.22f*in.wind;V b=cross(nn,tt);nn=norm(nn+b*a+tt*(a*.6f));tt=norm(tt+nn*(a*.8f));}
     if(reflect&&o.z<clipZ-.02f)continue;V e=o-cam.eye;float z=dot(e,cam.f);if(z<.4f)continue;V view=e*(-1/len(e));float nv=dot(nn,view);
     if(s.kind==SURF&&nv<-.12f)continue;
     float L=s.l*sc*(hair?sqrtf(g):g),W=s.w*sc*g;V side;
     if(hair){if(in.wind>0){float wx=w.smp(w.wx,o.x,o.y),wy=w.smp(w.wy,o.x,o.y);float a=sinf(w.t*2.6f+o.x*.9f+o.y*.6f+s.ph*3)*.10f*in.wind;tt=norm(tt+V(wx+a,wy+a*.5f,-.15f*(wx*wx+wy*wy)));}
      side=norm(cross(tt,view));}
     else if(s.kind==FACE){tt=cam.u*cosf(s.ph*TAU)+cam.r*sinf(s.ph*TAU);side=cross(tt,view);nn=view;}
     else side=cross(nn,tt);
     V c;float jv=s.jv/127.f,jh=s.jh/127.f;int m=in.hue>=0&&(s.mat==HAT)?in.hue:s.mat;
     if(m==MOONM)c=moonShade(nn,jv,jh,in.phase,in.phaseDir,ig);else if(UNLIT[m]){c=rampAt(m,clampf(.5f+.5f*jv+in.x0))*ig;if(m==SKY||m==CLOUD)c=c*V(1+.12f*jh,1,1-.12f*jh);}
     else c=shade(w,o,nn,m,jv,jh,leaf,hair,ls,nl,view,in.shBias,(u32)(i*31+ii),in.x0);
     // projection of half axes
     float iz=1/z;V pc=o;if(hair||leaf)pc=o+tt*(L*.5f);
     V ec=pc-cam.eye;float zc=dot(ec,cam.f);if(zc<.35f)continue;float izc=1/zc;float X=hx+dot(ec,cam.r)*F*izc,Y=hy-dot(ec,cam.u)*F*izc;
     float tz=dot(tt,cam.f),sz_=dot(side,cam.f);float ax=(dot(tt,cam.r)*F-(X-hx)*tz)*izc*L*.5f,ay=(-dot(tt,cam.u)*F-(Y-hy)*tz)*izc*L*.5f;
     float bx=(dot(side,cam.r)*F-(X-hx)*sz_)*izc*W*.5f,by=(-dot(side,cam.u)*F-(Y-hy)*sz_)*izc*W*.5f;
     float al=sqrtf(ax*ax+ay*ay)+1e-6f;if(al<.45f){if(al<1e-4f){ax=.45f;ay=0;}else{ax*=.45f/al;ay*=.45f/al;}al=.45f;}
     float pp=(ax*by-ay*bx)/al;float mw=.42f;if(fabsf(pp)<mw){float add=(pp<0?-mw:mw)-pp;bx+=-ay/al*add;by+=ax/al*add;}
     float ex=fabsf(ax)+fabsf(bx),ey=fabsf(ay)+fabsf(by);float x0=X-ex,x1=X+ex,y0=Y-ey,y1=Y+ey;if(x1<0||y1<0||x0>=t.SW||y0>=t.SH)continue;if(ex>6000||ey>6000)continue;
     float D=ax*by-bx*ay;D=.5f/D;Prim p;p.cx=X;p.cy=Y;p.ux=by*D;p.uy=-bx*D;p.vx=-ay*D;p.vy=ax*D;
     // inverse depth gradient along the axes, with a small lift so paint sits on its surface
     float dza=-tz*izc*izc*L*.5f,dzb=-sz_*izc*izc*W*.5f;if(s.kind==SURF){dza*=.9f;dzb*=.9f;}
     p.zx=(dza*p.ux+dzb*p.vx)*2;p.zy=(dza*p.uy+dzb*p.vy)*2;float lift=s.kind==SURF?(.012f+W*.10f+L*.035f):0;p.z=1/max(.2f,zc-lift);
     p.x0=max(0.f,x0);p.y0=max(0.f,y0);p.x1=min(t.SW-1.f,x1);p.y1=min(t.SH-1.f,y1);p.kind=0;p.tex=s.tex;
     PCol q;float st=m==MOONM?.10f:UNLIT[m]?.14f:.30f;q.a=c*V(1-st*1.1f,1-st*1.35f,1-st*.75f);q.b=c*V(1+st,1+st*1.1f,1+st*.7f)-q.a;q.c=V();emit(p,q);}
   }
   #pragma omp critical
   nstroke=lc;
   // close unused prims
   // ---- raster tiles
   #pragma omp barrier
   #pragma omp for schedule(dynamic,1)
   for(int ti=0;ti<tx*ty;ti++){int X0=ti%tx*TS,Y0=ti/tx*TS,X1=min(X0+TS,t.SW)-1,Y1=min(Y0+TS,t.SH)-1;
    const __m512 iota=_mm512_set_ps(15,14,13,12,11,10,9,8,7,6,5,4,3,2,1,0);const __m512 zero=_mm512_setzero_ps(),one=_mm512_set1_ps(1);
    for(int q=0;q<nt;q++)for(u32 id:bins[q][ti]){const Prim&p=P[id];int x0=max((int)p.x0,X0),x1=min((int)p.x1,X1),y0=max((int)p.y0,Y0),y1=min((int)p.y1,Y1);if(x0>x1)continue;x0&=~15;
     __m512 ux=_mm512_set1_ps(p.ux),vx=_mm512_set1_ps(p.vx),zx=_mm512_set1_ps(p.zx);float off=p.kind==0?.5f:0;__m512i base=_mm512_set1_epi32((p.tex&63)*4096),idv=_mm512_set1_epi32(id);
     for(int y=y0;y<=y1;y++){float dy=y+.5f-p.cy;float*Z=t.z+(size_t)y*t.SW;u32*D=t.id+(size_t)y*t.SW;
      for(int x=x0;x<=x1;x+=16){__m512 dx=_mm512_add_ps(iota,_mm512_set1_ps(x+.5f-p.cx));__m512 u=_mm512_fmadd_ps(dx,ux,_mm512_set1_ps(dy*p.uy+off)),v=_mm512_fmadd_ps(dx,vx,_mm512_set1_ps(dy*p.vy+off));
       __mmask16 m=_mm512_cmp_ps_mask(u,zero,_CMP_GE_OQ)&_mm512_cmp_ps_mask(v,zero,_CMP_GE_OQ);
       if(p.kind==0)m&=_mm512_cmp_ps_mask(u,one,_CMP_LT_OQ)&_mm512_cmp_ps_mask(v,one,_CMP_LT_OQ);else m&=_mm512_cmp_ps_mask(_mm512_add_ps(u,v),one,_CMP_LE_OQ);
       if(!m)continue;__m512 z=_mm512_fmadd_ps(dx,zx,_mm512_set1_ps(p.z+dy*p.zy));__m512 zo=_mm512_load_ps(Z+x);m&=_mm512_cmp_ps_mask(z,zo,_CMP_GT_OQ);if(!m)continue;
       __m512i out=idv;
       if(p.kind==0){__m512i ui=_mm512_cvttps_epi32(_mm512_mul_ps(u,_mm512_set1_ps(127.99f))),vi=_mm512_cvttps_epi32(_mm512_mul_ps(v,_mm512_set1_ps(31.99f)));__m512i ix=_mm512_add_epi32(base,_mm512_add_epi32(_mm512_slli_epi32(vi,7),ui));
        __m512i tx_=_mm512_mask_i32gather_epi32(_mm512_setzero_si512(),m,ix,ATLAS,4);m&=_mm512_test_epi32_mask(tx_,_mm512_set1_epi32(128));if(!m)continue;out=_mm512_or_si512(idv,_mm512_slli_epi32(_mm512_and_si512(tx_,_mm512_set1_epi32(0xff00)),16));}
       _mm512_mask_store_ps(Z+x,m,z);_mm512_mask_store_epi32(D+x,m,out);}}}
   }
   // ---- resolve
   #pragma omp for schedule(static)
   for(int y=0;y<t.H;y++)for(int x=0;x<t.W;x++){V c;float ws=0;int nw=0,nc=0;float zb=0;for(int k=0;k<4;k++){int sx=x*2+(k&1),sy=y*2+(k>>1);size_t o=(size_t)sy*t.SW+sx;u32 d=t.id[o];if(d==0xffffffffu)continue;nc++;float z=t.z[o];if(z>zb)zb=z;u32 pi=d&0xffffff;const Prim&p=P[pi];
      if(p.tex==WATERTEX){nw++;continue;}const PCol&q=C[pi];V a;if(p.kind==0)a=q.a+q.b*((d>>24)/255.f);else a=q.a+q.b*(sx+.5f-p.cx)+q.c*(sy+.5f-p.cy);a=V(max(0.f,a.x),max(0.f,a.y),max(0.f,a.z));float wt=1/(1+.299f*a.x+.587f*a.y+.114f*a.z);c+=a*wt;ws+=wt;}
     if(ws>0)c=c*(1/ws);else if(!nc)c=bg;size_t o=(size_t)y*t.W+x;t.rgb[o*3]=c.x;t.rgb[o*3+1]=c.y;t.rgb[o*3+2]=c.z;t.dep[o]=zb;t.cov[o]=nc;t.wat[o]=nw;}
  }
 }
};
