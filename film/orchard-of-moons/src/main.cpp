#include "anim.h"
#include <chrono>
static double now(){return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();}
static void blur(vector<float>&a,int W,int H,int C,float sig){ // three box passes
 int r=max(1,(int)(sig*.98f));vector<float>b(a.size());for(int k=0;k<3;k++){
  #pragma omp parallel for
  for(int y=0;y<H;y++)for(int c=0;c<C;c++){float s=0;auto at=[&](int x){x=x<0?0:x>=W?W-1:x;return a[((size_t)y*W+x)*C+c];};for(int x=-r;x<=r;x++)s+=at(x);for(int x=0;x<W;x++){b[((size_t)y*W+x)*C+c]=s/(2*r+1);s+=at(x+r+1)-at(x-r);}}
  #pragma omp parallel for
  for(int x=0;x<W;x++)for(int c=0;c<C;c++){float s=0;auto at=[&](int y){y=y<0?0:y>=H?H-1:y;return b[((size_t)y*W+x)*C+c];};for(int y=-r;y<=r;y++)s+=at(y);for(int y=0;y<H;y++){a[((size_t)y*W+x)*C+c]=s/(2*r+1);s+=at(y+r+1)-at(y-r);}}}}
static float bil(const vector<float>&a,int W,int H,int C,int c,float x,float y){x=clampf(x,0,W-1.001f);y=clampf(y,0,H-1.001f);int i=x,j=y;x-=i;y-=j;const float*p=&a[((size_t)j*W+i)*C+c];return mix(mix(p[0],p[C],x),mix(p[W*C],p[W*C+C],x),y);}
struct Painter{int W,H;Target main,refl,fg;Renderer R;World w;Film&film;Frame F;double tb=0,ts=0,td=0,tp=0;
 Painter(int w_,int h_,Film&f):W(w_),H(h_),main(w_,h_),refl(w_/2,h_/2),fg(w_/4,h_/4),film(f){}
 void shadows(){int n=0;for(int i=0;i<3;i++)if(w.cube[i])n++;(void)n;
  struct Job{Cube*c;V p;float R;};vector<Job>J;for(auto&l:w.L)if(l.sh>=0&&w.cube[l.sh]&&l.I>.01f)J.push_back({w.cube[l.sh],l.p,min(l.R,30.f)});
  bool sun=w.sunI>.01f;w.sun.on=false;if(sun)J.push_back({0,V(),0});
  #pragma omp parallel for schedule(dynamic,1)
  for(int j=0;j<(int)J.size();j++){Job&q=J[j];if(q.c)q.c->clear(q.p,q.R);else{V d=norm(V(-.52f,-.50f,.70f));V tg=film.camT[(int)(min(w.t,film.DUR)*Film::HZ)];float D=F.zf;w.sun.setup(d,D>70?V(0,8,14):tg+V(-2,2,1),D>70?50.f:mix(17.f,50.f,sstep(28,70,D)));}
   for(auto&in:F.I){if(!in.cast||in.pr->cast.empty())continue;const Proto&p=*in.pr;float sc=max(len(in.m.x),len(in.m.z));V c=in.m.pt(p.c);if(in.skin==HEADS)c=w.head.pt(c);if(in.skin==EARL||in.skin==EARR)c=w.earAt(in.skin-EARL,c).pt(c);float r=p.R*sc+(in.skin?2:0);if(q.c){if(len(c-q.p)>q.R+r)continue;if(r<.35f&&len(c-q.p)>7)continue;}else{V d=c-w.sun.c;float e=w.sun.ext+r;if(fabsf(dot(d,w.sun.x))>e||fabsf(dot(d,w.sun.y))>e)continue;if(r<w.sun.ext*.012f)continue;}
    M34 M=in.skin==HEADS?w.head*in.m:in.m;auto xf=[&](V a){if(in.bx||in.by){float k=max(0.f,a.z/p.h);a=a+V(in.bx*k*k,in.by*k*k,0);}V o=M.pt(a);if(in.skin==GROUND)o.z+=w.smp(w.disp,o.x,o.y);else if(in.skin==EARL||in.skin==EARR)o=w.earAt(in.skin-EARL,o).pt(o);return o;};
    for(size_t i=0;i+2<p.cast.size();i+=3){V a=xf(p.cast[i]),b=xf(p.cast[i+1]),c3=xf(p.cast[i+2]);if(q.c)q.c->tri(a,b,c3);else w.sun.tri(a,b,c3);}}}}
 void render(float t,vector<u8>&out){double t0=now();film.build(F,w,t);F.w=&w;double t1=now();shadows();double t2=now();tb+=t1-t0;ts+=t2-t1;
  R.draw(w,F.I,F.cam,main);Cam&cam=F.cam;float fpx=cam.foc*H;
  bool anyw=false;for(int i=0;i<W*H&&!anyw;i++)anyw=main.wat[i]>0;
  Cam rc=cam;float zw=F.reflZ;if(anyw){rc.eye.z=2*zw-cam.eye.z;rc.f.z=-cam.f.z;rc.r.z=-cam.r.z;rc.u=V(-cam.u.x,-cam.u.y,cam.u.z); // mirrored camera, image kept upright
   // moons in the water wear another phase
   vector<Inst>I;I.reserve(F.I.size());for(auto&i:F.I){if(!i.refl)continue;Inst q=i;float zc=q.skin?99:q.m.p.z+q.pr->R*len(q.m.z);if(zc<zw-.05f)continue;if(q.skin==GROUND&&q.pr->c.z+q.pr->R<zw+.3f)continue;if(q.pr==&film.st_.moon){float a=q.phase>.99f?2.15f:q.phase<.5f?.6f:1.6f;q.phaseDir=norm(V(sinf(a),-cosf(a)*.8f,.25f));q.phase=.5f;q.glow*=1.15f;}I.push_back(q);}
   R.clipZ=zw;R.draw(w,I,rc,refl,true,.55f);}
  if(getenv("DUMP")){FILE*f=fopen(getenv("DUMP"),"wb");fprintf(f,"P6\n%d %d\n255\n",refl.W,refl.H);for(size_t i=0;i<refl.rgb.size();i++)fputc((int)(255*powf(clampf(refl.rgb[i]),.45f)),f);fclose(f);}
  double t3=now();td+=t3-t2;
  // ---- water surface: the reflection laid down again in horizontal dabs
  auto ray=[&](float x,float y){return norm(cam.f*fpx+cam.r*(x-W*.5f)+cam.u*(H*.5f-y));};
  if(anyw){
   #pragma omp parallel for schedule(dynamic,8)
   for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t o=(size_t)y*W+x;int nw=main.wat[o];if(!nw)continue;V d=ray(x+.5f,y+.5f);float pz=main.dep[o]>0?(cam.eye.z+d.z/dot(d,cam.f)/main.dep[o]):0;bool act=zw>5?pz>6:pz<6;float s=(zw-cam.eye.z)/min(-1e-4f,d.z);V P=cam.eye+d*s;V col;
    if(!act){col=hex(0x2E34C8)*.7f;}else{
     V acc;float wa=0;for(int lay=0;lay<2;lay++){float cw=lay?.34f:.62f,chh=lay?.055f:.09f;float dist=s/40;cw*=max(1.f,dist);chh*=max(1.f,dist);float fy=P.y/chh+lay*.37f;int iy=(int)floorf(fy);float off=h2(iy,7+lay)*9.1f;float fx=P.x/cw+off+w.t*.10f*(h2(iy,3)-.5f);int ix=(int)floorf(fx);float rnd=h2(ix,iy,lay);float u=fx-ix-.5f,v=fy-iy-.5f;if(lay&&rnd>.45f)continue;if(lay&&fabsf(v)>.36f-.3f*u*u)continue;
      V Q((ix+.5f-off-w.t*.10f*(h2(iy,3)-.5f))*cw,(iy+.5f-lay*.37f)*chh,zw);float sx=.012f*sinf(Q.x*2.1f+w.t*1.3f+Q.y*3)+.008f*sinf(Q.x*5.3f-w.t*2.1f),sy=.016f*sinf(Q.y*4.1f+w.t*1.7f)+.010f*sinf(Q.y*9+Q.x*2-w.t*2.6f);float crest=0;for(auto&r:F.rip){float dx=Q.x-r[0],dy=Q.y-r[1],D=hypotf(dx,dy)+1e-3f,a=w.t-r[2];float ph=D-a*2.6f;float env=expf(-ph*ph*1.1f)*r[3]*expf(-a*.75f)/(1+D*.22f);float g=cosf(ph*5.5f)*env;sx+=dx/D*g*.16f;sy+=dy/D*g*.16f;crest+=sinf(ph*5.5f+1)*env;}
      V d2=norm(Q-cam.eye);V rf=norm(V(d2.x+sx*.8f*F.calm,d2.y+sy*.9f*F.calm,-d2.z));V hitp=Q+rf*9.f;V e=hitp-V(rc.eye.x,rc.eye.y,rc.eye.z);(void)e;V dd(rf.x,rf.y,rf.z);V rd=rf;float zz=dot(rd,rc.f);float X=refl.W*.5f+dot(rd,rc.r)/zz*fpx*.5f,Y=refl.H*.5f-dot(rd,rc.u)/zz*fpx*.5f;X=clampf(X,0,refl.W-1);Y=clampf(Y,0,refl.H-1);V c;if(X>=0&&Y>=0&&X<refl.W&&Y<refl.H){size_t ro=((size_t)(int)Y*refl.W+(int)X)*3;c=V(refl.rgb[ro],refl.rgb[ro+1],refl.rgb[ro+2]);if(refl.cov[ro/3]==0)c=hex(0x2A28B4);}else c=hex(0x3A30C0);
      float fr=.62f+.30f*powf(1-fabsf(d2.z),2.f);V body=mix(hex(0x1C1AA6),hex(0x2C50E0),.4f+.4f*rnd);c=mix(body,c,fr)*(1+.16f*(rnd-.5f))+hex(0x7AA0FF)*max(0.f,crest)*.55f;acc=lay?c:acc;if(!lay)acc=c;wa=1;}col=acc;(void)wa;
     float pd=zw<1?pondD(P.x,P.y):0;if(pd>.93f)col=mix(col,hex(0x9CB4FF),.35f*sstep(.93f,1.0f,pd)*(.5f+.5f*sinf(P.x*9+P.y*7+w.t*3)));}
    float f=nw/4.f;for(int k=0;k<3;k++){float&v=main.rgb[o*3+k];v=v*(1-f)+(&col.x)[k]*f;}}
  }
  // ---- air: violet distance, and moonlight hanging in it
  struct AL{V p;float I,R;V c;};vector<AL>al;for(auto&l:w.L){V d=l.p-cam.eye;float z=dot(d,cam.f);if(z<1||l.col.y>l.col.x*1.2f||(l.sh<0&&l.r0>=8.5f))continue;float sc=l.I*fpx/z;if(sc<1.2f*fpx/90*1.f&&l.sh<0)continue;al.push_back({l.p,l.I*(l.sh>=0?1.f:.55f)*mix(1.f,.25f,sstep(2.5f,7.f,l.r0)),l.r0,V()});}
  std::sort(al.begin(),al.end(),[&](const AL&a,const AL&b){return a.I*a.R/len(a.p-cam.eye)>b.I*b.R/len(b.p-cam.eye);});if(al.size()>26)al.resize(26);
  V sm_=film.moon(w,t).p;float sr=film.moonR(t);float zf=F.zf,fl=w.flood;V fogc=mix(hex(0x3A28C0),hex(0xC0589C),.55f*fl);float fogd=mix(260.f,420.f,clampf((zf-20)/90));V airc=V(1.f,.70f,.34f);
  const int hw=W/2,hh=H/2;static vector<float>air;air.assign((size_t)hw*hh*3,0);
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<hh;y++)for(int x=0;x<hw;x++){V d=ray(x*2+1,y*2+1);float iz=main.dep[((size_t)y*2)*W+x*2];float D=iz>0?1/iz/dot(d,cam.f):900;float s=0;for(auto&l:al){V L=l.p-cam.eye;float b=dot(L,d);float h=sqrtf(max(1e-4f,dot(L,L)-b*b));float hh_=h+.32f*l.R;s+=l.I*l.R*l.R*.0038f/hh_*(atanf((D-b)/hh_)+atanf(b/hh_));}
   if(fl>0||w.sunI>0){V L=sm_-cam.eye;float b=dot(L,d);float h=sqrtf(max(1e-4f,dot(L,L)-b*b));float g=max(0.f,h-sr);if(D>len(L)*.5f)s+=w.sunI*(.26f*expf(-g*.085f)+.10f*expf(-g*.022f));else s+=w.sunI*.10f*expf(-g*.03f);}
   float*a=&air[((size_t)y*hw+x)*3];a[0]=s*airc.x;a[1]=s*airc.y;a[2]=s*airc.z;}
  blur(air,hw,hh,3,2);
  #pragma omp parallel for
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t o=((size_t)y*W+x)*3;float iz=main.dep[o/3];float D=iz>0?1/iz:900;float f=D>500?.0f:1-expf(-max(0.f,D-zf*1.05f)/fogd);for(int c=0;c<3;c++){float&v=main.rgb[o+c];v=mix(v,(&fogc.x)[c],f*.75f)+bil(air,hw,hh,3,c,x*.5f-.25f,y*.5f-.25f);}}
  // ---- lens: shallow focus
  static vector<float>dof;dof=main.rgb;float A=F.aperture*H/1080.f;vector<float>coc((size_t)W*H);const int TB=16;int bw=(W+TB-1)/TB,bh=(H+TB-1)/TB;vector<float>tm(bw*bh,0.f);
  #pragma omp parallel for
  for(int by=0;by<bh;by++)for(int bx=0;bx<bw;bx++){float m=0;for(int y=by*TB;y<min(H,by*TB+TB);y++)for(int x=bx*TB;x<min(W,bx*TB+TB);x++){size_t o=(size_t)y*W+x;float iz=main.dep[o];float c=A*(iz*zf-1);float dz=.05f;c=c>0?max(0.f,c-A*dz):min(0.f,c+A*dz*2.2f);c=clampf(c*1.25f,-A*1.0f,A*1.7f);coc[o]=c;m=max(m,fabsf(c));}tm[by*bw+bx]=m;}
  #pragma omp parallel for schedule(dynamic,8)
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t o=(size_t)y*W+x;int bx=x/TB,by=y/TB;float R=0;for(int j=max(0,by-1);j<=min(bh-1,by+1);j++)for(int i=max(0,bx-1);i<=min(bw-1,bx+1);i++)R=max(R,tm[j*bw+i]);if(R<.7f)continue;float c0=coc[o],a0=fabsf(c0);V s(main.rgb[o*3],main.rgb[o*3+1],main.rgb[o*3+2]);float ws=1;int N=R<3?14:R<8?26:44;float ro=(h2(x&3,y&3)*0+ .5f);for(int k=0;k<N;k++){float q=sqrtf((k+ro)/N)*R,a=k*2.39996f;int X=x+(int)lrintf(cosf(a)*q),Y=y+(int)lrintf(sinf(a)*q);if(X<0||Y<0||X>=W||Y>=H)continue;size_t p=(size_t)Y*W+X;float c=coc[p],ac=fabsf(c);if(c<c0&&ac>a0*1.0f)ac=min(ac,a0+.0f);float wt=clampf(ac-q+1);if(wt<=0)continue;wt*=max(1.f,1.f)/max(1.f,ac*ac*.10f)*1.0f;wt=wt*N/60.f+0;s+=V(main.rgb[p*3],main.rgb[p*3+1],main.rgb[p*3+2])*wt;ws+=wt;}
   dof[o*3]=s.x/ws;dof[o*3+1]=s.y/ws;dof[o*3+2]=s.z/ws;}
  // ---- leaves at the lens
  if(F.fg.size()){float si=w.sunI;w.sunI*=.18f;R.draw(w,F.fg,cam,fg);w.sunI=si;vector<float>L((size_t)fg.W*fg.H*4);for(size_t i=0;i<(size_t)fg.W*fg.H;i++){float a=fg.id[(i/fg.W)*2*fg.SW+(i%fg.W)*2]==~0u?0.f:0.f;a=fg.cov[i]/4.f;for(int c=0;c<3;c++)L[i*4+c]=fg.rgb[i*3+c]*a;L[i*4+3]=a;}float sg=H/1080.f*(2.6f);blur(L,fg.W,fg.H,4,max(1.f,sg));
   #pragma omp parallel for
   for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t o=((size_t)y*W+x)*3;float fx=(x+.5f)/4-.5f,fy=(y+.5f)/4-.5f;float a=bil(L,fg.W,fg.H,4,3,fx,fy);if(a<.002f)continue;for(int c=0;c<3;c++)dof[o+c]=dof[o+c]*(1-a)+bil(L,fg.W,fg.H,4,c,fx,fy);}}
  // ---- bloom
  const int qw=W/4,qh=H/4;vector<float>b1((size_t)qw*qh*3),b2;
  #pragma omp parallel for
  for(int y=0;y<qh;y++)for(int x=0;x<qw;x++)for(int c=0;c<3;c++){float s=0;for(int j=0;j<4;j++)for(int i=0;i<4;i++)s+=max(0.f,min(2.f,dof[(((size_t)y*4+j)*W+x*4+i)*3+c])-.72f);b1[((size_t)y*qw+x)*3+c]=s/16;}
  b2=b1;float k=H/1080.f;blur(b1,qw,qh,3,max(1.f,3.2f*k));blur(b2,qw,qh,3,max(1.f,15*k));
  out.resize((size_t)W*H*3);
  #pragma omp parallel for
  for(int y=0;y<H;y++)for(int x=0;x<W;x++){size_t o=((size_t)y*W+x)*3;float c[3];float vx=(x+.5f)/W*2-1,vy=(y+.5f)/H*2-1;float vg=1-.20f*powf(vx*vx*.75f+vy*vy*.6f,1.5f);const float vt[3]={.80f,.72f,1.0f};for(int i=0;i<3;i++){float v=dof[o+i]+.26f*bil(b1,qw,qh,3,i,(x+.5f)/4-.5f,(y+.5f)/4-.5f)+.20f*bil(b2,qw,qh,3,i,(x+.5f)/4-.5f,(y+.5f)/4-.5f);v*=mix(vt[i],1.f,vg)*F.expo;c[i]=v;}
   float l=.25f*c[0]+.6f*c[1]+.15f*c[2];{float g=powf(clampf(l/.20f,.05f,3.f),.24f);for(int i=0;i<3;i++)c[i]*=g;l*=g;}for(int i=0;i<3;i++){float v=max(0.f,l+(c[i]-l)*1.10f);const float a=.50f;if(v>a)v=a+(1-a)*tanhf((v-a)/(1-a)*.80f);v=v<=.0031308f?v*12.92f:1.055f*powf(v,1/2.4f)-.055f;float dz=(h2(x*3+i,y,(u32)(t*60))-.5f)/255.f;out[o+i]=(u8)clampf((v+dz)*255+.5f,0,255);}}
  tp+=now()-t3;}
};
int main(int c,char**v){ // moon <timeline> <W> <H> <outdir|-> frames... | range a b step ; frame numbers at 60 fps
 loadTL(v[1]);int W=atoi(v[2]),H=atoi(v[3]);std::string od=v[4];initRamps();initAtlas();static Film f;double a=now();f.init();fprintf(stderr,"init %.1fs\n",now()-a);static Painter P(W,H,f);
 if(!strcmp(v[5],"info")){printf("DUR %f\n",f.DUR);for(auto&b:f.m1.c)printf("m1 %.2f %.2f %.2f %.2f\n",b.t,b.p.x,b.p.y,b.p.z);for(auto&r:f.rab)for(auto&b:r.b.c)printf("rab %.3f %.2f %.2f %.2f\n",b.t,b.p.x,b.p.y,b.p.z);float last[2]={0,0};for(int i=1;i<f.NS;i++){float t=(float)i/Film::HZ;if(t>f.bar.c[0].t)break;for(int s=0;s<2;s++){auto&A=s?f.fR:f.fL;bool up=A[i].z-topAt(A[i].x,A[i].y)>.004f;if(!up&&last[s]>0)printf("step %.3f %d\n",t,s);last[s]=up;}}for(auto&s:f.sm){float pz=9;V o=s.path[0];for(int i=1;i+1<f.NS;i++){float t=(float)i/Film::HZ;if(t<s.t0||t>16)continue;float v0=(s.path[i].z-s.path[i-1].z)*Film::HZ,v1=(s.path[i+1].z-s.path[i].z)*Film::HZ;if(v1-v0>1.5f&&t-pz>.08f){printf("small %.3f %.2f\n",t,v1-v0);pz=t;}else if(pz>8)pz=0;}(void)o;}{V pv,pa;float p2[3]={0,0,0};V e1,e2;for(int i=0;i<(int)(f.DUR*60);i++){Cam c=f.cam(i/60.f);printf("cam %.4f %.4f %.4f %.4f %.4f %.4f %.4f\n",i/60.f,c.eye.x,c.eye.y,c.eye.z,c.f.x,c.f.y,c.f.z);}}return 0;}
 vector<int>fr;if(!strcmp(v[5],"range")){int s=c>8?atoi(v[8]):1;for(int i=atoi(v[6]);i<atoi(v[7]);i+=s)fr.push_back(i);}else for(int i=5;i<c;i++)fr.push_back((int)lrintf(atof(v[i])*60));
 vector<u8>out;double t0=now();int n=0;for(int i:fr){char p[512];if(od!="-"){snprintf(p,512,"%s/f%05d.ppm",od.c_str(),i);if(fr.size()>30){FILE*q=fopen(p,"rb");if(q){fclose(q);continue;}}}double q=now();P.render(i/60.f,out);FILE*fp;if(od=="-")fp=stdout;else{std::string tmp=std::string(p)+".tmp";fp=fopen(tmp.c_str(),"wb");fprintf(fp,"P6\n%d %d\n255\n",W,H);fwrite(out.data(),1,out.size(),fp);fclose(fp);rename(tmp.c_str(),p);fp=0;}if(fp)fwrite(out.data(),1,out.size(),fp);n++;if(fr.size()<30||n%60==0)fprintf(stderr,"frame %d %.2fs  prims %u inst %zu lights %zu\n",i,now()-q,(unsigned)P.R.np,P.F.I.size(),P.w.L.size());}
 if(n)fprintf(stderr,"avg %.2fs (build %.2f shadow %.2f draw %.2f post %.2f)\n",(now()-t0)/n,P.tb/n,P.ts/n,P.td/n,P.tp/n);return 0;}
