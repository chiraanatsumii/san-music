/* ============================================================
   LIQUID GLASS (refraksi asli, tanpa pustaka luar)
   Cara kerja: bentuk kaca dihitung dengan hukum Snell (indeks bias kaca),
   hasilnya dibuat jadi "peta pergeseran" (gambar kecil) yang dipakai filter SVG
   feDisplacementMap lewat backdrop-filter. Hasilnya: isi di belakang kapsul
   benar-benar dibelokkan di tepinya, ditambah kilau tepi (specular).
 
   Didukung: browser Chromium (Chrome, Edge, Brave, Opera, Samsung Internet) di Android/PC.
   Safari dan Firefox belum bisa url() di backdrop-filter, jadi otomatis jatuh ke
   kaca buram biasa (blur + saturasi), tampilan tetap rapi.
 
   MENGATUR dari JS / konsol:
     LiquidGlass.set({refraction:30})            -> semua kaca
     LiquidGlass.set({blur:4}, "mini")           -> hanya bar mini player
     LiquidGlass.set({specular:1}, "pill")       -> hanya kapsul tab
   Atau lewat alamat: ?lg.refraction=30&lg.blur=3          (semua kaca)
                      ?lg.pill.refraction=50               (hanya kapsul tab)
   PANEL GESER: buka alamat dengan ?lg.tune=1 lalu atur dengan slider (lihat PANDUAN-LIQUID-GLASS.md).
   Nama kaca: "pill" (kapsul tab), "mini" (bar mini player), "dock" (bar kontrol laptop).
 
   Parameter:
     blur        buram latar di dalam kaca (px)          0 - 12
     refraction  kekuatan pembelokan di tepi (px)        0 - 60
     bezel       lebar tepi lengkung yang membelokkan (px)
     glass       indeks bias kaca (1 = tanpa bias, 1.5 = kaca biasa, 2 = kuat)
     saturate    kepekatan warna latar                   1 - 3
     brightness  kecerahan latar                         0.8 - 1.4
     specular    kilau tepi                              0 - 1.5
     rim         tebal kilau tepi (px)
     glow        pendar lembut di tepi                    0 - 1.5
     dispersion  dispersi warna / pelangi tipis di tepi   0 - 0.4
     magnify     pembesaran isi di bagian tengah          0 - 0.5
   ============================================================ */
