/* Relevo automático para mapas desenhados.
   Separa o que é TEXTO/ÍCONE (nomes, marcadores) do que é TERRENO, para que os nomes
   fiquem planos e não deformem. Tudo roda no navegador, sem servidor.
   window.gerarRelevo(img) -> {alt:canvas, nrm:canvas, txt:proporção de texto} */
(()=>{
function boxBlur(src,w,h,r){const out=new Float32Array(w*h),tmp=new Float32Array(w*h);
 for(let y=0;y<h;y++){let s=0;const o=y*w;for(let x=-r;x<=r;x++)s+=src[o+Math.min(w-1,Math.max(0,x))];for(let x=0;x<w;x++){tmp[o+x]=s/(2*r+1);s+=src[o+Math.min(w-1,x+r+1)]-src[o+Math.max(0,x-r)]}}
 for(let x=0;x<w;x++){let s=0;for(let y=-r;y<=r;y++)s+=tmp[Math.min(h-1,Math.max(0,y))*w+x];for(let y=0;y<h;y++){out[y*w+x]=s/(2*r+1);s+=tmp[Math.min(h-1,y+r+1)*w+x]-tmp[Math.max(0,y-r)*w+x]}}
 return out}
const gauss=(a,w,h,r)=>{let b=a;for(let i=0;i<3;i++)b=boxBlur(b,w,h,Math.max(1,Math.round(r)));return b};
function morph(m,w,h,it,dil){let a=m;for(let k=0;k<it;k++){const b=new Uint8Array(w*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=dil?0:1;for(let dy=-1;dy<=1&&(dil?!v:v);dy++)for(let dx=-1;dx<=1;dx++){const yy=y+dy,xx=x+dx;const q=(yy<0||yy>=h||xx<0||xx>=w)?(dil?0:1):a[yy*w+xx];if(dil&&q){v=1;break}if(!dil&&!q){v=0;break}}b[y*w+x]=v}a=b}return a}
const dilate=(m,w,h,i)=>morph(m,w,h,i,1),erode=(m,w,h,i)=>morph(m,w,h,i,0);
const open=(m,w,h,i)=>dilate(erode(m,w,h,i),w,h,i);
function keepBig(m,w,h,min){const lab=new Int32Array(w*h),st=new Int32Array(w*h),out=new Uint8Array(w*h);let id=0;
 for(let i=0;i<w*h;i++){if(!m[i]||lab[i])continue;id++;let sp=0,n=0;st[sp++]=i;lab[i]=id;const comp=[];
  while(sp){const p=st[--sp];comp.push(p);n++;const x=p%w,y=(p/w)|0;
   if(x>0&&m[p-1]&&!lab[p-1]){lab[p-1]=id;st[sp++]=p-1}if(x<w-1&&m[p+1]&&!lab[p+1]){lab[p+1]=id;st[sp++]=p+1}
   if(y>0&&m[p-w]&&!lab[p-w]){lab[p-w]=id;st[sp++]=p-w}if(y<h-1&&m[p+w]&&!lab[p+w]){lab[p+w]=id;st[sp++]=p+w}}
  if(n>=min)for(const p of comp)out[p]=1}
 return out}
function distT(land,w,h){const D=new Float32Array(w*h),I=1e9;for(let i=0;i<w*h;i++)D[i]=land[i]?I:0;const a=1,b=1.414;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!D[i])continue;let v=D[i];if(x>0)v=Math.min(v,D[i-1]+a);if(y>0){v=Math.min(v,D[i-w]+a);if(x>0)v=Math.min(v,D[i-w-1]+b);if(x<w-1)v=Math.min(v,D[i-w+1]+b)}D[i]=v}
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(!D[i])continue;let v=D[i];if(x<w-1)v=Math.min(v,D[i+1]+a);if(y<h-1){v=Math.min(v,D[i+w]+a);if(x<w-1)v=Math.min(v,D[i+w+1]+b);if(x>0)v=Math.min(v,D[i+w-1]+b)}D[i]=v}
 return D}
function fillMasked(src,mask,w,h,r){const val=new Float32Array(w*h),wt=new Float32Array(w*h);for(let i=0;i<w*h;i++){wt[i]=mask[i]?0:1;val[i]=src[i]*wt[i]}
 let V=gauss(val,w,h,r/2),Wt=gauss(wt,w,h,r/2);const out=src.slice();for(let i=0;i<w*h;i++)if(mask[i])out[i]=Wt[i]>1e-3?V[i]/Wt[i]:src[i];return out}

