// every motion in the film, as functions of time. Event times come only from timeline.txt
#pragma once
#include "world.h"
#include <deque>
inline std::map<std::string,float> TL;
inline float E(const char*k){auto i=TL.find(k);if(i==TL.end()){fprintf(stderr,"no event %s\n",k);exit(1);}return i->second;}
inline void loadTL(const char*f){FILE*fp=fopen(f,"r");if(!fp){perror(f);exit(1);}char l[256],n[64];float v;while(fgets(l,256,fp))if(l[0]!='#'&&sscanf(l,"%63s %f",n,&v)==2)TL[n]=v;fclose(fp);}
struct Track{vector<float>t,v;Track(){}Track(std::initializer_list<std::pair<float,float>>k){for(auto&q:k){t.push_back(q.first);v.push_back(q.second);}}
 float operator()(float x)const{int n=t.size();if(x<=t[0])return v[0];if(x>=t[n-1])return v[n-1];int i=std::upper_bound(t.begin(),t.end(),x)-t.begin()-1;auto sl=[&](int k)->float{if(k<=0||k>=n-1)return 0;float a=(v[k]-v[k-1])/(t[k]-t[k-1]),b=(v[k+1]-v[k])/(t[k+1]-t[k]);if(a*b<=0)return 0;return 2*a*b/(a+b);};float h=t[i+1]-t[i],u=(x-t[i])/h,m0=sl(i)*h,m1=sl(i+1)*h,u2=u*u,u3=u2*u;return (2*u3-3*u2+1)*v[i]+(u3-2*u2+u)*m0+(-2*u3+3*u2)*v[i+1]+(u3-u2)*m1;}};
struct Bounce{struct C{float t;V p;bool roll;};vector<C>c;float g=16;bool live(float t)const{return t>=c[0].t;}
 V at(float t)const{if(t<=c[0].t)return c[0].p;for(size_t i=0;i+1<c.size();i++)if(t<c[i+1].t){float d=c[i+1].t-c[i].t,u=(t-c[i].t)/d;V p=mix(c[i].p,c[i+1].p,u);if(!c[i].roll)p.z+=.5f*g*d*d*u*(1-u);return p;}return c.back().p;}
 float since(float t)const{float s=9;for(auto&k:c)if(t>=k.t)s=t-k.t;return s;}};