(function(){
const NS="http://www.w3.org/2000/svg";
const defaults={blur:1.2,refraction:20,bezel:20,glass:1.5,saturate:1.7,brightness:1.08,specular:.75,rim:1.6,glow:.6,dispersion:.08,magnify:0};
const targets={
  pill:{label:"Kapsul tab",el:".nav",prop:"pill",cfg:{bezel:11,refraction:22,blur:0,glass:2.5,saturate:2.1,specular:1,rim:.8,glow:.4,dispersion:.02,magnify:.06,brightness:.95},size:()=>matchMedia("(min-width:900px) and (min-height:500px)").matches?{w:60,h:54,r:27}:{w:76,h:62,r:31}},
  mini:{label:"Bar mini player",el:"#mini",prop:"mini",cfg:{bezel:52,refraction:32,blur:0,saturate:1.9,dispersion:.03,magnify:.16,glass:2.5},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:e.offsetHeight/2})},
  player:{label:"Pemutar penuh",el:"#player",prop:"player",cfg:{bezel:52,refraction:32,blur:2.5,saturate:1.9,dispersion:.03,magnify:.16,glass:2.5,brightness:.7},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:0})},
  /* Halaman About Us/Teman cukup memakai kaca buram CSS (tanpa filter SVG penuh layar) agar ringan. */
  friends:{label:"Halaman Teman",el:"#friendsView",prop:"friends",plain:true,cfg:{bezel:52,refraction:32,blur:14,saturate:1.8,dispersion:.03,magnify:.08,glass:2.5,brightness:.7},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:0})},
  dock:{label:"Bar kontrol laptop",el:"#dock",prop:"dock",cfg:{bezel:38,refraction:75,blur:0,saturate:1,specular:.3,dispersion:.08,glass:1.55,brightness:1.16,glow:.3,magnify:.07},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:32})}
};
try{const sv=JSON.parse(localStorage.getItem("lg.cfg2")||"{}");for(const n in sv)if(targets[n])Object.assign(targets[n].cfg,sv[n])}catch(e){}
/* deteksi mesin Chromium (satu-satunya yang menggambar url() di backdrop-filter) */
const ua=navigator.userAgent||"";
const brands=(navigator.userAgentData&&navigator.userAgentData.brands||[]).map(b=>b.brand).join();
const chromium=/Chromium/.test(brands)||(/Chrome\/\d+/.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua));
const q=new URLSearchParams(location.search);
/* spek rendah: RAM <= 4 GB atau CPU <= 4 inti. Paksa untuk tes: ?lg.spec=low / ?lg.spec=high */
const paksaSpek=q.get("lg.spec");
const lowSpec=paksaSpek?paksaSpek==="low":((navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4);
const supported=chromium&&q.get("lg.mode")!=="blur"&&window.CSS&&CSS.supports("backdrop-filter","url(#a)");
 
const svg=document.createElementNS(NS,"svg");
svg.setAttribute("width","0");svg.setAttribute("height","0");svg.setAttribute("aria-hidden","true");
svg.style.cssText="position:absolute;width:0;height:0;pointer-events:none";
const defs=document.createElementNS(NS,"defs");svg.appendChild(defs);document.body.appendChild(svg);
 
/* tabel pembelokan: profil tinggi tepi "squircle" -> kemiringan -> sudut bias (Snell) */
function profile(n){
  const N=256,out=new Float32Array(N+1);let mx=0;
  for(let i=0;i<=N;i++){
    const u=Math.max(i/N,.002),w=1-u,h4=Math.max(1-w**4,1e-6);
    const slope=w**3*h4**-.75,th=Math.atan(slope);
    const d=th-Math.asin(Math.min(1,Math.sin(th)/Math.max(n,1.0001)));
    out[i]=Math.tan(d);if(out[i]>mx)mx=out[i];
  }
  for(let i=0;i<=N;i++)out[i]=mx>0?out[i]/mx:0;
  return out;
}
/* peta pergeseran + peta kilau untuk satu ukuran.
   Hasilnya sama persis dengan perhitungan per piksel semula, tetapi piksel di luar
   pita tepi dan di tengah kaca yang mulus diisi dengan jalan cepat (tidak menghitung
   Snell/hypot/exp untuk semua piksel). needMap=false dipakai saat peramban tidak
   mendukung backdrop-filter url() (hanya peta kilau yang dipakai). */
const LE=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const mapPx=(rv,gv)=>LE?(((255<<24)|(128<<16)|(gv<<8)|rv)>>>0):(((rv<<24)|(gv<<16)|(128<<8)|255)>>>0);
const specPx=al=>LE?((al<<24)|0xFFFFFF):((255<<24)|(255<<16)|(255<<8)|al);
const MAP_EMPTY=mapPx(128,128);
function build(w,h,r,c,needMap){
  const dpr=Math.min(window.devicePixelRatio||1,2),cw=Math.max(1,Math.round(w*dpr)),ch=Math.max(1,Math.round(h*dpr));
  const sp=document.createElement("canvas");
  sp.width=cw;sp.height=ch;
  const sctx=sp.getContext("2d");
  const si=sctx.createImageData(cw,ch),s32=new Uint32Array(si.data.buffer);
  let dm=null,dctx=null,di=null,d32=null;
  if(needMap){
    dm=document.createElement("canvas");
    dm.width=cw;dm.height=ch;
    dctx=dm.getContext("2d");
    di=dctx.createImageData(cw,ch);
    d32=new Uint32Array(di.data.buffer);
    d32.fill(MAP_EMPTY);
  }
  const tab=profile(c.glass),bezel=Math.max(1,Math.min(c.bezel,Math.min(w,h)/2)),rr=Math.min(r,Math.min(w,h)/2);
  const hw=w/2,hh=h/2,iw=hw-rr,ih=hh-rr,mag=c.magnify||0;
  const Lx=-.55,Ly=-.83,litX=Math.abs(Lx),litY=Math.abs(Ly);
  const maxRim=Math.max(.2,c.rim),glowWidth=bezel*.55;
  const cutoff=(amp,k)=>amp>0?k*Math.log(amp/0.0005):0;
  const specCut=Math.max(cutoff(c.specular,maxRim),cutoff(.25*c.glow,glowWidth))+.5;
  const alphaOf=(d0,lit)=>{
    if(d0>specCut)return 0;
    const a=Math.exp(-d0/maxRim)*(.22+.78*lit*lit)*c.specular+Math.exp(-d0/glowWidth)*(.05+.2*lit*lit)*c.glow;
    return Math.round(Math.min(1,a)*255);
  };
  /* nilai per kolom / per baris: hanya bergantung pada x atau y */
  const xs=new Float64Array(cw),qxs=new Float64Array(cw),rCol=new Uint8Array(cw),colSpec=new Uint8Array(cw);
  for(let px=0;px<cw;px++){
    const x=(px+.5)/dpr-hw,qx=Math.abs(x)-iw;
    xs[px]=x;qxs[px]=qx;
    rCol[px]=Math.round(127.5+127.5*(-x/hw*mag));
    colSpec[px]=qx<=0?alphaOf(rr-qx,litX):0;
  }
  /* saat magnify sangat besar, pembatasan panjang vektor tetap dihitung per piksel */
  const magClamp=mag*Math.SQRT2>1;
  for(let py=0;py<ch;py++){
    const y=(py+.5)/dpr-hh,qy=Math.abs(y)-ih;
    const gVal=Math.round(127.5+127.5*(-y/hh*mag));
    const rowBits=LE?(((255<<24)|(128<<16)|(gVal<<8))>>>0):0;
    const rowBase=py*cw;
    const rowSpec=qy<=0?alphaOf(rr-qy,litY):0;
    for(let px=0;px<cw;px++){
      const qx=qxs[px],k=rowBase+px;
      if(qx<=0&&qy<=0){
        /* bagian tengah: jarak ke tepi lurus = rr - max(qx,qy) */
        const dist=rr-(qx>qy?qx:qy);
        if(needMap){
          if(dist>=bezel){
            if(!magClamp)d32[k]=LE?(rowBits|rCol[px]):mapPx(rCol[px],gVal);
            else{
              let vx=-xs[px]/hw*mag,vy=-y/hh*mag;
              const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}
              d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
            }
          }else{
            let nx,ny;
            if(qx>qy){nx=Math.sign(xs[px]||1);ny=0}else{nx=0;ny=Math.sign(y||1)}
            const m=tab[Math.min(256,Math.round(dist/bezel*256))];
            let vx=-nx*m-xs[px]/hw*mag,vy=-ny*m-y/hh*mag;
            if(mag){const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}}
            d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
          }
        }
        s32[k]=specPx(qx>qy?colSpec[px]:rowSpec);
        continue;
      }
      /* sudut kaca / luar kaca */
      const ox=qx>0?qx:0,oy=qy>0?qy:0,out=Math.hypot(ox,oy);
      const sdf=out+Math.min(qx>qy?qx:qy,0)-rr,dist=-sdf;
      if(dist<-.5)continue;
      const nx=ox/out*Math.sign(xs[px]||1),ny=oy/out*Math.sign(y||1);
      if(needMap&&dist>=0){
        if(dist>=bezel){
          if(!magClamp)d32[k]=LE?(rowBits|rCol[px]):mapPx(rCol[px],gVal);
          else{
            let vx=-xs[px]/hw*mag,vy=-y/hh*mag;
            const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}
            d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
          }
        }else{
          const m=tab[Math.min(256,Math.round(dist/bezel*256))];
          let vx=-nx*m-xs[px]/hw*mag,vy=-ny*m-y/hh*mag;
          if(mag){const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}}
          d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
        }
      }
      /* kilau tepi: tipis di pinggir, lebih terang searah cahaya */
      const lit=Math.abs(nx*Lx+ny*Ly),al=alphaOf(dist>0?dist:0,lit);
      s32[k]=specPx(al);
    }
  }
  if(needMap)dctx.putImageData(di,0,0);
  sctx.putImageData(si,0,0);
  return{map:needMap?dm.toDataURL("image/png"):"",spec:sp.toDataURL("image/png")};
}
function el(n,a){const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);return e}
 