window.gerarRelevo=function(img){
 const W0=img.naturalWidth||img.width,H0=img.naturalHeight||img.height,sc=Math.min(1,1024/Math.max(W0,H0)),w=Math.round(W0*sc),h=Math.round(H0*sc),N=w*h;
 const k=w/1066;
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);const d=g.getImageData(0,0,w,h).data;
 let R=new Float32Array(N),G=new Float32Array(N),B=new Float32Array(N);
 for(let i=0;i<N;i++){R[i]=d[i*4];G[i]=d[i*4+1];B[i]=d[i*4+2]}
 const M0=new Float32Array(N),S0=new Float32Array(N);for(let i=0;i<N;i++){M0[i]=(R[i]+G[i]+B[i])/3;S0[i]=Math.max(R[i],G[i],B[i])-Math.min(R[i],G[i],B[i])}
 // 1) TEXTO e ÍCONES: traço claro com contorno escuro (ou o contrário)
 const darkN=dilate(M0.map(v=>v<48?1:0),w,h,2),brightN=dilate(M0.map(v=>v>205?1:0),w,h,2);
 const t0=new Uint8Array(N);for(let i=0;i<N;i++){if((M0[i]>200&&S0[i]<50&&darkN[i])||(M0[i]<45&&S0[i]<60&&brightN[i]))t0[i]=1}
 const txt=dilate(t0,w,h,Math.max(2,Math.round(3*k)));
 let tc=0;for(let i=0;i<N;i++)tc+=txt[i];
 // 2) apagar o texto da imagem antes de medir o terreno
 R=fillMasked(R,txt,w,h,10*k+4);G=fillMasked(G,txt,w,h,10*k+4);B=fillMasked(B,txt,w,h,10*k+4);
 const M=new Float32Array(N),S=new Float32Array(N);for(let i=0;i<N;i++){M[i]=(R[i]+G[i]+B[i])/3;S[i]=Math.max(R[i],G[i],B[i])-Math.min(R[i],G[i],B[i])}
 // 3) água x terra
 let water=new Uint8Array(N);for(let i=0;i<N;i++)water[i]=(B[i]>R[i]+12&&M[i]<160&&S[i]<70)?1:0;
 water=keepBig(open(water,w,h,2),w,h,Math.round(400*k*k));
 let land=new Uint8Array(N);for(let i=0;i<N;i++)land[i]=water[i]?0:1;land=keepBig(land,w,h,Math.round(60*k*k));
 // 4) montanhas: claras/neve ou rochosas (claras, pouco saturadas e com textura)
 const r15=Math.max(3,Math.round(7*k)),mm=boxBlur(M,w,h,r15),ms=boxBlur(S,w,h,r15),m2=boxBlur(M.map(v=>v*v),w,h,r15);
 const ls=new Float32Array(N);for(let i=0;i<N;i++)ls[i]=Math.sqrt(Math.max(0,m2[i]-mm[i]*mm[i]));
 const dist=distT(land,w,h);
 let mt=new Uint8Array(N);for(let i=0;i<N;i++){if(!land[i])continue;const snow=mm[i]>150&&ms[i]<60,rock=mm[i]>103&&ms[i]<85&&ls[i]>22&&dist[i]>7*k;mt[i]=(snow||rock)?1:0}
 mt=keepBig(open(mt,w,h,2),w,h,Math.round(250*k*k));
 // 5) altura
 const tex=gauss(ls,w,h,3*k);const mtf=gauss(Float32Array.from(mt),w,h,5*k);
 let H=new Float32Array(N);for(let i=0;i<N;i++){const base=Math.sqrt(Math.min(1,dist[i]/(45*k)))*.28;const m=Math.min(1,mtf[i]*1.5)*(.5+.5*Math.min(1,tex[i]/45));H[i]=land[i]?base+m*.72:0}
 H=gauss(H,w,h,1.6*k);const Hw=gauss(H,w,h,5*k);for(let i=0;i<N;i++)if(!land[i])H[i]=Hw[i]*.25;
 // 6) texto fica PLANO: sob cada nome, a altura vira a média do entorno
 const txtBig=dilate(txt,w,h,Math.max(2,Math.round(4*k)));H=fillMasked(H,txtBig,w,h,16*k+6);H=gauss(H,w,h,1);
 // 7) saídas
 const alt=document.createElement('canvas');alt.width=w;alt.height=h;const ga=alt.getContext('2d');const ia=ga.createImageData(w,h);
 for(let i=0;i<N;i++){const v=Math.max(0,Math.min(255,H[i]*255));ia.data[i*4]=ia.data[i*4+1]=ia.data[i*4+2]=v;ia.data[i*4+3]=255}ga.putImageData(ia,0,0);
 const nrm=document.createElement('canvas');nrm.width=w;nrm.height=h;const gn=nrm.getContext('2d');const inn=gn.createImageData(w,h);const s=7/Math.max(.3,k);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,L=H[y*w+Math.max(0,x-1)],Rr=H[y*w+Math.min(w-1,x+1)],U=H[Math.max(0,y-1)*w+x],D=H[Math.min(h-1,y+1)*w+x];
  let nx=-(Rr-L)*s*2,ny=(D-U)*s*2,nz=1;const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;inn.data[i*4]=(nx*.5+.5)*255;inn.data[i*4+1]=(-ny*.5+.5)*255;inn.data[i*4+2]=(nz*.5+.5)*255;inn.data[i*4+3]=255}
 gn.putImageData(inn,0,0);
 return {alt,nrm,txt:tc/N,w,h}};
})();
