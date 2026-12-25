/* Tema otomatis: titik-titik sampel membaca gambar, warnanya dikelompokkan,
   lalu dipasang ke variabel CSS dengan terang-gelap yang dijaga agar teks terbaca. */
window.Theme=(function(){
let job=0;
function hsl(r,g,b){
  r/=255;g/=255;b/=255;
  const x=Math.max(r,g,b),n=Math.min(r,g,b),d=x-n,l=(x+n)/2;
  if(!d)return[0,0,l];
  const s=d/(1-Math.abs(2*l-1));
  const h=x===r?((g-b)/d+6)%6:x===g?(b-r)/d+2:(r-g)/d+4;
  return[h*60,s,l];
}
function rgb(h,s,l){
  const f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1))))};
  return[f(0),f(8),f(4)];
}
const lum=c=>c.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
function pick(data,w,h){
  /* 24 kelompok rona; titik yang pekat, tidak terlalu gelap/terang, dan dekat tengah berbobot lebih */
  const bins=Array.from({length:24},()=>({n:0,score:0,x:0,y:0,s:0}));
  let total=0,colored=0;
  for(let y=1;y<h;y+=2)for(let x=1;x<w;x+=2){
    const i=(y*w+x)*4;if(data[i+3]<128)continue;
    const[H,S,L]=hsl(data[i],data[i+1],data[i+2]);
    total++;
    if(S<.12||L<.08||L>.94)continue;
    colored++;
    const center=1.4-Math.hypot(x/w-.5,y/h-.5);
    const b=bins[Math.floor(H/15)%24],a=H*Math.PI/180;
    b.n++;b.s+=S;b.x+=Math.cos(a);b.y+=Math.sin(a);
    b.score+=S*S*(1-Math.abs(L-.55))*center;
  }
  if(!total||colored/total<.04)return{main:[220,.06],acc:[220,.12]}; /* gambar hitam-putih: netral */
  const info=b=>[(Math.atan2(b.y,b.x)*180/Math.PI+360)%360,b.s/b.n];
  const main=bins.reduce((a,b)=>b.n>a.n?b:a),acc=bins.reduce((a,b)=>b.score>a.score?b:a);
  return{main:info(main),acc:info(acc)};
}
function paint({main,acc}){
  const[bh,bs]=main,[ah,as]=acc,root=document.documentElement.style;
  const s=Math.min(bs,.5),sa=as<.2?as:Math.max(.55,Math.min(as,.9));
  const set=(k,c)=>root.setProperty(k,`rgb(${c})`);
  let l=.64,a=rgb(ah,sa,l);
  while(lum(a)<.3&&l<.85)a=rgb(ah,sa,l+=.02); /* biru/ungu diterangkan agar kontras */
  const bg=rgb(bh,s,.07),surf=rgb(bh,s,.17),txt=rgb(bh,Math.min(s,.35),.93);
  set("--bg",bg);set("--bg2",rgb(bh,s,.11));set("--surf",surf);set("--surf2",rgb(bh,s,.23));set("--chip",rgb(bh,s,.2));
  set("--acc",a);set("--acc2",rgb(ah,sa,Math.min(l+.1,.9)));set("--on-acc",rgb(ah,Math.min(sa,.7),.1));
  set("--txt",txt);set("--mut",rgb(bh,Math.min(s,.3),.72));
  root.setProperty("--bg-rgb",bg.join());root.setProperty("--surf-rgb",surf.join());
  root.setProperty("--txt-rgb",txt.join());root.setProperty("--acc-rgb",a.join());
}
return{from(src){
  const id=++job,img=new Image();
  img.onload=()=>{
    if(id!==job)return;
    try{
      const c=document.createElement("canvas");c.width=c.height=96;
      const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(img,0,0,96,96);
      paint(pick(x.getImageData(0,0,96,96).data,96,96));
    }catch(e){console.error(e)}
  };
  img.src=src;
}};
})();