/* kaca yang sedang tidak terlihat (pemutar penuh, halaman teman, bar laptop saat
   papan lirik tertutup) tidak dihitung sampai benar-benar dibuka. */
const visible={
  pill:()=>true,
  mini:()=>true,
  player:()=>{const e=document.querySelector("#player");return !!e&&e.classList.contains("open")},
  friends:()=>{const e=document.querySelector("#friendsView");return !!e&&e.classList.contains("on")},
  dock:()=>{const e=document.querySelector("#player");return !!e&&e.classList.contains("open")&&e.classList.contains("lyr-open")}
};
const built=new Map(),applied={};
function apply(name){
  if(name==="player"&&lowSpec)return; /* latar pemutar cukup blur CSS */
  const t=targets[name];if(visible[name]&&!visible[name]())return;
  const host=document.querySelector(t.el);if(!host)return;
  const s=t.size(host);if(!(s.w>2&&s.h>2))return;
  const c=Object.assign({},defaults,t.cfg),id="lg-"+name;
  const needMap=supported&&!t.plain;
  const key=`${needMap?1:0}|${s.w}|${s.h}|${s.r}|${JSON.stringify(c)}`;
  if(applied[name]===key)return;
  let out=built.get(key);
  if(!out){
    out=build(s.w,s.h,s.r,c,needMap);
    if(built.size>=12)built.delete(built.keys().next().value);
    built.set(key,out);
  }
  applied[name]=key;
  host.style.setProperty("--lg-spec-"+t.prop,`url("${out.spec}")`);
  let bf;
  if(needMap){
    let f=document.getElementById(id);if(f)f.remove();
    f=el("filter",{id,"color-interpolation-filters":"sRGB"});
    f.appendChild(el("feGaussianBlur",{in:"SourceGraphic",stdDeviation:c.blur,edgeMode:"duplicate",result:"bl"}));
    f.appendChild(el("feImage",{href:out.map,x:0,y:0,width:s.w,height:s.h,preserveAspectRatio:"none",result:"map"}));
    const sc=c.refraction*2,dp=c.dispersion||0;
    if(dp>0){
      /* dispersi warna: merah, hijau, biru dibelokkan sedikit berbeda (pelangi tipis di tepi) */
      [["R",1+dp,"1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],["G",1,"0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],["B",1-dp,"0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]].forEach(([ch,m,mat])=>{
        f.appendChild(el("feDisplacementMap",{in:"bl",in2:"map",scale:sc*m,xChannelSelector:"R",yChannelSelector:"G",result:"d"+ch}));
        f.appendChild(el("feColorMatrix",{in:"d"+ch,type:"matrix",values:mat,result:"c"+ch}));
      });
      f.appendChild(el("feBlend",{in:"cR",in2:"cG",mode:"screen",result:"rg"}));
      f.appendChild(el("feBlend",{in:"rg",in2:"cB",mode:"screen",result:"disp"}));
    }else f.appendChild(el("feDisplacementMap",{in:"bl",in2:"map",scale:sc,xChannelSelector:"R",yChannelSelector:"G",result:"disp"}));
    f.appendChild(el("feColorMatrix",{in:"disp",type:"saturate",values:c.saturate,result:"sat"}));
    const ct=el("feComponentTransfer",{in:"sat"});
    ["R","G","B"].forEach(ch=>ct.appendChild(el("feFunc"+ch,{type:"linear",slope:c.brightness})));
    f.appendChild(ct);defs.appendChild(f);
    bf=`url(#${id})`;
  }else bf=`blur(${Math.max(c.blur,6)}px) saturate(${c.saturate}) brightness(${c.brightness})`;
  host.style.setProperty("--lg-bf-"+t.prop,bf);
}
let timer=0;
function applyVisible(){Object.keys(targets).forEach(apply)}
function refresh(){clearTimeout(timer);timer=setTimeout(applyVisible,30)}
 