struct Pose{V root;float yaw,pitch,roll;V hl,hr,fl,fr;float fyl,fyr;float hy,hp,hr_;float hipz;};
struct Frame{vector<Inst>I;vector<Inst>fg;Cam cam;float fov;float zf;float aperture;World*w;float expo=1,calm=1;std::deque<Proto>dyn;vector<std::array<float,4>>rip;float reflZ;};
struct Film{
 Set st_;Bounce m1,bar;V hangP;float T0;static const int HZ=240;int NS;
 float eHAT,eTIDE,eSET,eLAND;
 vector<V>camT;vector<float>camD,camY,camP,camF;
 vector<V>fL,fR;vector<float>fLy,fRy;vector<V>hatS,beaS; // springs in world axes
 struct Small{V local;float r;float ph;vector<V>path;float t0;};vector<Small>sm;
 struct Rab{Bounce b;V idle;float yaw0;float s;float tide;V up;V land;float landT;float spin;};vector<Rab>rab;
 struct Lf{V p;float a,s;int mat;float tm,tg;V dm,dg;float h;Skin sk;V n;};vector<Lf>leaves;
 vector<V>course;vector<float>courseL;
 float DUR;
 float gz(const World&w,float x,float y){Skin sk;float z=topAt(x,y,&sk);V p(x,y,z);if(sk==HEADS)return w.head.pt(p).z;if(sk==EARL||sk==EARR)return w.earAt(sk-EARL,p).pt(p).z;return z+w.smp(w.disp,x,y);}
 // ---- gardener's ground track (curved terrace coordinates until he is flung)
 Track gx,ga,gyaw,gpit,groll,ghip,ghy,ghp,sqz;
 V gRootXY(float t){return V(gx(t),pathY(gx(t),ga(t)),0);}
 float barX(float t){return gx(min(t,E("STOP")+.1f))+2.35f;}
 void initTracks(){
  float st=E("STOP"),t1=E("TAP1"),li=E("LISTEN"),sn=E("SNAP"),ca=E("CATCH"),he=E("HEAVE"),lo=E("LOAD"),cr=E("CREAK"),ro=E("ROLL_OFF"),re=E("REACH"),ld=E("LANDED"),pl=E("PLANT"),p1=E("PAT1"),en=E("END");
  gx=Track({{-1,-6.5f},{0,-4.9f},{st-.6f,.06f},{st+.1f,.80f},{st+.45f,.30f},{li,.27f},{sn-.1f,.30f},{ca-.12f,.46f},{ca+.10f,.40f},{ca+.38f,-.12f},{ca+.75f,.48f},{he,.42f},{lo-.1f,1.42f},{cr,1.18f},{ro-.12f,1.2f},{re+.35f,1.75f},{re+.6f,1.15f}});
  ga=Track({{-1,28},{st+.05f,28},{st+.45f,28.30f},{li,28.38f},{sn-.1f,28.38f},{ca-.12f,28.32f},{ca+.38f,28.5f},{ca+.75f,28.12f},{he,28.2f},{lo-.1f,28.0f},{cr,28.02f},{ro-.1f,28.0f},{re+.35f,27.62f},{re+.6f,28.f}});
  float tr=.62f;gyaw=Track({{0,0},{st,0},{st+.45f,tr},{sn-.05f,tr+.05f},{ca-.15f,-.20f},{ca+.4f,-.45f},{ca+.8f,-.62f},{he,-.35f},{lo-.2f,-.02f},{cr,-.35f},{cr+.2f,-.25f},{ro,-.2f},{re+.3f,-1.15f},{re+.6f,-.2f}});
  gpit=Track({{0,.30f},{st-.5f,.30f},{st+.1f,.10f},{t1-.1f,.12f},{li-.05f,.16f},{li+.25f,.42f},{E("SHIVER")+.1f,.38f},{sn,.05f},{ca-.12f,-.12f},{ca+.04f,.30f},{ca+.30f,-.22f},{ca+.7f,.12f},{he,-.10f},{he+.25f,.02f},{lo,.55f},{cr,.0f},{cr+.3f,-.10f},{ro,.12f},{re+.25f,.62f},{re+.6f,.3f}});
  groll=Track({{0,0},{li,0},{li+.25f,.16f},{sn-.2f,.14f},{sn,0},{ca,0},{ca+.25f,.16f},{ca+.55f,-.16f},{ca+.95f,.08f},{he,0},{ro,0}});
  ghip=Track({{0,.46f},{st,.47f},{li+.2f,.42f},{sn,.47f},{ca-.15f,.49f},{ca+.10f,.30f},{ca+.38f,.44f},{ca+.7f,.38f},{he-.1f,.36f},{he+.28f,.49f},{lo,.43f},{cr,.48f},{re+.3f,.40f},{re+.6f,.45f}});
  ghy=Track({{0,-.15f},{1.2f,-.55f},{2.0f,-.1f},{2.8f,.45f},{st,.2f},{st+.4f,0},{li,0},{sn,-.2f},{ca,0},{ca+.8f,0},{he,0},{cr,-.25f},{cr+.15f,.1f},{ro,.1f}});
  ghp=Track({{0,.05f},{st,-.05f},{t1,-.1f},{li+.2f,.1f},{E("SHIVER"),.0f},{E("SHIVER")+.25f,-.75f},{sn+.1f,-.8f},{ca,.15f},{ca+.4f,-.42f},{ca+.8f,-.12f},{he,-.05f},{lo,.2f},{cr,.0f},{cr+.3f,.25f},{ro,.2f},{re+.3f,.1f}});
 }
 void init(){
  initTracks();DUR=E("END");NS=(int)((DUR+1)*HZ)+2;eTIDE=E("TIDE");eSET=E("SETTLE");eLAND=E("LANDED");HG.init();
  float gzp=topAt(1.4f,pathY(1.4f));hangP=V(1.0f,pathY(1.0f,28.22f),gzp+1.0f+.5f*16*powf(E("CATCH")-E("SNAP"),2));
  // the great moon's road
  auto C=[&](const char*k,float x,float a,float dz,bool roll=false){float y=pathY(x,a);m1.c.push_back({E(k),V(x,y,topAt(x,y)+dz),roll});};
  m1.c.push_back({E("ROLL_OFF"),V(2.38f,pathY(2.38f,27.62f),gzp+1.02f),false});m1.c.push_back({E("CHANNEL"),V(2.45f,pathY(2.45f,26.6f),CHZ+.38f),false});
  C("B1",2.2f,23.5f,.58f);C("B2",1.6f,20.4f,.58f);C("B3",1.0f,17.0f,.58f);C("B4",.45f,13.2f,.58f);C("B5",.05f,9.2f,.58f);C("B6",0,5.4f,.58f);
  {float a=E("B7"),b=E("LAUNCH");for(int i=0;i<=10;i++){float u=i/10.f,y=mix(1.6f,-5.6f,u*.85f+.15f*u*u);m1.c.push_back({mix(a,b,u),V(0,y,topAt(0,y)+.56f),i<10});}}
  m1.c.push_back({E("SPLASH"),V(.2f,-12.4f,.1f),false});
  // the runaway barrow with the gardener flying behind
  float b0=E("REACH")+.62f;auto B=[&](float t,float x,float y,bool roll=false){bar.c.push_back({t,V(x,y,topAt(x,y)+.40f),roll});};float ax=.80f+2.35f;B(b0,ax,pathY(ax));B(b0+.35f,3.4f,26.9f,false);B(b0+.86f,3.75f,23.6f);B(b0+1.32f,4.2f,20.3f);B(b0+1.76f,4.8f,17.0f);B(b0+2.24f,5.7f,13.0f);B(b0+2.7f,6.9f,9.0f);B(b0+3.16f,8.6f,5.0f);B(b0+3.62f,10.1f,1.2f);B(b0+4.05f,10.9f,-2.0f);B(b0+4.45f,11.1f,-4.6f,true);B(E("BANK"),11.3f,-6.9f);
  st_.pathD=[this](float x,float y){float d=99;for(int k=0;k<2;k++){auto&c=(k?bar:m1).c;for(size_t i=0;i+1<c.size();i++){V a=c[i].p,b=c[i+1].p;V e=b-a;e.z=0;V q(x-a.x,y-a.y,0);float L=dot(e,e)+1e-6f,u=clampf(dot(q,e)/L);d=min(d,len(q-e*u)+(k?.5f:0));}}for(float yy=26;yy>-10;yy-=2){float xx=streamX(yy);d=min(d,hypotf(x-xx,y-yy)+.35f);}return d;};
  bakeCam();
  st_.pxAt=[this](float x,float y){float best=0;V p(x,y,max(0.f,hSm(x,y)));for(int i=0;i<=56;i++){float t=i*DUR/56;Cam c=cam(t);V q=p-c.eye;float z=dot(q,c.f);if(z<2)continue;float ex=c.foc*1080/z;float X=dot(q,c.r)*ex,Y=dot(q,c.u)*ex;float m=5.5f*ex+40;if(fabsf(X)>960+m||fabsf(Y)>540+m)continue;best=max(best,ex);}return best;};
  st_.blocks=[this](V c,float R){for(int i=0;i<=110;i++){float t=i*DUR/110;if(t>17.f&&t<23.9f)continue;Cam k=cam(t);V tg=camT[(int)(t*HZ)];V d=tg-k.eye;float L=len(d);d=d/L;V q=c-k.eye;float s=dot(q,d);if(s<0||s>L*.93f)continue;float off=len(q-d*s);if(off<R+1.25f*(s/L)*(t<10?1.5f:1.2f))return true;if(s<R+2.5f&&off<R+2.f)return true;}return false;};
  fprintf(stderr,"building set...\n");st_.build();fprintf(stderr,"trees %zu props %zu hang %zu flowers %zu chunks %zu\n",st_.treeI.size(),st_.props.size(),st_.hang.size(),st_.flowers.size(),st_.chunks.size());
  simFeet();simSmall();initRabbits();initLeaves();initCourse();
 }
 static float streamX(float y){return -12.8f+1.4f*sinf(y*.28f)+ (y<0?-y*.22f:0);}
 // ---------------------------------------------------------------- camera: keys, then gaussian smoothing so nothing ever jerks
 void bakeCam(){
  vector<V>T(NS);vector<float>D(NS),Y(NS),P(NS),F(NS);float g0=12.1f;
  float ro=E("ROLL_OFF"),sp=E("SPLASH"),ti=eTIDE,ru=E("RUMBLE"),ri=E("RISE"),rn=E("RISEN"),li=E("LIFT"),se=E("SET"),la=eLAND,ca=E("CATCH"),lo=E("LOAD"),st=E("STOP"),en=DUR,fl=E("FLOOD");
  Track kd({{0,2.96f},{st,2.80f},{ca-.9f,2.70f},{ca+.6f,2.50f},{lo,2.60f},{ro+.3f,2.86f},{ro+1.3f,3.16f},{sp-.7f,3.26f},{sp+.8f,3.12f},{ti+.6f,3.22f},{ri,3.68f},{rn-.5f,4.27f},{li,4.36f},{se,4.68f},{fl-.02f,4.74f},{la+.35f,3.04f},{en,2.66f}});
  Track ky({{0,15},{st,11},{ca,7},{lo,10},{ro+.8f,17},{sp-.9f,14},{sp+.8f,2},{ti+1,-9},{rn,-15},{se,-6},{fl,-2},{la+.4f,13},{en,8}});
  Track kp({{0,27},{st,24},{ca,19},{lo,22},{ro+1,31},{sp-.8f,28},{sp+.7f,21},{ti+.8f,16},{ri,13},{rn,5},{se,2.5f},{fl,3},{la+.4f,18},{en,17.f}});
  Track kf({{0,19},{lo,19},{ro+1.2f,23},{sp,24},{ri,26},{rn,29},{se,31},{fl,31},{la+.4f,20},{en,19}});
  Track wm({{ro-.05f,0},{ro+.75f,1}}),wx({{sp+.9f,0},{ri+.2f,1}});
  Track sx({{sp,0},{sp+1.2f,.6f},{ti+.7f,3.4f},{ri,3},{rn,-2},{se,-7.5f},{fl,-6},{la+.25f,10.7f},{en,11.0f}}),sy({{sp,-11},{ti+.7f,-10},{rn,2},{se,4},{fl,4},{la+.25f,-9.1f},{en,-9.2f}}),sz({{sp,1.4f},{sp+1,1.1f},{ti+.7f,1.9f},{ri,4.2f},{rn,17.5f},{li+.3f,19.f},{se,28.5f},{fl,28},{la+.25f,2.2f},{en,1.15f}});
  for(int i=0;i<NS;i++){float t=(float)i/HZ;float x=gx(min(t,ro));V a(x+mix(1.0f,.55f,sstep(st,st+.8f,t))+.25f*sstep(ca,lo,t),pathY(x+.8f,28.05f),g0+1.15f+.25f*bump(st,st+1.2f,ca,ca+.6f,t));V m=m1.at(min(t+.10f,sp));V q=m+V(0,.4f,.35f);V b(sx(t),sy(t),sz(t));V c=mix(a,q,wm(t));T[i]=mix(c,b,s5(sp-.25f,sp+.75f,t));D[i]=kd(t);Y[i]=ky(t);P[i]=kp(t);F[i]=kf(t);}
  auto sm=[&](auto&a,float sig){auto o=a;int r=(int)(sig*3*HZ);vector<float>k(r+1);for(int i=0;i<=r;i++)k[i]=expf(-.5f*powf(i/(sig*HZ),2));for(int i=0;i<NS;i++){auto s=a[i]*k[0];float w=k[0];for(int j=1;j<=r;j++){int p=min(NS-1,i+j),q=i-j;auto pv=a[p];auto qv=q>=0?a[q]:a[0]*2.f+a[min(NS-1,-q)]*-1.f;s=s+pv*k[j]+qv*k[j];w+=2*k[j];}o[i]=s*(1/w);}a=o;};
  sm(T,.17f);sm(D,.30f);sm(Y,.35f);sm(P,.30f);sm(F,.30f);camT=T;camD=D;camY=Y;camP=P;camF=F;}
 Cam cam(float t){float q=clampf(t,0,DUR+.9f)*HZ;int i=(int)q;float f=q-i;V T=mix(camT[i],camT[i+1],f);float D=expf(mix(camD[i],camD[i+1],f)),Y=mix(camY[i],camY[i+1],f)*PI/180,P=mix(camP[i],camP[i+1],f)*PI/180,F=mix(camF[i],camF[i+1],f);
  float ru=E("RUMBLE");float sh=.0011f*D*bump(ru,ru+.4f,ru+1.6f,ru+3.2f,t);T+=V(n1(t*9,1),n1(t*8,2),n1(t*10,3))*sh+V(n1(t*.35f,4),0,n1(t*.3f,5))*(.0045f*D);float is=E("SPLASH");if(t>is)T.z+=.10f*expf(-(t-is)*5)*sinf((t-is)*28);
  V e=T+V(sinf(Y)*cosf(P),-cosf(Y)*cosf(P),sinf(P))*D;return lookAt(e,T,F);}
 // ---------------------------------------------------------------- feet that never slide
 void simFeet(){fL.resize(NS);fR.resize(NS);fLy.resize(NS);fRy.resize(NS);hatS.resize(NS);beaS.resize(NS);
  auto home=[&](float t,int s,float&yaw){V r=gRootXY(t);yaw=gyaw(t);V l(-sinf(yaw),cosf(yaw),0);V p=r+l*(s?-.12f:.12f);return p;};V f[2];float y[2];bool sw[2]={0,0};float t0[2],td[2],y0[2],y1[2];V a[2],b[2];for(int s=0;s<2;s++)f[s]=home(0,s,y[s]);float last[2]={-1,-.5f};
  for(int i=0;i<NS;i++){float t=(float)i/HZ;V v=(gRootXY(t+.03f)-gRootXY(t-.03f))/.06f;float sp=len(v);for(int s=0;s<2;s++)if(!sw[s]&&!sw[1-s]){float yy;V h=home(t,s,yy);float e=len(V(h.x-f[s].x,h.y-f[s].y,0)),lim=sp>.3f?.17f:.12f;if((e>lim||fabsf(yy-y[s])>.55f)&&last[s]<=last[1-s]+(e>.35f?1:0)){sw[s]=true;t0[s]=t;td[s]=sp>1?.17f:.21f;a[s]=f[s];y0[s]=y[s];V q=home(t+td[s],s,y1[s]);b[s]=q+v*.10f;}}
   V o[2];for(int s=0;s<2;s++){float lift=0;if(sw[s]){float u=(t-t0[s])/td[s];if(u>=1){sw[s]=false;f[s]=b[s];y[s]=y1[s];last[s]=t;}else{float e=u*u*(3-2*u);f[s]=mix(a[s],b[s],e);y[s]=mix(y0[s],y1[s],e);lift=.115f*sinf(PI*u);}}o[s]=V(f[s].x,f[s].y,topAt(f[s].x,f[s].y)+lift);}
   fL[i]=o[0];fR[i]=o[1];fLy[i]=y[0];fRy[i]=y[1];}
  // hat tip and beard springs follow the head's motion
  World w;V hp,hv,bp,bv;auto head=[&](float t){Pose p=pose(w,t,true);return p.root+V(cosf(p.yaw)*sinf(p.pitch),sinf(p.yaw)*sinf(p.pitch),cosf(p.pitch))*.7f;};V x1=head(0),x2=head(0);float dt=1.f/HZ;V af;
  for(int i=0;i<NS;i++){V x=head((float)i/HZ);V ac=(x-x1*2+x2)/(dt*dt);if(i<3)ac=V();x2=x1;x1=x;float al=len(ac);if(al>60)ac=ac*(60/al);af=mix(af,ac,.12f);
   hv+=(hp*-70.f-hv*5.f-af*.60f)*dt;hp+=hv*dt;bv+=(bp*-55.f-bv*5.5f-af*.42f)*dt;bp+=bv*dt;auto lim=[](V v,float m){float l=len(v);return l>m?v*(m/l):v;};hp=lim(hp,.75f);bp=lim(bp,.5f);hatS[i]=hp;beaS[i]=bp;}}
 template<class A>static auto smp(const A&a,float t){float q=clampf(t*HZ,0,a.size()-2);int i=q;return a[i]+(a[i+1]+a[i]*-1.f)*(q-i);}
 // barrow frame: origin at the axle, x forward
 M34 barM(const World&w,float t,float&roll){float st=E("STOP"),cr=E("CREAK"),ro=E("ROLL_OFF"),lo=E("LOAD"),b0=bar.c[0].t,bk=E("BANK");roll=0;
  if(t<b0){float x=barX(t),y=pathY(x);float z=gz(w,x,y)+.40f;roll=x/.40f;float lift=1-sstep(st-.05f,st+.22f,t)+sstep(b0-.25f,b0,t);float bob=.012f*sinf(x*9)+.008f*sinf(x*23);float spd=sstep(0,1,1-sstep(st-.5f,st,t));float tip=0;tip+=.05f*bump(lo-.03f,lo+.05f,lo+.05f,lo+.35f,t)*sinf((t-lo)*30);if(t>cr)tip+=.34f*sstep(cr,ro-.02f,t)*(1-sstep(ro+.05f,ro+.28f,t))+.018f*sinf((t-cr)*38)*(1-sstep(ro,ro+.4f,t))+.07f*expf(-max(0.f,t-ro-.28f)*7)*sinf(max(0.f,t-ro-.28f)*24);float set=.05f*bump(st+.12f,st+.2f,st+.2f,st+.5f,t)*sinf((t-st)*40);
   return T(x,y,z+bob*spd-.05f*0)*RZ(atanf(.04f*x))*RX(tip+ (.028f*sinf(roll)+.012f*sinf(x*7))*spd)*RY(.135f*lift+set+.012f*sinf(x*11)*spd);}
  V p=bar.at(t),q=bar.at(t+.04f),o=bar.at(t-.04f);V d=t<bk-.02f?norm(q-o):norm(bar.at(bk-.02f)-bar.at(bk-.1f));float yw=atan2f(d.y,d.x);float s=bar.since(t);float pitch=clampf(-d.z*.55f,-.4f,.5f)-.12f+.2f*expf(-s*9);roll=barX(st)/.4f+(t-b0)*18;
  if(t>bk){float u=t-bk;pitch=.10f+.55f*bump(0,.10f,.2f,.55f,u);roll=barX(st)/.4f+(bk-b0)*18;}
  M34 M=T(p)*RZ(yw)*RX(.16f*sinf(t*13)*expf(-s*3)*(t<bk))*RY(pitch);float f=flo(t,.35f);if(f>0){M=T(0,0,f*2.6f)*M*T(-.8f,0,.2f)*RX(.5f*sinf(t*.9f)*clampf(f))*RY(.45f*sinf(t*.7f+1)*clampf(f))*T(.8f,0,-.2f);}return M;}
 // tide height for loose things 0..1, h is a personal hash
 float flo(float t,float h)const{float a=eTIDE+h*1.7f;float up=s5(a,a+4.6f,t);if(up<=0)return 0;float d=eLAND-.35f+h*.7f;float dn=1-sstep(eSET+h*.45f,d,t);dn=dn*dn*(3-2*dn);return (up+.03f*sinf(t*1.9f+h*30)*clampf(up*4))*dn;}
 // ---------------------------------------------------------------- the great moon
 struct MS{V p;float r;M34 R;float phase;float glow;V pd;};
 V skyP()const{return V(-27,10,44);}
 V cupP(float t)const{return V(-.3f,-9.6f,10.6f);}
 MS moon(const World&w,float t){MS m;m.phase=1;m.r=.54f;m.glow=1;m.pd=V(0,-1,0);float sh=E("SHIVER"),sn=E("SNAP"),ca=E("CATCH"),he=E("HEAVE"),lo=E("LOAD"),cr=E("CREAK"),ro=E("ROLL_OFF"),sp=E("SPLASH"),ta=E("TAKE"),li=E("LIFT"),se=E("SET");
  V tap;for(const char*k:{"TAP1","TAP2","TAP3"}){float u=t-E(k);if(u>0)tap+=V(sinf(u*17),cosf(u*13)*.6f,0)*(.045f*expf(-u*3.2f));}
  if(t<sn){float a=bump(sh,sh+.35f,sn,sn+.1f,t);m.p=hangP+tap+V(.02f*sinf(t*1.3f),0,0)+V(sinf(t*52),cosf(t*47),0)*(.022f*a)+V(0,0,-.09f*s5(sh,sn,t));m.R=RY(tap.x*1.2f+.04f*sinf(t*1.3f))*RX(tap.y);m.glow=.92f+.22f*a;return m;}
  V hold=[&]{Pose q=pose(w,t,false);V f(cosf(q.yaw),sinf(q.yaw),0);float up=mix(.15f,.60f,sstep(he-.1f,he+.3f,t));float dip=-.16f*bump(ca-.01f,ca+.10f,ca+.10f,ca+.42f,t);return q.root+f*(.64f+.10f*q.pitch)+V(0,0,up+dip-.12f*q.pitch)+V(-sinf(q.yaw),cosf(q.yaw),0)*(-q.roll*.45f);}();
  if(t<ca+.06f){float u=t-sn;V b=hangP+V(0,0,-.09f-8*u*u);b.z=max(b.z,hold.z);float k=sstep(ca-.10f,ca+.05f,t);b.x=mix(b.x,hold.x,k);b.y=mix(b.y,hold.y,k);m.p=b;m.R=RY(u*.5f);return m;}
  if(t<ro){V bed(2.36f,pathY(2.36f,28.0f),gz(w,2.36f,pathY(2.36f))+1.04f);float k=s5(he+.12f,lo,t);V q=mix(hold,bed,k);q.z+=.34f*sinf(PI*k)-.05f*bump(lo,lo+.05f,lo+.05f,lo+.3f,t)*cosf((t-lo)*20);float tip=s5(cr,ro,t);V go=m1.c[0].p;q=mix(q,go,tip);q.z+=.03f*sinf(tip*PI);m.p=q;m.R=RX(tip*1.0f)*RY(.24f+.12f*sinf(t*3)*(1-k)+k*.5f);return m;}
  if(t<sp){m.p=m1.at(t);float s=m1.since(t);float dist=0;V d=m1.at(t+.03f)-m1.at(t-.03f);d.z=0;V ax=norm(cross(V(0,0,1),d));dist=(t-ro)*13.f;m.R=RA(ax,1.0f+dist*.92f)*RY(.74f);float q=expf(-s*22)*.20f*(t>E("CHANNEL")+.02f&&t<E("B7")+.1f);m.R=S(1+q*.5f,1+q*.5f,1-q)*m.R;m.p.z-=q*.55f;return m;}
  // in the pond: sinks, bobs up, then the tide takes it
  float u=t-sp;float bob=.12f-1.15f*expf(-u*2.1f)*sinf(u*4.6f+.2f)*(u<3?1:0);V pond(.2f+.25f*sstep(0,2,u),-12.4f-.2f*sstep(0,1.5f,u),bob);float k=s5(eTIDE-.1f,ta,t);V c=cupP(t);V p=mix(pond,c,k);p.x+=1.6f*sinf(k*PI)*sinf(k*4);p.z+=.10f*sinf(t*2.1f)*sinf(PI*k);
  m.r=mix(.54f,2.3f,s5(eTIDE+.3f,ta-.3f,t));float kl=s5(li,se,t);V hi=V(-13.5f,-6.5f,32.5f);V rise=mix(c,hi,kl);if(t>ta)p=rise;float ks=s5(se-.25f,se+1.25f,t);p=mix(p,skyP(),ks);if(ks>0)p.z+=3.f*sinf(PI*ks)*.6f;m.r=mix(m.r,8.6f,s5(se-.05f,E("FLOOD"),t));
  float spin=1-s5(eTIDE,ta+.5f,t);m.p=p;M34 fin=RZ(-.32f)*RX(.10f);m.R=fin*RA(V(.4f,.2f,1),spin*4.2f+.12f*sinf(t*.8f)*(1-ks))*RY(.10f*sinf(t*.6f)*(1-ks));m.glow=mix(1.f,1.12f,ks);return m;}
 // ---------------------------------------------------------------- acting
 Pose pose(const World&w,float t,bool sim){Pose p;float b0=bar.c[0].t,bk=E("BANK");float ca=E("CATCH"),lo=E("LOAD"),cr=E("CREAK"),re=E("REACH"),st=E("STOP"),li=E("LISTEN"),sn=E("SNAP"),he=E("HEAVE"),pl=E("PLANT");
  if(t<b0){V r=gRootXY(t);float yaw=gyaw(t);float z=gz(w,r.x,r.y);V L=smp(fL,t),R=smp(fR,t);if(sim&&fL.empty())L=R=r;float walk=clampf(len(gRootXY(t+.02f)-gRootXY(t-.02f))/.04f/1.6f);float lz=L.z-topAt(L.x,L.y),rz=R.z-topAt(R.x,R.y);p.root=V(r.x,r.y,z+ghip(t)+.045f*(lz+rz)/.115f*walk);p.yaw=yaw+.05f*walk*(lz-rz)/.115f;p.pitch=gpit(t);p.roll=groll(t)+.09f*walk*(rz-lz)/.115f;float dz=z-topAt(r.x,r.y);p.fl=L+V(0,0,dz);p.fr=R+V(0,0,dz);p.fyl=smp(fLy,t);p.fyr=smp(fRy,t);p.hy=ghy(t);p.hp=ghp(t);p.hr_=.34f*bump(li,li+.25f,E("SHIVER"),E("SHIVER")+.3f,t);p.hipz=ghip(t);return p;}
  // flung downhill behind the barrow
  float fw=sstep(b0,b0+.28f,t);float rr;M34 B=barM(w,t,rr);V hd=B.pt(V(-2.22f,0,.10f));V bx=norm(B.x);float fl=.5f*sinf(t*15)*.25f;V back=norm(bx*-1+V(0,0,.55f+.18f*sinf(t*11)));p.root=hd+back*1.02f+V(0,0,-.05f);p.yaw=atan2f(bx.y,bx.x);p.pitch=mix(.35f,1.30f,fw)+fl*.5f;p.roll=.22f*sinf(t*9);p.hy=.3f*sinf(t*5);p.hp=-.75f;p.hr_=0;V lf(-sinf(p.yaw),cosf(p.yaw),0);auto kick=[&](float s){return p.root+back*.50f+lf*(s*.16f)+V(0,0,.16f*sinf(t*17+s*1.6f)+.02f);};p.fl=kick(1);p.fr=kick(-1);p.fyl=p.fyr=p.yaw;p.hipz=.5f;
  if(t<b0+.28f){Pose a=pose(w,b0-.001f,sim);p.root=mix(a.root,p.root,fw);p.pitch=mix(a.pitch,p.pitch,fw);p.yaw=mix(a.yaw,p.yaw,fw);p.fl=mix(a.fl,p.fl,fw);p.fr=mix(a.fr,p.fr,fw);}
  if(t>bk){ // stops dead; he sails over, lands on his seat, gets up staring
   V G(12.05f,-9.2f,0);G.z=gz(w,G.x,G.y);float u=(t-bk)/.52f;Pose a=t-bk<.55f?pose(w,bk-.001f,sim):p;float yawE=-2.0f;V L(-sinf(yawE),cosf(yawE),0),F(cosf(yawE),sinf(yawE),0);
   float up=s5(bk+.75f,bk+1.15f,t);float hip=mix(.20f,.47f,up)-.03f*expf(-max(0.f,t-bk-.52f)*8)*sinf(max(0.f,t-bk-.52f)*25)*4;
   float kn=s5(pl-.42f,pl-.12f,t);V K=G+F*0.f;Pose e;e.root=K+V(0,0,mix(hip,.27f,kn));e.yaw=yawE-.60f*kn;e.pitch=mix(mix(-.25f,-.06f,up),.62f,kn);e.roll=0;e.fl=G+L*.16f+F*mix(mix(.42f,.0f,up),.16f,kn);e.fr=G-L*.16f+F*mix(mix(.42f,.0f,up),-.22f,kn);e.fyl=yawE+.25f;e.fyr=yawE-.25f;e.hy=0;e.hipz=hip;
   e.hp=mix(-.35f,.28f,kn);
   // afloat
   float f=flo(t,.42f);if(f>0){float q=clampf(f*3);V o(.35f*sinf(t*.8f)*q,.3f*sinf(t*.6f+1)*q,f*3.1f);e.root+=o;e.pitch+=q*(.12f*sinf(t*1.1f)-.12f);e.roll+=q*.22f*sinf(t*.9f);e.yaw+=q*.35f*sinf(t*.5f);auto ft=[&](float s){return e.root+L*(s*.15f)+F*(.12f+.14f*sinf(t*2.2f+s*1.4f))+V(0,0,-.46f+.10f*sinf(t*2.0f+s*1.9f));};e.fl=mix(e.fl+o,ft(1),q);e.fr=mix(e.fr+o,ft(-1),q);e.hp=mix(e.hp,-.55f,q);}
   if(t>bk&&u<1){float s=clampf(u);p=a;p.root=mix(a.root,e.root,s)+V(0,0,1.5f*4*s*(1-s)*.6f);p.pitch=a.pitch+(TAU-.25f-a.pitch)*sstep(0,1,s);p.yaw=mix(a.yaw,e.yaw,s);p.fl=mix(a.fl,e.fl,s)+V(0,0,1.6f*s*(1-s));p.fr=mix(a.fr,e.fr,s)+V(0,0,1.9f*s*(1-s));p.hp=0;}else p=e;}
  return p;}
 #include "scene.inc"
};