/* nilai dari alamat: ?lg.refraction=30 */
q.forEach((v,k)=>{
  if(!k.startsWith("lg.")||k==="lg.mode"||k==="lg.tune"||k==="lg.spec")return;
  const n=parseFloat(v),p=k.slice(3).split(".");if(isNaN(n))return;
  if(p.length===2&&targets[p[0]])targets[p[0]].cfg[p[1]]=n;else defaults[p[0]]=n;
});
 
/* PANEL PENGATUR: buka dengan ?lg.tune=1 di alamat, atau LiquidGlass.tune() */
const PARAMS=[["blur","Buram latar",0,12,.1],["refraction","Refraksi (kekuatan bias)",0,80,1],["bezel","Lebar tepi lengkung",4,60,1],["glass","Indeks bias kaca",1,2.5,.05],["saturate","Saturasi warna",.5,3,.05],["brightness","Kecerahan",.6,1.6,.02],["specular","Kilau tepi",0,1.5,.05],["rim","Tebal kilau (px)",.4,6,.1],["glow","Pendar tepi",0,1.5,.05],["dispersion","Dispersi warna (pelangi)",0,.4,.01],["magnify","Pembesaran tengah",0,.5,.01]];
function tune(){
  if(document.getElementById("lg-tune"))return;
  const P=document.createElement("div");P.id="lg-tune";
  P.style.cssText="position:fixed;left:8px;top:8px;width:min(420px,calc(100% - 16px));max-height:60vh;overflow:auto;z-index:99999;background:rgba(20,10,5,.94);color:#fff;font:13px/1.35 system-ui,sans-serif;padding:10px 12px;border-radius:14px;border:1px solid rgba(255,255,255,.22)";
  const names=Object.keys(targets);let cur=names[0];
  P.innerHTML='<div style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><select id="lgT" style="flex:1;font:inherit;padding:6px;border-radius:8px">'+names.map(n=>`<option value="${n}">${targets[n].label}</option>`).join("")+'</select><button id="lgX" style="font:inherit;padding:6px 10px;border-radius:8px">Tutup</button></div><div id="lgS"></div><div style="display:flex;gap:6px;margin-top:8px"><button id="lgC" style="flex:1;font:inherit;padding:8px;border-radius:8px">Salin nilai</button><button id="lgV" style="flex:1;font:inherit;padding:8px;border-radius:8px">Simpan di HP</button><button id="lgR" style="flex:1;font:inherit;padding:8px;border-radius:8px">Reset</button></div><div id="lgM" style="margin-top:6px;opacity:.7;font-size:12px"></div>';
  P.querySelectorAll("button,select").forEach(b=>{b.style.background="rgba(255,255,255,.16)";b.style.color="#fff";b.style.border="1px solid rgba(255,255,255,.25)"});
  document.body.appendChild(P);
  const S=P.querySelector("#lgS"),M=P.querySelector("#lgM");
  function draw(){
    const c=Object.assign({},defaults,targets[cur].cfg);
    S.innerHTML=PARAMS.map(([k,l,a,b,st])=>`<label style="display:block;margin:4px 0">${l}: <b data-v="${k}">${c[k]}</b><input data-k="${k}" type="range" min="${a}" max="${b}" step="${st}" value="${c[k]}" style="width:100%"></label>`).join("");
  }
  S.addEventListener("input",e=>{const k=e.target.dataset.k;if(!k)return;const v=parseFloat(e.target.value);targets[cur].cfg[k]=v;S.querySelector(`[data-v="${k}"]`).textContent=v;refresh()});
  P.querySelector("#lgT").onchange=e=>{cur=e.target.value;draw()};
  P.querySelector("#lgX").onclick=()=>P.remove();
  const all=()=>{const o={};names.forEach(n=>o[n]=targets[n].cfg);return JSON.stringify(o,null,1)};
  P.querySelector("#lgC").onclick=()=>{(navigator.clipboard?navigator.clipboard.writeText(all()):Promise.reject()).then(()=>M.textContent="Nilai disalin.",()=>prompt("Salin nilai ini:",all()))};
  P.querySelector("#lgV").onclick=()=>{try{localStorage.setItem("lg.cfg2",all());M.textContent="Tersimpan di browser ini."}catch(e){M.textContent="Gagal menyimpan."}};
  P.querySelector("#lgR").onclick=()=>{try{localStorage.removeItem("lg.cfg2")}catch(e){}location.reload()};
  draw();
}
window.LiquidGlass={tune,
  supported,defaults,targets,
  set(patch,name){
    if(name){Object.assign(targets[name].cfg,patch)}else{Object.assign(defaults,patch);Object.values(targets).forEach(t=>{for(const k in patch)delete t.cfg[k]})}
    refresh();
  },
  refresh
};
document.documentElement.classList.add(supported?"lg-on":"lg-fallback");
if(lowSpec)document.documentElement.classList.add("lg-low");
if(window.ResizeObserver){const ro=new ResizeObserver(refresh);["#mini","#dock","#player","#friendsView"].forEach(q=>{const m=document.querySelector(q);if(m)ro.observe(m)})}
if(window.MutationObserver){
  const mo=new MutationObserver(applyVisible);
  ["#player","#friendsView"].forEach(sel=>{const m=document.querySelector(sel);if(m)mo.observe(m,{attributes:true,attributeFilter:["class"]})});
}
if(q.get("lg.tune"))tune();
addEventListener("resize",refresh);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(refresh);
applyVisible();
})();/* ============================================================
   LIQUID GLASS (refraksi asli, tanpa pustaka luar)
   Cara kerja: bentuk kaca dihitung dengan hukum Snell (indeks bias kaca),
   hasilnya dibuat jadi "peta pergeseran" (gambar kecil) yang dipakai filter SVG
   feDisplacementMap lewat backdrop-filter. Hasilnya: isi di belakang kapsul
   benar-benar dibelokkan di tepinya, ditambah kilau tepi (specular).
 
   Didukung: browser Chromium (Chrome, Edge, Brave, Opera, Samsung Internet) di Android/PC.
   Safari dan Firefox belum bisa url() di backdrop-filter, jadi otomatis jatuh ke
   kaca buram biasa (blur + saturasi), tampilan tetap rapi.
 
   MENGATUR dari JS / konsol:
     LiquidGlass.set({refraction:30})            -> semua kaca
     LiquidGlass.set({blur:4}, "mini")           -> hanya bar mini player
     LiquidGlass.set({specular:1}, "pill")       -> hanya kapsul tab
   Atau lewat alamat: ?lg.refraction=30&lg.blur=3          (semua kaca)
                      ?lg.pill.refraction=50               (hanya kapsul tab)
   PANEL GESER: buka alamat dengan ?lg.tune=1 lalu atur dengan slider (lihat PANDUAN-LIQUID-GLASS.md).
   Nama kaca: "pill" (kapsul tab), "mini" (bar mini player), "dock" (bar kontrol laptop).
 
   Parameter:
     blur        buram latar di dalam kaca (px)          0 - 12
     refraction  kekuatan pembelokan di tepi (px)        0 - 60
     bezel       lebar tepi lengkung yang membelokkan (px)
     glass       indeks bias kaca (1 = tanpa bias, 1.5 = kaca biasa, 2 = kuat)
     saturate    kepekatan warna latar                   1 - 3
     brightness  kecerahan latar                         0.8 - 1.4
     specular    kilau tepi                              0 - 1.5
     rim         tebal kilau tepi (px)
     glow        pendar lembut di tepi                    0 - 1.5
     dispersion  dispersi warna / pelangi tipis di tepi   0 - 0.4
     magnify     pembesaran isi di bagian tengah          0 - 0.5
   ============================================================ */
(function(){
const NS="http://www.w3.org/2000/svg";
const defaults={blur:1.2,refraction:20,bezel:20,glass:1.5,saturate:1.7,brightness:1.08,specular:.75,rim:1.6,glow:.6,dispersion:.08,magnify:0};
const targets={
  pill:{label:"Kapsul tab",el:".nav",prop:"pill",cfg:{bezel:11,refraction:22,blur:0,glass:2.5,saturate:2.1,specular:1,rim:.8,glow:.4,dispersion:.02,magnify:.06,brightness:.95},size:()=>({w:76,h:62,r:31})},
  mini:{label:"Bar mini player",el:"#mini",prop:"mini",cfg:{bezel:52,refraction:32,blur:0,saturate:1.9,dispersion:.03,magnify:.16,glass:2.5},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:e.offsetHeight/2})},
  player:{label:"Pemutar penuh",el:"#player",prop:"player",cfg:{bezel:52,refraction:32,blur:2.5,saturate:1.9,dispersion:.03,magnify:.16,glass:2.5,brightness:.7},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:0})},
  /* Halaman About Us/Teman cukup memakai kaca buram CSS (tanpa filter SVG penuh layar) agar ringan. */
  friends:{label:"Halaman Teman",el:"#friendsView",prop:"friends",plain:true,cfg:{bezel:52,refraction:32,blur:14,saturate:1.8,dispersion:.03,magnify:.08,glass:2.5,brightness:.7},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:0})},
  dock:{label:"Bar kontrol laptop",el:"#dock",prop:"dock",cfg:{bezel:38,refraction:75,blur:0,saturate:1,specular:.3,dispersion:.08,glass:1.55,brightness:1.16,glow:.3,magnify:.07},size:e=>({w:e.offsetWidth,h:e.offsetHeight,r:32})}
};
try{const sv=JSON.parse(localStorage.getItem("lg.cfg2")||"{}");for(const n in sv)if(targets[n])Object.assign(targets[n].cfg,sv[n])}catch(e){}
/* deteksi mesin Chromium (satu-satunya yang menggambar url() di backdrop-filter) */
const ua=navigator.userAgent||"";
const brands=(navigator.userAgentData&&navigator.userAgentData.brands||[]).map(b=>b.brand).join();
const chromium=/Chromium/.test(brands)||(/Chrome\/\d+/.test(ua)&&!/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua));
const q=new URLSearchParams(location.search);
/* spek rendah: RAM <= 4 GB atau CPU <= 4 inti. Paksa untuk tes: ?lg.spec=low / ?lg.spec=high */
const paksaSpek=q.get("lg.spec");
const lowSpec=paksaSpek?paksaSpek==="low":((navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4);
const supported=chromium&&q.get("lg.mode")!=="blur"&&window.CSS&&CSS.supports("backdrop-filter","url(#a)");
 
const svg=document.createElementNS(NS,"svg");
svg.setAttribute("width","0");svg.setAttribute("height","0");svg.setAttribute("aria-hidden","true");
svg.style.cssText="position:absolute;width:0;height:0;pointer-events:none";
const defs=document.createElementNS(NS,"defs");svg.appendChild(defs);document.body.appendChild(svg);
 
/* tabel pembelokan: profil tinggi tepi "squircle" -> kemiringan -> sudut bias (Snell) */
function profile(n){
  const N=256,out=new Float32Array(N+1);let mx=0;
  for(let i=0;i<=N;i++){
    const u=Math.max(i/N,.002),w=1-u,h4=Math.max(1-w**4,1e-6);
    const slope=w**3*h4**-.75,th=Math.atan(slope);
    const d=th-Math.asin(Math.min(1,Math.sin(th)/Math.max(n,1.0001)));
    out[i]=Math.tan(d);if(out[i]>mx)mx=out[i];
  }
  for(let i=0;i<=N;i++)out[i]=mx>0?out[i]/mx:0;
  return out;
}
/* peta pergeseran + peta kilau untuk satu ukuran.
   Hasilnya sama persis dengan perhitungan per piksel semula, tetapi piksel di luar
   pita tepi dan di tengah kaca yang mulus diisi dengan jalan cepat (tidak menghitung
   Snell/hypot/exp untuk semua piksel). needMap=false dipakai saat peramban tidak
   mendukung backdrop-filter url() (hanya peta kilau yang dipakai). */
const LE=new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
const mapPx=(rv,gv)=>LE?(((255<<24)|(128<<16)|(gv<<8)|rv)>>>0):(((rv<<24)|(gv<<16)|(128<<8)|255)>>>0);
const specPx=al=>LE?((al<<24)|0xFFFFFF):((255<<24)|(255<<16)|(255<<8)|al);
const MAP_EMPTY=mapPx(128,128);
function build(w,h,r,c,needMap){
  const dpr=Math.min(window.devicePixelRatio||1,2),cw=Math.max(1,Math.round(w*dpr)),ch=Math.max(1,Math.round(h*dpr));
  const sp=document.createElement("canvas");
  sp.width=cw;sp.height=ch;
  const sctx=sp.getContext("2d");
  const si=sctx.createImageData(cw,ch),s32=new Uint32Array(si.data.buffer);
  let dm=null,dctx=null,di=null,d32=null;
  if(needMap){
    dm=document.createElement("canvas");
    dm.width=cw;dm.height=ch;
    dctx=dm.getContext("2d");
    di=dctx.createImageData(cw,ch);
    d32=new Uint32Array(di.data.buffer);
    d32.fill(MAP_EMPTY);
  }
  const tab=profile(c.glass),bezel=Math.max(1,Math.min(c.bezel,Math.min(w,h)/2)),rr=Math.min(r,Math.min(w,h)/2);
  const hw=w/2,hh=h/2,iw=hw-rr,ih=hh-rr,mag=c.magnify||0;
  const Lx=-.55,Ly=-.83,litX=Math.abs(Lx),litY=Math.abs(Ly);
  const maxRim=Math.max(.2,c.rim),glowWidth=bezel*.55;
  const cutoff=(amp,k)=>amp>0?k*Math.log(amp/0.0005):0;
  const specCut=Math.max(cutoff(c.specular,maxRim),cutoff(.25*c.glow,glowWidth))+.5;
  const alphaOf=(d0,lit)=>{
    if(d0>specCut)return 0;
    const a=Math.exp(-d0/maxRim)*(.22+.78*lit*lit)*c.specular+Math.exp(-d0/glowWidth)*(.05+.2*lit*lit)*c.glow;
    return Math.round(Math.min(1,a)*255);
  };
  /* nilai per kolom / per baris: hanya bergantung pada x atau y */
  const xs=new Float64Array(cw),qxs=new Float64Array(cw),rCol=new Uint8Array(cw),colSpec=new Uint8Array(cw);
  for(let px=0;px<cw;px++){
    const x=(px+.5)/dpr-hw,qx=Math.abs(x)-iw;
    xs[px]=x;qxs[px]=qx;
    rCol[px]=Math.round(127.5+127.5*(-x/hw*mag));
    colSpec[px]=qx<=0?alphaOf(rr-qx,litX):0;
  }
  /* saat magnify sangat besar, pembatasan panjang vektor tetap dihitung per piksel */
  const magClamp=mag*Math.SQRT2>1;
  for(let py=0;py<ch;py++){
    const y=(py+.5)/dpr-hh,qy=Math.abs(y)-ih;
    const gVal=Math.round(127.5+127.5*(-y/hh*mag));
    const rowBits=LE?(((255<<24)|(128<<16)|(gVal<<8))>>>0):0;
    const rowBase=py*cw;
    const rowSpec=qy<=0?alphaOf(rr-qy,litY):0;
    for(let px=0;px<cw;px++){
      const qx=qxs[px],k=rowBase+px;
      if(qx<=0&&qy<=0){
        /* bagian tengah: jarak ke tepi lurus = rr - max(qx,qy) */
        const dist=rr-(qx>qy?qx:qy);
        if(needMap){
          if(dist>=bezel){
            if(!magClamp)d32[k]=LE?(rowBits|rCol[px]):mapPx(rCol[px],gVal);
            else{
              let vx=-xs[px]/hw*mag,vy=-y/hh*mag;
              const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}
              d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
            }
          }else{
            let nx,ny;
            if(qx>qy){nx=Math.sign(xs[px]||1);ny=0}else{nx=0;ny=Math.sign(y||1)}
            const m=tab[Math.min(256,Math.round(dist/bezel*256))];
            let vx=-nx*m-xs[px]/hw*mag,vy=-ny*m-y/hh*mag;
            if(mag){const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}}
            d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
          }
        }
        s32[k]=specPx(qx>qy?colSpec[px]:rowSpec);
        continue;
      }
      /* sudut kaca / luar kaca */
      const ox=qx>0?qx:0,oy=qy>0?qy:0,out=Math.hypot(ox,oy);
      const sdf=out+Math.min(qx>qy?qx:qy,0)-rr,dist=-sdf;
      if(dist<-.5)continue;
      const nx=ox/out*Math.sign(xs[px]||1),ny=oy/out*Math.sign(y||1);
      if(needMap&&dist>=0){
        if(dist>=bezel){
          if(!magClamp)d32[k]=LE?(rowBits|rCol[px]):mapPx(rCol[px],gVal);
          else{
            let vx=-xs[px]/hw*mag,vy=-y/hh*mag;
            const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}
            d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
          }
        }else{
          const m=tab[Math.min(256,Math.round(dist/bezel*256))];
          let vx=-nx*m-xs[px]/hw*mag,vy=-ny*m-y/hh*mag;
          if(mag){const l=Math.hypot(vx,vy);if(l>1){vx/=l;vy/=l}}
          d32[k]=mapPx(Math.round(127.5+127.5*vx),Math.round(127.5+127.5*vy));
        }
      }
      /* kilau tepi: tipis di pinggir, lebih terang searah cahaya */
      const lit=Math.abs(nx*Lx+ny*Ly),al=alphaOf(dist>0?dist:0,lit);
      s32[k]=specPx(al);
    }
  }
  if(needMap)dctx.putImageData(di,0,0);
  sctx.putImageData(si,0,0);
  return{map:needMap?dm.toDataURL("image/png"):"",spec:sp.toDataURL("image/png")};
}
function el(n,a){const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);return e}
 
/* kaca yang sedang tidak terlihat (pemutar penuh, halaman teman, bar laptop saat
   papan lirik tertutup) tidak dihitung sampai benar-benar dibuka. */
const visible={
  pill:()=>true,
  mini:()=>true,
  player:()=>{const e=document.querySelector("#player");return !!e&&e.classList.contains("open")},
  friends:()=>{const e=document.querySelector("#friendsView");return !!e&&e.classList.contains("on")},
  dock:()=>{const e=document.querySelector("#player");return !!e&&e.classList.contains("open")&&e.classList.contains("lyr-open")}
};
const built=new Map(),applied={};
function apply(name){
  if(name==="player"&&lowSpec)return; /* latar pemutar cukup blur CSS */
  const t=targets[name];if(visible[name]&&!visible[name]())return;
  const host=document.querySelector(t.el);if(!host)return;
  const s=t.size(host);if(!(s.w>2&&s.h>2))return;
  const c=Object.assign({},defaults,t.cfg),id="lg-"+name;
  const needMap=supported&&!t.plain;
  const key=`${needMap?1:0}|${s.w}|${s.h}|${s.r}|${JSON.stringify(c)}`;
  if(applied[name]===key)return;
  let out=built.get(key);
  if(!out){
    out=build(s.w,s.h,s.r,c,needMap);
    if(built.size>=12)built.delete(built.keys().next().value);
    built.set(key,out);
  }
  applied[name]=key;
  host.style.setProperty("--lg-spec-"+t.prop,`url("${out.spec}")`);
  let bf;
  if(needMap){
    let f=document.getElementById(id);if(f)f.remove();
    f=el("filter",{id,"color-interpolation-filters":"sRGB"});
    f.appendChild(el("feGaussianBlur",{in:"SourceGraphic",stdDeviation:c.blur,edgeMode:"duplicate",result:"bl"}));
    f.appendChild(el("feImage",{href:out.map,x:0,y:0,width:s.w,height:s.h,preserveAspectRatio:"none",result:"map"}));
    const sc=c.refraction*2,dp=c.dispersion||0;
    if(dp>0){
      /* dispersi warna: merah, hijau, biru dibelokkan sedikit berbeda (pelangi tipis di tepi) */
      [["R",1+dp,"1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"],["G",1,"0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"],["B",1-dp,"0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"]].forEach(([ch,m,mat])=>{
        f.appendChild(el("feDisplacementMap",{in:"bl",in2:"map",scale:sc*m,xChannelSelector:"R",yChannelSelector:"G",result:"d"+ch}));
        f.appendChild(el("feColorMatrix",{in:"d"+ch,type:"matrix",values:mat,result:"c"+ch}));
      });
      f.appendChild(el("feBlend",{in:"cR",in2:"cG",mode:"screen",result:"rg"}));
      f.appendChild(el("feBlend",{in:"rg",in2:"cB",mode:"screen",result:"disp"}));
    }else f.appendChild(el("feDisplacementMap",{in:"bl",in2:"map",scale:sc,xChannelSelector:"R",yChannelSelector:"G",result:"disp"}));
    f.appendChild(el("feColorMatrix",{in:"disp",type:"saturate",values:c.saturate,result:"sat"}));
    const ct=el("feComponentTransfer",{in:"sat"});
    ["R","G","B"].forEach(ch=>ct.appendChild(el("feFunc"+ch,{type:"linear",slope:c.brightness})));
    f.appendChild(ct);defs.appendChild(f);
    bf=`url(#${id})`;
  }else bf=`blur(${Math.max(c.blur,6)}px) saturate(${c.saturate}) brightness(${c.brightness})`;
  host.style.setProperty("--lg-bf-"+t.prop,bf);
}
let timer=0;
function applyVisible(){Object.keys(targets).forEach(apply)}
function refresh(){clearTimeout(timer);timer=setTimeout(applyVisible,30)}
 
/* nilai dari alamat: ?lg.refraction=30 */
q.forEach((v,k)=>{
  if(!k.startsWith("lg.")||k==="lg.mode"||k==="lg.tune"||k==="lg.spec")return;
  const n=parseFloat(v),p=k.slice(3).split(".");if(isNaN(n))return;
  if(p.length===2&&targets[p[0]])targets[p[0]].cfg[p[1]]=n;else defaults[p[0]]=n;
});
 
/* PANEL PENGATUR: buka dengan ?lg.tune=1 di alamat, atau LiquidGlass.tune() */
const PARAMS=[["blur","Buram latar",0,12,.1],["refraction","Refraksi (kekuatan bias)",0,80,1],["bezel","Lebar tepi lengkung",4,60,1],["glass","Indeks bias kaca",1,2.5,.05],["saturate","Saturasi warna",.5,3,.05],["brightness","Kecerahan",.6,1.6,.02],["specular","Kilau tepi",0,1.5,.05],["rim","Tebal kilau (px)",.4,6,.1],["glow","Pendar tepi",0,1.5,.05],["dispersion","Dispersi warna (pelangi)",0,.4,.01],["magnify","Pembesaran tengah",0,.5,.01]];
function tune(){
  if(document.getElementById("lg-tune"))return;
  const P=document.createElement("div");P.id="lg-tune";
  P.style.cssText="position:fixed;left:8px;top:8px;width:min(420px,calc(100% - 16px));max-height:60vh;overflow:auto;z-index:99999;background:rgba(20,10,5,.94);color:#fff;font:13px/1.35 system-ui,sans-serif;padding:10px 12px;border-radius:14px;border:1px solid rgba(255,255,255,.22)";
  const names=Object.keys(targets);let cur=names[0];
  P.innerHTML='<div style="display:flex;gap:6px;align-items:center;margin-bottom:8px"><select id="lgT" style="flex:1;font:inherit;padding:6px;border-radius:8px">'+names.map(n=>`<option value="${n}">${targets[n].label}</option>`).join("")+'</select><button id="lgX" style="font:inherit;padding:6px 10px;border-radius:8px">Tutup</button></div><div id="lgS"></div><div style="display:flex;gap:6px;margin-top:8px"><button id="lgC" style="flex:1;font:inherit;padding:8px;border-radius:8px">Salin nilai</button><button id="lgV" style="flex:1;font:inherit;padding:8px;border-radius:8px">Simpan di HP</button><button id="lgR" style="flex:1;font:inherit;padding:8px;border-radius:8px">Reset</button></div><div id="lgM" style="margin-top:6px;opacity:.7;font-size:12px"></div>';
  P.querySelectorAll("button,select").forEach(b=>{b.style.background="rgba(255,255,255,.16)";b.style.color="#fff";b.style.border="1px solid rgba(255,255,255,.25)"});
  document.body.appendChild(P);
  const S=P.querySelector("#lgS"),M=P.querySelector("#lgM");
  function draw(){
    const c=Object.assign({},defaults,targets[cur].cfg);
    S.innerHTML=PARAMS.map(([k,l,a,b,st])=>`<label style="display:block;margin:4px 0">${l}: <b data-v="${k}">${c[k]}</b><input data-k="${k}" type="range" min="${a}" max="${b}" step="${st}" value="${c[k]}" style="width:100%"></label>`).join("");
  }
  S.addEventListener("input",e=>{const k=e.target.dataset.k;if(!k)return;const v=parseFloat(e.target.value);targets[cur].cfg[k]=v;S.querySelector(`[data-v="${k}"]`).textContent=v;refresh()});
  P.querySelector("#lgT").onchange=e=>{cur=e.target.value;draw()};
  P.querySelector("#lgX").onclick=()=>P.remove();
  const all=()=>{const o={};names.forEach(n=>o[n]=targets[n].cfg);return JSON.stringify(o,null,1)};
  P.querySelector("#lgC").onclick=()=>{(navigator.clipboard?navigator.clipboard.writeText(all()):Promise.reject()).then(()=>M.textContent="Nilai disalin.",()=>prompt("Salin nilai ini:",all()))};
  P.querySelector("#lgV").onclick=()=>{try{localStorage.setItem("lg.cfg2",all());M.textContent="Tersimpan di browser ini."}catch(e){M.textContent="Gagal menyimpan."}};
  P.querySelector("#lgR").onclick=()=>{try{localStorage.removeItem("lg.cfg2")}catch(e){}location.reload()};
  draw();
}
window.LiquidGlass={tune,
  supported,defaults,targets,
  set(patch,name){
    if(name){Object.assign(targets[name].cfg,patch)}else{Object.assign(defaults,patch);Object.values(targets).forEach(t=>{for(const k in patch)delete t.cfg[k]})}
    refresh();
  },
  refresh
};
document.documentElement.classList.add(supported?"lg-on":"lg-fallback");
if(lowSpec)document.documentElement.classList.add("lg-low");
if(window.ResizeObserver){const ro=new ResizeObserver(refresh);["#mini","#dock","#player","#friendsView"].forEach(q=>{const m=document.querySelector(q);if(m)ro.observe(m)})}
if(window.MutationObserver){
  const mo=new MutationObserver(applyVisible);
  ["#player","#friendsView"].forEach(sel=>{const m=document.querySelector(sel);if(m)mo.observe(m,{attributes:true,attributeFilter:["class"]})});
}
if(q.get("lg.tune"))tune();
addEventListener("resize",refresh);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(refresh);
applyVisible();
})();
 
