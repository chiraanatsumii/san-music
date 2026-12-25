const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const icon=(n,f)=>`<svg class="i${f?" f":""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const ART=[],IDS=[],DUR=[],SRC=[];
/* =====================================================================
   ENTRY POINT SERVER MUSIK (Python / YouTube Music)
   Isi dengan URL server setelah deploy, tanpa garis miring di akhir.
   Contoh: const YTM_API="https://musik-api.onrender.com";
   Kosongkan ("") jika website ini disajikan oleh server yang sama.
   (Boleh juga lewat <meta name="music-api-base"> di HTML.)
   ===================================================================== */
const YTM_API="";
const APIBASE=String(YTM_API||document.querySelector('meta[name="music-api-base"]')?.content||"").trim().replace(/\/+$/,"");
const streamUrl=id=>`${APIBASE}/api/stream/${encodeURIComponent(id)}`;
const au=new Audio();au.preload="none";
const pal=[["var(--acc2)","var(--acc)"],["var(--acc)","var(--surf2)"],["var(--acc2)","var(--surf)"],["var(--acc)","var(--bg2)"]];
/* kartu/daftar/mini player cukup memakai cover 320px; cover penuh 544px hanya untuk pemutar */
const thumbUrl=u=>String(u||"").replace(/=w\d+-h\d+.*$/,"=w320-h320-l90-rj");
const cover=(i,t)=>ART[i]?`style="background:url('${thumbUrl(ART[i])}') center/cover;color:transparent;text-shadow:none"`:`style="background:linear-gradient(135deg,${pal[i%4][0]},${pal[i%4][1]})"`;
const S=[
 ["(Nice Dream)","Radiohead","17 jt"],["Negoro Angin","Denny Caknan","170 jt"],["Teh Hijau","Tulus","274 jt"],["Dunia Yang Nanti","Raim Laode","162 jt"],
 ["Favorite Girl","Justin Bieber","503 jt"],["Hannah Montana","Rex Orange County","3,2 jt"],["Amnesia","Ajeng Febria","793 rb"],["Shape of My Heart","Backstreet Boys","793 jt"],
 ["Great Expectations","SIENNA SPIRO","115 jt"],["NEGORO ANGIN (Live)","Jeyma Monica","4,5 jt"],["Cinta Dari Seberang","Maulana Ardiansyah","2,1 jt"],["SALAH APA","Dini Kurnia","1,6 jt"],
 ["You All I Need","Radiohead","5,2 jt"],["All I Need","Radiohead","5,2 jt"],["Youre all i need","Noelyn Macahilus","23 x"],["Creep","Radiohead","1,5 M"]
];
const hist=[];let started=false,goingBack=false,noPush=false;
let retry=0,idx=0,playing=false,pos=2,total=233,liked=false,timer=null,shuf=false,rep=false,currentLibDetail=null,playerMode="cover";
const fmt=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
const ini=t=>t.replace(/[^A-Za-z]/g,"").slice(0,2);
const cov=(i,cls="sm")=>`<div class="cv ${cls}" ${cover(i)}>${ini(S[i%S.length][0])}</div>`;
 
/* HOME */
$("#moods").innerHTML=["Senang","Bersantai","Sedih","Mengisi energi","Olahraga"].map(m=>`<span class="chip">${m}</span>`).join("");
const sd=["Yang Terdalam","Jangan Paksa...","galau inggris","Kompilasi Lagu","Sesi Potret","lagu tenang","What If I Call","Rahasia Hati"];
$("#speed").innerHTML=sd.map((n,i)=>`<div class="card" data-p="${i}"><div class="cv" ${cover(i)}>${ini(n)}</div><p>${n}</p></div>`).join("");
const row=i=>{const s=S[i];return `<div class="row" data-p="${i}">${cov(i)}<div class="t"><p>${s[0]}</p><small>${s[1]}${s[2]==="@yt"?" • YouTube":s[2]?" • "+s[2]+" pemutaran":" • Pratinjau 30 detik"}</small></div><span class="dots">${icon("more")}</span></div>`};
$("#mix").innerHTML=[1,2,3,4,5,6].map(row).join("");
const pl=["OBAT NGANTUK","Favorite Indo","indo music","galau inggris","santai","Best of Lagu"];
$("#plist").innerHTML=pl.map((n,i)=>`<div class="card" data-p="${i+3}"><div class="cv" ${cover(i+3)}>${ini(n)}</div><p>${n}</p><small>Komunitas • ${i+2},${i} jt</small></div>`).join("");
$("#trend").innerHTML=[9,10,11,4].map(i=>row(i).replace("pemutaran","ditonton")).join("");
const mk=(a)=>a.map((n,i)=>`<div class="card" data-p="${i+2}"><div class="cv" ${cover(i+1)}>${ini(n)}</div><p>${n}</p><small>Playlist • Various</small></div>`).join("");
$("#gym").innerHTML=mk(["Dance Hits","Hard Rock","Bebaskan","Beast Mode"]);
$("#run").innerHTML=mk(["Running Rock","Running Tracks","Running Metal","Euphoric"]);
 
/* PLAYER */
function updatePrev(){
  const has=hist.length>0;
  ["#pPrev","#mPrev"].forEach(q=>{const b=$(q);b.classList.toggle("off",!has);b.disabled=!has;b.tabIndex=has?0:-1;b.setAttribute("aria-hidden",String(!has))})
}
function load(i){
  const prevIdx=idx,nextIdx=((i%S.length)+S.length)%S.length;
  if(started&&!goingBack&&!noPush&&nextIdx!==prevIdx){hist.push(prevIdx);if(hist.length>100)hist.shift()}
  noPush=false;updatePrev();
  idx=nextIdx;const s=S[idx];pos=0;liked=likedTracks.some(track=>track.key===trackKey(idx));
  retry=0;if(yt(idx)){total=DUR[idx]||233;au.src=audioSrc(idx)}else{au.removeAttribute("src");total=233}
  $("#mCv").outerHTML=`<div class="cv" id="mCv" ${cover(idx)}>${ini(s[0])}</div>`;
  $("#mT").textContent=s[0];$("#mA").textContent=s[1];$("#pT").textContent=s[0];$("#pA").textContent=s[1];
  const A=ART[idx];$("#art").innerHTML=A?"":(idx===0?`<em>RADIOHEAD<small>the bends</small></em>`:ini(s[0]));
  $("#art").style.background=A?`url('${A}') center/cover`:(idx===0?"":`linear-gradient(135deg,${pal[idx%4][0]},${pal[idx%4][1]})`);
  $("#shCv").outerHTML=`<div class="cv sm" id="shCv" ${cover(idx)}>${ini(s[0])}</div>`;
  $("#shT").textContent=s[0];$("#shA").textContent=s[1];$("#shA2").innerHTML=`Lihat artis<br><small style="color:var(--mut)">${s[1]}</small>`;
  updateLikeButton();draw();
  if(lyrOpen)loadLyrics();
}
function updateLikeButton(){
  $("#like").innerHTML=icon("heart",liked);
  $("#like").classList.toggle("liked",liked);
  $("#like").setAttribute("aria-label",liked?"Hapus dari Disukai":"Suka");
}
const ui={fill:$("#fill"),mFill:$("#mFill"),cur:$("#cur"),dur:$("#dur"),pTx:$("#pTx"),track:$("#track"),pPlay:$("#pPlay"),mPlay:$("#mPlay"),pIc:$("#pIc")};
function draw(){
  /* hanya menulis ke DOM bila nilainya berubah (ontimeupdate bisa datang beberapa kali per detik) */
  const pct=(pos/total*100)+"%";
  if(draw.w!==pct){draw.w=pct;ui.fill.style.width=pct;ui.mFill.style.width=pct}
  const cur=fmt(pos),dur=fmt(total);
  if(draw.cur!==cur){draw.cur=cur;ui.cur.textContent=cur}
  if(draw.dur!==dur){draw.dur=dur;ui.dur.textContent=dur}
  /* lingkaran berputar di tombol play selama notifikasi "disiapkan" tampil */
  const busy=playing&&held,state=busy?"busy":playing?"pause":"play";
  if(draw.p!==state){draw.p=state;const ic=busy?'<svg class="i spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".25"/><path class="arc" d="M21 12a9 9 0 0 0-9-9"/></svg>':icon(playing?"pause":"play",1);ui.mPlay.innerHTML=ic;ui.pIc.innerHTML=ic}
  const tx=playing?"Jeda":"Putar";
  if(draw.tx!==tx){draw.tx=tx;ui.pTx.textContent=tx}
  const max=String(Math.round(total)),now=String(Math.round(pos));
  if(draw.max!==max){draw.max=max;ui.track.setAttribute("aria-valuemax",max)}
  if(draw.now!==now){draw.now=now;ui.track.setAttribute("aria-valuenow",now)}
  if(draw.pl!==playing){draw.pl=playing;ui.pPlay.classList.toggle("pl",playing)}
}
function updateModeButtons(){
  $("#coverMode").classList.toggle("active",playerMode==="cover");
  $("#videoMode").classList.toggle("active",playerMode==="video");
  $("#coverMode").setAttribute("aria-pressed",String(playerMode==="cover"));
  $("#videoMode").setAttribute("aria-pressed",String(playerMode==="video"));
}
function tick(){clearInterval(timer);if(playing&&!IDS[idx])timer=setInterval(()=>{pos++;if(pos>=total){rep?pos=0:load(shuf?Math.random()*S.length|0:idx+1)}draw()},1000)}
function aplay(){if(!yt(idx))return;renderStart();au.play().catch(e=>{if(e&&e.name==="AbortError")return;renderStop();playing=false;draw();toast("Lagu gagal diputar. Cek koneksi atau server musik")})}
function toggle(){
  playing=!playing;if(playing)started=true;if(yt(idx)){playing?aplay():(au.pause(),renderStop())}draw();tick()
}
function playTrack(i){
  load(i);started=true;playing=true;aplay();draw();tick();taste(i);warmAround(idx)
}
/* mode Video dinonaktifkan: website hanya menampilkan cover + audio */
function setPlayerMode(mode){
  if(mode==="video")toast("Video dinonaktifkan. Hanya cover dan audio.");
  playerMode="cover";updateModeButtons()
}
async function play(i){
  const target=((i%S.length)+S.length)%S.length,track=S[target];if(!track)return;
  if(yt(target)){playTrack(target);return}
  const title=dec(track[0]).trim(),artist=dec(track[1]).trim();
  playing=false;au.pause();draw();tick();
  const doneFind=slowNote("Mencari lagu...",1200);
  try{
    let matches=await ytSearch(`${title} ${artist}`);
    let match=matches.find(video=>videoMatchesTitle(title,video));
    if(!match&&title){
      matches=await ytSearch(title);
      match=matches.find(video=>videoMatchesTitle(title,video));
    }
    if(!match){
      toast("Video lagu ini tidak tersedia di YouTube.");
      return;
    }
    playTrack(addYT(match));
  }catch(error){
    toast(`Gagal mencari video: ${error.message||error}`);
  }finally{doneFind()}
}
$("#mPlay").onclick=e=>{e.stopPropagation();toggle()};$("#pPlay").onclick=toggle;
$("#coverMode").onclick=()=>setPlayerMode("cover");
$("#videoMode").onclick=()=>setPlayerMode("video");
/* "Sebelumnya" hanya ada setelah pindah ke lagu lain; kembali ke lagu yang tadi diputar */
function goBack(){
  if(!hist.length)return;
  const t=hist.pop();goingBack=true;updatePrev();
  Promise.resolve(play(t)).finally(()=>{goingBack=false})
}
const curTime=()=>yt(idx)&&au.getAttribute("src")?au.currentTime:pos;
function skipBy(sec){seekTo(Math.max(0,Math.min(total,curTime()+sec)))}
$("#mPrev").onclick=e=>{e.stopPropagation();goBack()};$("#mNext").onclick=e=>{e.stopPropagation();play(idx+1)};
$("#pPrev").onclick=goBack;$("#pNext").onclick=()=>play(idx+1);
$("#pBack").onclick=()=>skipBy(-10);$("#pFwd").onclick=()=>skipBy(10);
$("#mini").onclick=()=>$("#player").classList.add("open");
$("#mini").onkeydown=e=>{if(e.key==="Enter")$("#player").classList.add("open")};
$("#pClose").onclick=()=>{closeLyrics();$("#player").classList.remove("open")};
/* slider lagu: bisa digeser (drag) maupun diketuk */
const trackEl=$("#track");let scrubbing=false,scrubId=null;
const posFromX=x=>{const r=trackEl.getBoundingClientRect();return Math.max(0,Math.min(total,(x-r.left)/r.width*total))};
function seekTo(t){
  pos=Math.floor(t);
  if(yt(idx)){
    if(au.readyState>0)au.currentTime=t;
    else au.addEventListener("loadedmetadata",()=>{au.currentTime=t},{once:true});
  }
  draw();
}
trackEl.addEventListener("pointerdown",e=>{
  if(scrubbing||(e.pointerType==="mouse"&&e.button!==0))return;
  scrubbing=true;scrubId=e.pointerId;trackEl.setPointerCapture(e.pointerId);trackEl.classList.add("scrub");
  pos=posFromX(e.clientX);draw();e.preventDefault();
});
trackEl.addEventListener("pointermove",e=>{
  if(!scrubbing||e.pointerId!==scrubId)return;
  pos=posFromX(e.clientX);draw();
});
function endScrub(e,commit){
  if(!scrubbing||e.pointerId!==scrubId)return;
  scrubbing=false;scrubId=null;trackEl.classList.remove("scrub");
  if(commit)seekTo(posFromX(e.clientX));
  else{pos=Math.floor(au.currentTime||0);draw()}
}
trackEl.addEventListener("pointerup",e=>endScrub(e,true));
trackEl.addEventListener("pointercancel",e=>endScrub(e,false));
trackEl.addEventListener("keydown",e=>{
  const step=e.key==="ArrowRight"||e.key==="ArrowUp"?5:e.key==="ArrowLeft"||e.key==="ArrowDown"?-5:0;
  if(!step)return;e.preventDefault();seekTo(Math.max(0,Math.min(total,pos+step)));
});
$("#like").onclick=()=>{
  const key=trackKey(idx);
  if(liked){
    likedTracks=likedTracks.filter(track=>track.key!==key);
  }else{
    likedTracks=likedTracks.filter(track=>track.key!==key);
    likedTracks.push({
      key,
      title:dec(S[idx][0]),
      artist:dec(S[idx][1]),
      art:ART[idx]||"",
      id:IDS[idx]||"",
      duration:DUR[idx]||0,
      source:SRC[idx]||""
    });
  }
  liked=!liked;
  saveLikedTracks();
  updateLikeButton();
  libR(true);
  if(currentLibDetail===0&&$("#s-lib").classList.contains("detail"))openLib(0);
  toast(liked?"Ditambahkan ke Disukai":"Dihapus dari Disukai");
};
$("#share").onclick=()=>toast("Tautan disalin");
$("#shufB").onclick=e=>{shuf=!shuf;e.currentTarget.classList.toggle("act",shuf);toast(shuf?"Acak aktif":"Acak mati")};
$("#repB").onclick=e=>{rep=!rep;e.currentTarget.classList.toggle("act",rep);toast(rep?"Ulangi lagu":"Ulang mati")};
$("#moreB").onclick=()=>{$("#sheet").classList.add("open");$("#scrim").classList.add("on")};
$("#scrim").onclick=()=>{$("#sheet").classList.remove("open");$("#scrim").classList.remove("on")};
$("#vol").oninput=e=>{$("#volV").textContent=e.target.value+"%";au.volume=e.target.value/100};
$$("#sheet [data-t]").forEach(b=>b.onclick=()=>{toast(b.dataset.t);$("#scrim").click()});
let tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),1800)}
/* notifikasi status yang bertahan selama proses lama (memakai toast yang sama) */
function toastHold(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt)}
function toastDone(){clearTimeout(tt);$("#toast").classList.remove("on")}
function slowNote(msg,ms){let on=false;const t=setTimeout(()=>{on=true;toastHold(msg)},ms);return()=>{clearTimeout(t);if(on)toastDone()}}
const LIKED_STORAGE_KEY="musik-coklat-liked-tracks";
function trackKey(i){
  if(SRC[i])return `source:${SRC[i]}`;
  return `track:${dec(S[i][0]).trim().toLowerCase()}|${dec(S[i][1]).trim().toLowerCase()}`;
}
let likedTracks=[];
try{
  const saved=JSON.parse(localStorage.getItem(LIKED_STORAGE_KEY)||"[]");
  if(Array.isArray(saved))likedTracks=saved.filter(track=>track&&typeof track.key==="string"&&typeof track.title==="string"&&typeof track.artist==="string");
}catch(error){
  console.error("Gagal membaca lagu Disukai dari penyimpanan lokal.",error);
  toast("Daftar Disukai tidak bisa dibaca dari browser");
}
function saveLikedTracks(){
  try{
    localStorage.setItem(LIKED_STORAGE_KEY,JSON.stringify(likedTracks));
  }catch(error){
    console.error("Gagal menyimpan lagu Disukai.",error);
    toast("Lagu tidak bisa disimpan. Periksa penyimpanan browser");
  }
}
function restoreLikedTrack(track){
  const existing=S.findIndex((_,i)=>trackKey(i)===track.key);
  if(existing>=0)return existing;
  S.push([esc(track.title),esc(track.artist),String(track.source||"").startsWith("yt:")?"@yt":""]);
  ART.push(safeUrl(track.art||""));
  IDS.push(track.id||"");
  DUR.push(Number(track.duration)||0);
  SRC.push(safeUrl(track.source||""));
  return S.length-1;
}
 
/* ===== LIRIK (papan dari bawah, mengikuti alur lagu) ===== */
const lyrEl=$("#lyr"),lyrBody=$("#lyrBody"),lyrBtn=$("#lyrBtn"),lyrGrip=$("#lyrGrip"),LYR_ANCHOR=36,LYR_CACHE=new Map();
/* Penundaan lirik (detik). Baris menyala setelah waktu di file lirik + nilai ini.
   Naikkan jika baris putih masih mendahului suara, turunkan jika terlambat. */
const LYR_DELAY=0.45;
let lyrOpen=false,lyrData=null,lyrKey="",lyrItems=[],lyrEls=[],lyrIdx=-2,lyrHold=0,lyrRaf=0,lyrResync=false;
/* Papan lirik punya 2 ukuran: "half" (normal) dan "full" (hampir penuh).
   HP: tinggi papan, gagang di atas (geser ke atas = penuh, ke bawah = tutup).
   Laptop: lebar papan, gagang di sisi kiri (geser ke kiri = penuh, ke kanan = tutup). */
const playerEl=$("#player"),lyrScrim=$("#lyrScrim"),mqDesk=matchMedia("(min-width:900px)");
let lyrState="closed";
function lyrMetrics(){
  const pr=playerEl.getBoundingClientRect();
  if(mqDesk.matches){
    const half=Math.round(Math.min(620,Math.max(400,pr.width*.42)));
    return{desk:true,total:pr.height,half,full:Math.max(half,Math.round(pr.width-18-80))};
  }
  const c=$(".ctl").getBoundingClientRect(),topHalf=Math.max(0,c.bottom-pr.top+14),topFull=Math.min(topHalf,Math.max(0,Math.min(56,topHalf-80)));
  return{desk:false,total:pr.height,half:pr.height-topHalf,full:pr.height-topFull};
}
/* e = ukuran papan (tinggi di HP, lebar di laptop) */
function setLyrExtent(m,e,cl=0){
  if(m.desk){lyrEl.style.top="";lyrEl.style.width=e+"px";playerEl.style.setProperty("--lw",m.half+"px")}
  else{lyrEl.style.width="";lyrEl.style.top=(m.total-e)+"px"}
  const p=m.full>m.half?Math.max(0,Math.min(1,(e-m.half)/(m.full-m.half))):0;
  lyrScrim.style.opacity=p;lyrScrim.classList.toggle("on",p>0.5);
  /* bar kontrol dan cover (laptop) ikut posisi gagang */
  playerEl.style.setProperty("--hide",Math.max(p,cl));playerEl.style.setProperty("--cl",cl);
}
function setLyrState(state,instant){
  const m=lyrMetrics();lyrState=state;
  if(instant)lyrEl.classList.add("drag");
  setLyrExtent(m,state==="full"?m.full:m.half);
  lyrEl.style.transform="";lyrEl.classList.toggle("full",state==="full");playerEl.classList.toggle("lyr-full",state==="full");
  if(instant){void lyrEl.offsetWidth;lyrEl.classList.remove("drag")}
}
function placeLyrics(){if(lyrOpen)setLyrState(lyrState==="full"?"full":"half",true)}
function lyrTime(){return scrubbing?pos:(yt(idx)&&au.getAttribute("src")?au.currentTime:pos)}
function openLyrics(){
  lyrOpen=true;setLyrState("half",true);playerEl.classList.add("lyr-open");lyrEl.classList.add("open");lyrEl.setAttribute("aria-hidden","false");lyrBtn.setAttribute("aria-expanded","true");
  if(lyrKey!==trackKey(idx))loadLyrics();else syncLyrics(true);
  cancelAnimationFrame(lyrRaf);lyrRaf=requestAnimationFrame(lyrLoop);
}
function closeLyrics(){
  lyrOpen=false;cancelAnimationFrame(lyrRaf);lyrState="closed";
  lyrEl.style.transform="";lyrScrim.style.opacity=0;lyrScrim.classList.remove("on");playerEl.classList.remove("lyr-open");
  lyrEl.classList.remove("open","full");playerEl.classList.remove("lyr-full");playerEl.style.setProperty("--hide",0);playerEl.style.setProperty("--cl",0);lyrEl.setAttribute("aria-hidden","true");lyrBtn.setAttribute("aria-expanded","false");
}
function lyrLoop(){if(!lyrOpen)return;syncLyrics();lyrRaf=requestAnimationFrame(lyrLoop)}
async function loadLyrics(){
  const i=idx,key=trackKey(i);lyrKey=key;lyrData=null;lyrItems=[];lyrEls=[];lyrIdx=-2;
  lyrBody.innerHTML='<p class="lyr-msg">Memuat lirik...</p>';
  let data=LYR_CACHE.get(key);
  if(!data){
    try{
      const q=new URLSearchParams({id:String(SRC[i]||"").replace(/^yt:/,""),title:dec(S[i][0]),artist:dec(S[i][1]),duration:Math.round(DUR[i]||au.duration||0)});
      const r=await fetch(`${APIBASE}/api/lyrics?${q}`);
      if(!r.ok)throw new Error("server "+r.status);
      data=await r.json();LYR_CACHE.set(key,data);
    }catch(error){
      if(lyrKey!==key)return;
      lyrKey="";lyrBody.innerHTML='<p class="lyr-msg">Lirik gagal dimuat. Tutup lalu buka lagi untuk mencoba ulang.</p>';return;
    }
  }
  if(lyrKey!==key)return;
  lyrData=data;renderLyrics();
}
function renderLyrics(){
  const d=lyrData,lines=(d&&d.lines)||[];
  lyrItems=[];lyrEls=[];lyrIdx=-2;
  if(!lines.length){
    lyrBody.innerHTML=`<p class="lyr-msg">${d&&d.instrumental?"Lagu ini instrumental.":"Lirik belum tersedia untuk lagu ini."}</p>`;return;
  }
  const notes=`<div class="ll notes" role="img" aria-label="Bagian instrumental">${icon("music-2")}${icon("music-2")}${icon("music-2")}</div>`;
  let html="";
  if(d.synced){
    lyrItems=lines.map(l=>({t:Number(l.t)||0,text:String(l.text||"").trim()}));
    if(lyrItems[0].text&&lyrItems[0].t>0.5)lyrItems.unshift({t:0,text:""});
    html=lyrItems.map((l,k)=>l.text?`<p class="ll" data-k="${k}">"${esc(l.text)}"</p>`:notes.replace('class="ll notes"',`class="ll notes" data-k="${k}"`)).join("");
  }else{
    html='<p class="lyr-note">Lirik ini belum punya waktu per baris, jadi tidak bergerak otomatis.</p>'+
      lines.map(l=>String(l.text||"").trim()?`<p class="ll plain">"${esc(String(l.text).trim())}"</p>`:'<div class="lyr-gap"></div>').join("");
  }
  lyrBody.innerHTML=html+'<div class="lyr-pad"></div>';
  lyrEls=[...lyrBody.querySelectorAll(".ll[data-k]")];
  lyrBody.scrollTop=0;lyrHold=0;
  syncLyrics(true);
}
function syncLyrics(force){
  if(!lyrData||!lyrData.synced||!lyrItems.length)return;
  const t=lyrTime()-LYR_DELAY;
  let k=-1;
  for(let n=0;n<lyrItems.length;n++){if(lyrItems[n].t<=t)k=n;else break}
  if(k!==lyrIdx||force){
    if(lyrEls[lyrIdx])lyrEls[lyrIdx].classList.remove("on");
    if(lyrEls[k])lyrEls[k].classList.add("on");
    lyrIdx=k;lyrResync=true;
  }
  if(lyrResync&&performance.now()>=lyrHold){
    lyrResync=false;
    const el=lyrEls[Math.max(k,0)];
    if(el)lyrBody.scrollTo({top:Math.max(0,el.offsetTop-LYR_ANCHOR),behavior:force?"auto":"smooth"});
  }
}
/* geser manual: pause ikut-otomatis sebentar, lalu kembali ke baris yang sedang dinyanyikan */
lyrBody.addEventListener("touchstart",()=>{lyrHold=Infinity;lyrResync=true},{passive:true});
["touchend","touchcancel"].forEach(ev=>lyrBody.addEventListener(ev,()=>{lyrHold=performance.now()+3500},{passive:true}));
lyrBody.addEventListener("wheel",()=>{lyrHold=performance.now()+3500;lyrResync=true},{passive:true});
lyrBtn.onclick=()=>lyrOpen?closeLyrics():openLyrics();
/* gagang putih: geser ke bawah (atau ketuk) untuk menutup */
let lyrDrag=null;
lyrGrip.addEventListener("pointerdown",e=>{
  if(lyrDrag||(e.pointerType==="mouse"&&e.button!==0))return;
  const m=lyrMetrics();
  lyrDrag={id:e.pointerId,m,x:e.clientX,y:e.clientY,d:0,t:performance.now(),start:lyrState,e0:lyrState==="full"?m.full:m.half};
  lyrGrip.setPointerCapture(e.pointerId);playerEl.classList.add("dragging");lyrEl.classList.add("drag");lyrScrim.classList.add("drag");
});
lyrGrip.addEventListener("pointermove",e=>{
  const g=lyrDrag;if(!g||e.pointerId!==g.id)return;
  g.d=g.m.desk?e.clientX-g.x:e.clientY-g.y; /* positif = papan mengecil */
  const raw=g.e0-g.d,ext=Math.max(g.m.half,Math.min(g.m.full,raw)),over=Math.max(0,g.m.half-raw);
  setLyrExtent(g.m,ext,over?Math.min(1,over/g.m.half):0);
  lyrEl.style.transform=over?(g.m.desk?`translateX(${over}px)`:`translateY(${over}px)`):"";
  g.over=over;g.max=Math.max(g.max||0,Math.abs(g.d));
});
function endLyrDrag(e,cancelled){
  const g=lyrDrag;if(!g||e.pointerId!==g.id)return;
  lyrDrag=null;playerEl.classList.remove("dragging");lyrEl.classList.remove("drag");lyrScrim.classList.remove("drag");
  const speed=g.d/Math.max(1,performance.now()-g.t),size=g.m.half,over=g.over||0;
  let next=g.start;
  if(cancelled)next=g.start;
  else if((g.max||0)<6)next=g.start==="full"?"half":"close";
  else if(over>0)next=(over>size*0.25||speed>0.6)?"close":"half";
  else if(g.start==="half")next=(-g.d>40||speed<-0.5)?"full":"half";
  else next=(g.d>40||speed>0.5)?"half":"full";
  if(next==="close"){closeLyrics()}else setLyrState(next,false);
}
lyrGrip.addEventListener("pointerup",e=>endLyrDrag(e,false));
lyrGrip.addEventListener("pointercancel",e=>endLyrDrag(e,true));
lyrScrim.addEventListener("click",()=>{if(lyrState==="full")setLyrState("half",false)});
lyrGrip.addEventListener("keydown",e=>{
  const up=e.key==="ArrowUp"||e.key==="ArrowLeft",down=e.key==="ArrowDown"||e.key==="ArrowRight";
  if(up){e.preventDefault();setLyrState("full",false)}
  else if(down){e.preventDefault();lyrState==="full"?setLyrState("half",false):closeLyrics()}
  else if(e.key==="Enter"||e.key===" "){e.preventDefault();lyrState==="full"?setLyrState("half",false):closeLyrics()}
  else if(e.key==="Escape"){e.preventDefault();closeLyrics()}
});
addEventListener("resize",()=>{if(lyrOpen)placeLyrics()});
document.addEventListener("click",e=>{const c=e.target.closest("[data-p]");if(c)play(+c.dataset.p)});
$("#shuffle").onclick=()=>play(Math.random()*S.length|0);
$$(".chip").forEach(c=>c.onclick=()=>{c.parentNode.querySelectorAll(".chip").forEach(x=>x.classList.remove("sel"));c.classList.add("sel")});
 
/* NAV */
function go(n){
  $("#friendsView").classList.remove("on");
  if(n==="home"){
    $("#albumView").classList.remove("on");
    $("#s-lib").classList.remove("detail");
    closeLyrics();
    $("#player").classList.remove("open");
    $("#sheet").classList.remove("open");
    $("#scrim").classList.remove("on");
  }
  $$(".screen").forEach(s=>s.classList.remove("on"));
  $("#s-"+n).classList.add("on");
  $$(".nav button").forEach(b=>{
    const active=b.dataset.go===n;
    b.classList.toggle("on",active);
    if(active)b.setAttribute("aria-current","page");
    else b.removeAttribute("aria-current");
  });
  $(".nav").dataset.active=n;
  if(n==="home"){
    $("#s-home").scrollTop=0;
    $("#albumView").scrollTop=0;
  }
  if(n==="search")renderSearch();
}
function openSection(sourceId,title){
  const source=document.getElementById(sourceId);
  if(!source)return;
  const view=$("#albumView");
  view.replaceChildren();
  const header=document.createElement("div");
  header.className="dhead";
  const back=document.createElement("button");
  back.className="ibtn";
  back.type="button";
  back.setAttribute("aria-label","Kembali ke Beranda");
  back.innerHTML=icon("arrow-left");
  back.onclick=()=>view.classList.remove("on");
  const heading=document.createElement("h1");
  heading.textContent=title;
  header.append(back,heading);
  const items=document.createElement("div");
  items.className="section-items";
  [...source.children].forEach(child=>items.append(child.cloneNode(true)));
  if(!items.children.length){
    const empty=document.createElement("p");
    empty.className="empty";
    empty.textContent="Belum ada konten untuk ditampilkan.";
    items.append(empty);
  }
  view.append(header,items);
  view.classList.add("on");
  view.scrollTop=0;
}
/* isi "About Us": ubah nama, kata-kata, atau foto di sini.
   Foto ada di folder img; kalau "foto" dihapus, dipakai foto profil GitHub. */
const ABOUT=[
  {user:"chiraanatsumii",foto:"img/chira.jpg",text:"stop the coding"},
  {user:"anotheroom1",foto:"img/anotheroom.jpg",text:"ou shi :33:"},
  {user:"sran42435-lgtm",foto:"img/sran.jpg?v=2",link:"https://github.com/deepmindofficial26-jpg",text:"masukan teks"}
];
function aboutSection(){
  const box=document.createElement("div");
  box.className="about";
  box.innerHTML='<h2>About Us</h2><div class="about-grid">'+ABOUT.map(a=>{
    const url=a.link||`https://github.com/${a.user}`,foto=a.foto||`${url}.png?size=300`;
    return `<article class="about-card"><span class="about-foto">${ini(a.user).toUpperCase()}<img src="${foto}" alt="Foto ${a.user}" onerror="this.remove()"></span><h3>${a.user}</h3><p>${a.text}</p><a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a></article>`;
  }).join("")+'</div>';
  return box;
}
function openFriends(){
  const view=$("#friendsView");
  view.replaceChildren();
  const header=document.createElement("div");
  header.className="dhead";
  const back=document.createElement("button");
  back.className="ibtn";
  back.type="button";
  back.setAttribute("aria-label","Kembali");
  back.innerHTML=icon("arrow-left");
  back.onclick=()=>view.classList.remove("on");
  const heading=document.createElement("h1");
  heading.textContent="web untuk kasih kritik dan saran";
  header.append(back,heading);
  const empty=document.createElement("p");
  empty.className="empty";
  const link=document.createElement("a");
  link.href="https://chiraanatsumii.github.io/sanmusicsaran-kritik/";
  link.target="_blank";
  link.rel="noopener noreferrer";
  link.textContent="https://chiraanatsumii.github.io/sanmusicsaran-kritik/";
  empty.append(link);
  view.append(header,empty,aboutSection());
  view.classList.add("on");
  view.scrollTop=0;
}
$$(".friend-trigger").forEach(button=>button.addEventListener("click",openFriends));
$("#s-home").addEventListener("click",e=>{
  const arrow=e.target.closest(".arrow[data-section]");
  if(!arrow)return;
  const title=arrow.closest(".sec").querySelector("h2").textContent;
  openSection(arrow.dataset.section,title);
});
$$(".nav button").forEach(b=>{
  b.addEventListener("click",e=>{
    e.preventDefault();
    e.stopPropagation();
    go(b.dataset.go);
  },true);
});
const navEl=$(".nav"),navTabs=$$(".nav button[data-go]");
let navDrag=null,suppressNavClick=false;
const navSamping=matchMedia("(min-width:900px) and (min-height:500px)"); /* menu di kiri (laptop) */
function positionNavIndicator(e){
  const bounds=navEl.getBoundingClientRect();
  if(navSamping.matches){
    const top=Math.max(0,Math.min(bounds.height-54,e.clientY-bounds.top-27));
    navEl.style.setProperty("--indicator-top",top+"px");
    return;
  }
  const left=Math.max(0,Math.min(bounds.width-76,e.clientX-bounds.left-38));
  navEl.style.setProperty("--indicator-left",left+"px");
}
function nearestNavTab(e){
  const v=navSamping.matches,p=v?e.clientY:e.clientX;
  const jarak=b=>{const r=b.getBoundingClientRect();return Math.abs(p-(v?r.top+r.height/2:r.left+r.width/2))};
  return navTabs.reduce((nearest,button)=>jarak(button)<jarak(nearest)?button:nearest,navTabs[0]);
}
navEl.addEventListener("pointerdown",e=>{
  if(!e.target.closest("button[data-go]"))return;
  navDrag={pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,moved:false};
  navEl.setPointerCapture(e.pointerId);
  e.preventDefault();
  positionNavIndicator(e);
});
navEl.addEventListener("pointermove",e=>{
  if(!navDrag||e.pointerId!==navDrag.pointerId)return;
  if(Math.abs(e.clientX-navDrag.startX)>3||Math.abs(e.clientY-navDrag.startY)>3)navDrag.moved=true;
  positionNavIndicator(e);
});
navEl.addEventListener("pointerup",e=>{
  if(!navDrag||e.pointerId!==navDrag.pointerId)return;
  positionNavIndicator(e);
  const destination=nearestNavTab(e).dataset.go;
  const moved=navDrag.moved;
  navDrag=null;
  navEl.style.removeProperty("--indicator-left");navEl.style.removeProperty("--indicator-top");
  if(moved)suppressNavClick=true;
  go(destination);
  if(moved)setTimeout(()=>{suppressNavClick=false},0);
});
navEl.addEventListener("pointercancel",()=>{
  navDrag=null;
  navEl.style.removeProperty("--indicator-left");navEl.style.removeProperty("--indicator-top");
});
navEl.addEventListener("click",e=>{
  if(!suppressNavClick)return;
  e.preventDefault();
  e.stopImmediatePropagation();
  suppressNavClick=false;
},true);
 
/* SEARCH */
let recent=["you all i need radio head","you all i need"];
function renderSearch(){
  const q=$("#q").value.trim();$("#qx").style.display=q?"":"none";
  if(!q){$("#sBody").innerHTML=`<div class="sec"><h2>Pencarian terbaru</h2><span class="ibtn" style="cursor:pointer" id="clr">${icon("x")}</span></div>`+recent.map(r=>`<div class="hist" data-q="${r}"><span style="color:var(--mut)">${icon("history")}</span><span style="flex:1">${r}</span><span style="color:var(--mut)">${icon("arrow-up-left")}</span></div>`).join("");
   const c=$("#clr");if(c)c.onclick=()=>{recent=[];renderSearch()};return}
  $("#sBody").innerHTML=`<div class="sec"><h2>Saran</h2></div><div class="sug" data-q="${q}"><i>${icon("search")}</i><span>${q}</span><span class="go">${icon("arrow-up-left")}</span></div>`+
   S.filter(s=>(s[0]+s[1]).toLowerCase().includes(q.toLowerCase())).slice(0,3).map(s=>`<div class="sug" data-q="${s[0]}"><i>${icon("music")}</i><span>${s[0]} • ${s[1]}</span></div>`).join("");
}
const esc=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=u=>String(u||"").replace(/['"()<>\s\\]/g,"");
const CH='<div class="chips"><span class="chip sel">YouTube</span></div>';
function results(q){
  if(!q)return;recent=[q,...recent.filter(r=>r!==q)].slice(0,6);
  $("#sBody").innerHTML=CH+'<div class="sk"><i></i><div><b></b><b style="width:60%"></b></div></div>'.repeat(5);
  const done=slowNote("Mencari di YouTube Music...",1500);
  ytSearch(q).then(yv=>{
    done();
    if($("#q").value.trim()!==q)return;
    const yi=yv.map(addYT).filter(i=>i>=0);
    warmIds(yi.slice(0,2).map(i=>SRC[i].slice(3)));
    const sec=(t,a)=>a.length?`<div class="sec"><h2>${t}</h2></div>`+a.map(row).join(""):"";
    $("#sBody").innerHTML=CH+(yi.length?sec("YouTube",yi):`<div class="empty">Tidak ada hasil YouTube untuk ${esc(q)}</div>`);
  }).catch(error=>{done();$("#sBody").innerHTML=CH+`<div class="empty">Pencarian gagal dimuat. ${esc(error.message||error)}</div>`})
}
$("#q").oninput=renderSearch;
$("#q").onkeydown=e=>{if(e.key==="Enter"){e.target.blur();results(e.target.value.trim())}};
$("#qx").onclick=()=>{$("#q").value="";renderSearch();$("#q").focus()};
$("#sBody").onclick=e=>{const ch=e.target.closest(".chip[data-f]");if(ch){const f=ch.dataset.f;$$("#sBody .chip").forEach(x=>x.classList.toggle("sel",x===ch));const L=$("#secLagu"),A=$("#secAlbum");if(L)L.style.display=f==="album"?"none":"";if(A)A.style.display=f==="lagu"?"none":"";return}const h=e.target.closest("[data-q]");if(h){$("#q").value=h.dataset.q;results(h.dataset.q)}};
 
/* LIBRARY */
const lib=[["Disukai","Lagu favorit","linear-gradient(135deg,#ff5a7a,#c2185b)",icon("heart",1),"#7a1233"],["Tercache","Lagu di-cache","linear-gradient(135deg,var(--acc2),var(--acc))",icon("refresh"),"#3a1a08"]];
function libR(grid){
  $("#libGrid").className=grid?"vgrid":"vgrid vlist";$("#libGrid").style.gridTemplateColumns=grid?"":"1fr";
  $("#libGrid").innerHTML=lib.map((l,n)=>`<div class="card" data-l="${n}" tabindex="0"><div class="cv ${grid?"":"sm"}" style="background:${l[2]};color:${l[4]};font-size:${grid?38:22}px;text-shadow:none">${l[3]}</div><div style="min-width:0"><p>${l[0]}</p><small>${n===0?`${likedTracks.length} lagu`:l[1]}</small></div></div>`).join("");
}
libR(true);
const cachedSongs=[7,8,13];
function openLib(n){
  currentLibDetail=n;
  const l=lib[n],ids=(n===0?likedTracks.slice().reverse().map(restoreLikedTrack):cachedSongs).filter(i=>i<S.length);
  $("#libDetail").innerHTML=`<div class="dhead"><button class="ibtn" id="dBack" aria-label="Kembali" style="background:var(--surf)">${icon("arrow-left")}</button><h1>${l[0]}</h1></div>
  <div class="dhero"><div class="cv" style="background:${l[2]};color:${l[4]};text-shadow:none">${l[3]}</div><div><b style="font-weight:500;font-size:18px">${l[0]}</b><br><small>${l[1]} • ${ids.length} lagu</small><br>${ids.length?`<button class="pall" id="pAll">${icon("play",1)}<span>Putar semua</span></button>`:''}</div></div>`+
  (ids.length?ids.map(row).join(""):`<div class="empty">Belum ada lagu di sini.<br>Lagu yang Anda tambahkan akan muncul di halaman ini.</div>`);
  $("#s-lib").classList.add("detail");$("#s-lib").scrollTop=0;
  $("#dBack").onclick=()=>{$("#s-lib").classList.remove("detail");currentLibDetail=null};
  const pa=$("#pAll");if(pa)pa.onclick=()=>play(ids[0]);
}
$("#libGrid").onclick=e=>{const c=e.target.closest("[data-l]");if(c)openLib(+c.dataset.l)};
$("#libGrid").onkeydown=e=>{if(e.key==="Enter"){const c=e.target.closest("[data-l]");if(c)openLib(+c.dataset.l)}};
 
function renderHome(){
  const c=i=>`<div class="card" data-p="${i}">${cov(i,"")}<p>${S[i][0]}</p><small>${S[i][1]}</small></div>`;
  const h=(a,b)=>S.slice(a,b).map((_,k)=>c(a+k)).join("");
  const rows=(a,b)=>S.slice(a,b).map((_,k)=>row(a+k)).join("");
  $("#speed").innerHTML=h(0,8);
  $("#mix").innerHTML=rows(8,14);
  $("#plist").innerHTML=h(14,20);
  $("#trend").innerHTML=rows(20,25);
  $("#gym").innerHTML=h(25,31);$("#run").innerHTML=h(31,37);
}
S.length=ART.length=IDS.length=DUR.length=SRC.length=0;
["#speed","#mix","#plist","#trend","#gym","#run"].forEach(selector=>$(selector).innerHTML="");
$("#albH").style.display=$("#albums").style.display="none";
Promise.resolve().then(loadCharts).catch(error=>toast(`YouTube gagal dimuat: ${error.message||error}`));
/* ===== FILTER MOOD & GENRE ===== */
const MOODS=[["Senang","happy","Upbeat"],["Bersantai","chill","Easygoing"],["Sedih","sad","Melancholy"],["Mengisi energi","energy","Energizing"],["Olahraga","workout","Empowering"],["Romantis","love","Romantic"],["Fokus","focus","Peaceful"],["Pesta","party","Excited"]];
const GENRES=["Pop","Rock","Hip-Hop/Rap","R&B/Soul","Electronic","Jazz","Lo-Fi","Acoustic","Folk","Country","Reggae","Latin","Classical","Blues","Metal","Punk","Alternative","Ambient","Funk","Disco","House","Techno","Trap","Dubstep","Drum & Bass","Soundtrack","World","Devotional","Dancehall","Hyperpop"];
let act=null;
function chipsR(){
  $("#moods").innerHTML=MOODS.map((m,i)=>`<button class="chip${act==="m"+i?" sel":""}" data-f="m${i}">${m[0]}</button>`).join("");
  $("#genres").innerHTML=GENRES.map((g,i)=>`<button class="chip g${act==="g"+i?" sel":""}" data-f="g${i}">${esc(g)}</button>`).join("");
}
function showFilter(label,videos){
  const ids=videos.map(addYT).filter(i=>i>=0);
  $("#filterView").innerHTML=`<div class="sec"><h2>${esc(label)}</h2>${ids.length?`<button class="pall" id="fAll" style="margin:0;height:38px">${icon("play",1)}<span>Putar semua</span></button>`:""}</div>`+
    (ids.length?ids.map(row).join(""):`<div class="empty">Belum ada lagu untuk ${esc(label)}. Coba pilihan lain.</div>`);
  const b=$("#fAll");if(b)b.onclick=()=>play(ids[0]);
}
function applyFilter(f){
  const home=$("#s-home");
  if(act===f){act=null;home.classList.remove("filtered");chipsR();return}
  act=f;chipsR();home.classList.add("filtered");home.scrollTop=0;
  $("#filterView").innerHTML='<div class="sk"><i></i><div><b></b><b style="width:60%"></b></div></div>'.repeat(6);
  const kind=f[0],n=+f.slice(1),my=f;
  let label,term;
  if(kind==="m"){
    const [nm,q]=MOODS[n];label=nm;term=q;
  }else{
    const g=GENRES[n];label=g;term=g;
  }
  const done=slowNote("Memuat lagu...",1500);
  ytSearch(`${term} lagu`).then(videos=>{done();if(act===my)showFilter(label,videos)}).catch(error=>{done();if(act===my)$("#filterView").innerHTML=`<div class="empty">Gagal memuat video. ${esc(error.message||error)}</div>`});
}
$("#moods").onclick=$("#genres").onclick=e=>{const c=e.target.closest("[data-f]");if(c)applyFilter(c.dataset.f)};
chipsR();
Theme.from("img/bg-home.jpg");
/* latar beranda kustom (Tema): pilih foto, otomatis digelapkan + diburamkan lewat CSS */
const BG_KEY="musik-coklat-home-bg";
function applyHomeBg(url){
  const h=$("#hbg");
  if(url)h.style.setProperty("--home-bg",`url("${url}")`);else h.style.removeProperty("--home-bg");
  h.classList.toggle("custom",!!url);
  $("#bgReset").style.display=url?"":"none";
  if(!url)Theme.from("img/bg-home.jpg");
}
function saveHomeBg(url){
  try{url?localStorage.setItem(BG_KEY,url):localStorage.removeItem(BG_KEY)}
  catch(error){console.error(error);if(url)toast("Latar tidak bisa disimpan, penyimpanan browser penuh")}
}
/* pulihkan latar kustom setelah refresh (hilang hanya jika "Atur ulang" ditekan) */
try{
  const savedBg=localStorage.getItem(BG_KEY);
  if(savedBg){applyHomeBg(savedBg);Theme.from(savedBg)}
}catch(error){console.error(error)}
$("#themeBtn").onclick=()=>{if($("#hbg").classList.contains("custom")){applyHomeBg("");saveHomeBg("");toast("Latar dikembalikan")}else $("#bgFile").click()};
$("#bgFile").onchange=e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  const img=new Image(),obj=URL.createObjectURL(file);
  img.onload=()=>{
    const m=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement("canvas");
    c.width=Math.round(img.width*m);c.height=Math.round(img.height*m);
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(obj);
    const data=c.toDataURL("image/jpeg",.8);applyHomeBg(data);Theme.from(data);saveHomeBg(data);toast("Latar beranda diganti");
  };
  img.onerror=()=>{URL.revokeObjectURL(obj);toast("Gambar tidak bisa dibuka")};
  img.src=obj;
};
$("#bgReset").onclick=()=>{applyHomeBg("");saveHomeBg("");toast("Latar dikembalikan")};
$("#homeReset").onclick=()=>{
  act=null;
  $("#s-home").classList.remove("filtered");
  $("#filterView").innerHTML="";
  chipsR();
  $("#s-home").scrollTop=0;
};
 
/* geser dengan mouse (di HP sudah bisa digeser dengan jari) */
let drag=null;
document.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse")return;const el=e.target.closest(".chips,.hscroll");if(el)drag={el,x:e.clientX,l:el.scrollLeft,m:false}});
addEventListener("pointermove",e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>5)drag.m=true;if(drag.m)drag.el.scrollLeft=drag.l-dx});
addEventListener("pointerup",()=>{if(drag&&drag.m)addEventListener("click",ev=>ev.stopPropagation(),{capture:true,once:true});drag=null});
/* selera: catat artis yang sering diputar, lalu rekomendasikan lagu serupa */
function taste(i){try{const a=S[i]&&S[i][1];if(!a)return;const n=new DOMParser().parseFromString(a,"text/html").body.textContent;const h=JSON.parse(localStorage.getItem("taste")||"{}");h[n]=(h[n]||0)+1;localStorage.setItem("taste",JSON.stringify(h))}catch(e){}}
function forYou(){
  let h={};try{h=JSON.parse(localStorage.getItem("taste")||"{}")}catch(e){}
  const top=Object.entries(h).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]);
  const box=$("#forYou");box.innerHTML="";
  top.forEach((name,k)=>{
    const id="fy"+k;
    box.insertAdjacentHTML("beforeend",`<div class="sec"><h2>Karena Anda suka ${esc(name)}</h2></div><div class="hscroll" id="${id}"></div>`);
    ytSearch(name).then(videos=>videos.map(addYT).filter(i=>i>=0)).then(ids=>showIds($("#"+id),ids)).catch(error=>{
      $("#"+id).innerHTML=`<div class="empty">Rekomendasi gagal dimuat. ${esc(error.message||error)}</div>`;
    });
  });
}
/* ===== SUMBER YOUTUBE MUSIC (audio saja lewat server sendiri; tanpa video/iframe) ===== */
const yt=i=>String(SRC[i]||"").startsWith("yt:");
const audioSrc=i=>yt(i)?streamUrl(SRC[i].slice(3)):SRC[i]; // "yt:" juga cocok dengan daftar Disukai lama
const dec=t=>new DOMParser().parseFromString(String(t||""),"text/html").body.textContent;
function addYT(v){if(!v||!v.id)return -1;
  S.push([esc(dec(v.title)),esc(dec(v.artist)),"@yt"]);
  ART.push(safeUrl(v.cover));IDS.push("yt"+v.id);DUR.push(Number(v.duration)||0);SRC.push("yt:"+safeUrl(v.id));return S.length-1}
const ytmGet=(path,params,tries=3)=>{
  if(!APIBASE&&location.protocol==="file:")return Promise.reject(new Error("isi YTM_API di app.js"));
  const url=`${APIBASE}${path}?${new URLSearchParams(params)}`;
  const once=()=>{const c=new AbortController(),to=setTimeout(()=>c.abort(),25000);
    return fetch(url,{signal:c.signal}).then(r=>{if(!r.ok)throw new Error("server "+r.status);return r.json()}).then(j=>j.items||[]).finally(()=>clearTimeout(to))};
  let n=0;const go=()=>once().catch(e=>{if(++n>=tries)throw e;return new Promise(r=>setTimeout(r,800*n)).then(go)});
  return go()};
const ytmSearch=(q,n=20)=>ytmGet("/api/search",{q,limit:n});
const ytmCharts=r=>ytmGet("/api/charts",{region:r});
/* ---- status "sedang disiapkan": muncul bila lagu lama mulai ---- */
let rTimers=[],held=false;
function renderStop(){rTimers.forEach(clearTimeout);rTimers=[];if(held){held=false;toastDone();draw()}}
function renderStart(first="Lagu sedang disiapkan..."){renderStop();
  const say=m=>{held=true;toastHold(m);draw()};
  rTimers=[setTimeout(()=>say(first),1200),setTimeout(()=>say("Masih disiapkan, mohon tunggu..."),7000),setTimeout(()=>say("Server lambat, tetap menunggu..."),18000)]}
/* ---- pemanasan: siapkan link audio lagu berikutnya di server ---- */
const warmIds=list=>{const ids=list.filter(Boolean).slice(0,3);if(ids.length)fetch(`${APIBASE}/api/warm?ids=${ids.join(",")}`).catch(()=>{})};
const warmAround=i=>{if(shuf||!S.length)return;const n=[];for(let k=1;k<=2;k++){const j=(i+k)%S.length;if(yt(j))n.push(SRC[j].slice(3))}warmIds(n)};
/* ---- bangunkan server gratis yang tidur + jaga tetap hidup ---- */
async function wakeServer(){
  if(!APIBASE&&location.protocol==="file:")return false;
  const done=slowNote("Server musik sedang bangun...",2000);let ok=false;
  for(let i=0;i<8&&!ok;i++){
    try{const c=new AbortController(),to=setTimeout(()=>c.abort(),10000);
      const r=await fetch(`${APIBASE}/api/health`,{signal:c.signal,cache:"no-store"});clearTimeout(to);ok=r.ok}
    catch(e){await new Promise(r=>setTimeout(r,3000))}
  }
  done();return ok}
setInterval(()=>{if(!document.hidden)fetch(`${APIBASE}/api/health`,{cache:"no-store"}).catch(()=>{})},4*60*1000);
/* lagu gagal diputar -> coba ulang sekali, lalu lompat ke berikutnya (berhenti setelah 3 gagal beruntun) */
let auFail=0;
au.onplaying=()=>{auFail=0;renderStop()};
au.onwaiting=()=>{if(playing&&!rTimers.length)renderStart("Memuat audio...")};
au.onerror=()=>{if(!au.getAttribute("src"))return;renderStop();
  if(yt(idx)&&retry<1){retry++;const keep=pos;toast("Mencoba ulang...");
    setTimeout(()=>{au.src=audioSrc(idx)+"?r="+Date.now();if(keep>2)au.addEventListener("loadedmetadata",()=>{au.currentTime=keep},{once:true});aplay()},1200);return}
  playing=false;draw();
  if(++auFail>3){toast("Server musik tidak merespons. Cek YTM_API");return}
  toast("Lagu ini tidak bisa diputar, lanjut");setTimeout(()=>{noPush=true;play(idx+1)},1500)};
 
const ytSearch=q=>ytmSearch(q,20);
function videoMatchesTitle(title,video){
  const ignored=new Set(["and","the","for","with","your","from","official","video","audio","lyrics","live","edition"]);
  const words=[...new Set((dec(title).toLowerCase().match(/[a-z0-9]+/g)||[]).filter(word=>word.length>2&&!ignored.has(word)))];
  if(!words.length)return false;
  const candidate=`${dec(video.title||"")} ${dec(video.artist||"")}`.toLowerCase();
  const matches=words.filter(word=>candidate.includes(word)).length;
  return matches>=Math.ceil(words.length*0.6);
}
au.ontimeupdate=()=>{if(scrubbing)return;pos=Math.floor(au.currentTime);if(au.duration&&isFinite(au.duration))total=Math.floor(au.duration);draw()};
au.onended=()=>rep?(au.currentTime=0,aplay()):play(shuf?Math.random()*S.length|0:idx+1);
 
function showIds(el,ids){el.innerHTML=ids.length?ids.map((i,k)=>`<div class="card" data-p="${i}">${cov(i,"")}<p>${k+1}. ${S[i][0]}</p><small>${S[i][1]}</small></div>`).join(""):'<div class="empty" style="padding:10px 18px">Belum bisa dimuat.</div>'}
async function loadCharts(){
  await wakeServer();
  let warned=false;
  const fill=async(el,region)=>{
    try{
      const items=await ytmCharts(region);
      showIds(el,items.map(addYT).filter(i=>i>=0));
    }catch(error){
      if(!warned){warned=true;toast("Server musik belum terhubung: "+(error.message||error))}
      el.innerHTML=`<div class="empty" style="padding:10px 18px">YouTube Music gagal dimuat. ${esc(error.message||error)}</div>`;
    }
  };
  await Promise.all([fill($("#chartId"),"ID"),fill($("#chartUs"),"US")]);
  if(S.length){renderHome();load(0);warmIds([0,1,2].filter(yt).map(i=>SRC[i].slice(3)))}
  forYou();
}
if(S.length)load(0);
 
 const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const icon=(n,f)=>`<svg class="i${f?" f":""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const ART=[],IDS=[],DUR=[],SRC=[];
/* =====================================================================
   ENTRY POINT SERVER MUSIK (Python / YouTube Music)
   Isi dengan URL server setelah deploy, tanpa garis miring di akhir.
   Contoh: const YTM_API="https://musik-api.onrender.com";
   Kosongkan ("") jika website ini disajikan oleh server yang sama.
   (Boleh juga lewat <meta name="music-api-base"> di HTML.)
   ===================================================================== */
const YTM_API="";
const APIBASE=String(YTM_API||document.querySelector('meta[name="music-api-base"]')?.content||"").trim().replace(/\/+$/,"");
const streamUrl=id=>`${APIBASE}/api/stream/${encodeURIComponent(id)}`;
const au=new Audio();au.preload="none";
const pal=[["var(--acc2)","var(--acc)"],["var(--acc)","var(--surf2)"],["var(--acc2)","var(--surf)"],["var(--acc)","var(--bg2)"]];
/* kartu/daftar/mini player cukup memakai cover 320px; cover penuh 544px hanya untuk pemutar */
const thumbUrl=u=>String(u||"").replace(/=w\d+-h\d+.*$/,"=w320-h320-l90-rj");
const cover=(i,t)=>ART[i]?`style="background:url('${thumbUrl(ART[i])}') center/cover;color:transparent;text-shadow:none"`:`style="background:linear-gradient(135deg,${pal[i%4][0]},${pal[i%4][1]})"`;
const S=[
 ["(Nice Dream)","Radiohead","17 jt"],["Negoro Angin","Denny Caknan","170 jt"],["Teh Hijau","Tulus","274 jt"],["Dunia Yang Nanti","Raim Laode","162 jt"],
 ["Favorite Girl","Justin Bieber","503 jt"],["Hannah Montana","Rex Orange County","3,2 jt"],["Amnesia","Ajeng Febria","793 rb"],["Shape of My Heart","Backstreet Boys","793 jt"],
 ["Great Expectations","SIENNA SPIRO","115 jt"],["NEGORO ANGIN (Live)","Jeyma Monica","4,5 jt"],["Cinta Dari Seberang","Maulana Ardiansyah","2,1 jt"],["SALAH APA","Dini Kurnia","1,6 jt"],
 ["You All I Need","Radiohead","5,2 jt"],["All I Need","Radiohead","5,2 jt"],["Youre all i need","Noelyn Macahilus","23 x"],["Creep","Radiohead","1,5 M"]
];
const hist=[];let started=false,goingBack=false,noPush=false;
let retry=0,idx=0,playing=false,pos=2,total=233,liked=false,timer=null,shuf=false,rep=false,currentLibDetail=null,playerMode="cover";
const fmt=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
const ini=t=>t.replace(/[^A-Za-z]/g,"").slice(0,2);
const cov=(i,cls="sm")=>`<div class="cv ${cls}" ${cover(i)}>${ini(S[i%S.length][0])}</div>`;
 
/* HOME */
$("#moods").innerHTML=["Senang","Bersantai","Sedih","Mengisi energi","Olahraga"].map(m=>`<span class="chip">${m}</span>`).join("");
const sd=["Yang Terdalam","Jangan Paksa...","galau inggris","Kompilasi Lagu","Sesi Potret","lagu tenang","What If I Call","Rahasia Hati"];
$("#speed").innerHTML=sd.map((n,i)=>`<div class="card" data-p="${i}"><div class="cv" ${cover(i)}>${ini(n)}</div><p>${n}</p></div>`).join("");
const row=i=>{const s=S[i];return `<div class="row" data-p="${i}">${cov(i)}<div class="t"><p>${s[0]}</p><small>${s[1]}${s[2]==="@yt"?" • YouTube":s[2]?" • "+s[2]+" pemutaran":" • Pratinjau 30 detik"}</small></div><span class="dots">${icon("more")}</span></div>`};
$("#mix").innerHTML=[1,2,3,4,5,6].map(row).join("");
const pl=["OBAT NGANTUK","Favorite Indo","indo music","galau inggris","santai","Best of Lagu"];
$("#plist").innerHTML=pl.map((n,i)=>`<div class="card" data-p="${i+3}"><div class="cv" ${cover(i+3)}>${ini(n)}</div><p>${n}</p><small>Komunitas • ${i+2},${i} jt</small></div>`).join("");
$("#trend").innerHTML=[9,10,11,4].map(i=>row(i).replace("pemutaran","ditonton")).join("");
const mk=(a)=>a.map((n,i)=>`<div class="card" data-p="${i+2}"><div class="cv" ${cover(i+1)}>${ini(n)}</div><p>${n}</p><small>Playlist • Various</small></div>`).join("");
$("#gym").innerHTML=mk(["Dance Hits","Hard Rock","Bebaskan","Beast Mode"]);
$("#run").innerHTML=mk(["Running Rock","Running Tracks","Running Metal","Euphoric"]);
 
/* PLAYER */
function updatePrev(){
  const has=hist.length>0;
  ["#pPrev","#mPrev"].forEach(q=>{const b=$(q);b.classList.toggle("off",!has);b.disabled=!has;b.tabIndex=has?0:-1;b.setAttribute("aria-hidden",String(!has))})
}
function load(i){
  const prevIdx=idx,nextIdx=((i%S.length)+S.length)%S.length;
  if(started&&!goingBack&&!noPush&&nextIdx!==prevIdx){hist.push(prevIdx);if(hist.length>100)hist.shift()}
  noPush=false;updatePrev();
  idx=nextIdx;const s=S[idx];pos=0;liked=likedTracks.some(track=>track.key===trackKey(idx));
  retry=0;if(yt(idx)){total=DUR[idx]||233;au.src=audioSrc(idx)}else{au.removeAttribute("src");total=233}
  $("#mCv").outerHTML=`<div class="cv" id="mCv" ${cover(idx)}>${ini(s[0])}</div>`;
  $("#mT").textContent=s[0];$("#mA").textContent=s[1];$("#pT").textContent=s[0];$("#pA").textContent=s[1];
  const A=ART[idx];$("#art").innerHTML=A?"":(idx===0?`<em>RADIOHEAD<small>the bends</small></em>`:ini(s[0]));
  $("#art").style.background=A?`url('${A}') center/cover`:(idx===0?"":`linear-gradient(135deg,${pal[idx%4][0]},${pal[idx%4][1]})`);
  $("#shCv").outerHTML=`<div class="cv sm" id="shCv" ${cover(idx)}>${ini(s[0])}</div>`;
  $("#shT").textContent=s[0];$("#shA").textContent=s[1];$("#shA2").innerHTML=`Lihat artis<br><small style="color:var(--mut)">${s[1]}</small>`;
  updateLikeButton();draw();
  if(lyrOpen)loadLyrics();
}
function updateLikeButton(){
  $("#like").innerHTML=icon("heart",liked);
  $("#like").classList.toggle("liked",liked);
  $("#like").setAttribute("aria-label",liked?"Hapus dari Disukai":"Suka");
}
const ui={fill:$("#fill"),mFill:$("#mFill"),cur:$("#cur"),dur:$("#dur"),pTx:$("#pTx"),track:$("#track"),pPlay:$("#pPlay"),mPlay:$("#mPlay"),pIc:$("#pIc")};
function draw(){
  /* hanya menulis ke DOM bila nilainya berubah (ontimeupdate bisa datang beberapa kali per detik) */
  const pct=(pos/total*100)+"%";
  if(draw.w!==pct){draw.w=pct;ui.fill.style.width=pct;ui.mFill.style.width=pct}
  const cur=fmt(pos),dur=fmt(total);
  if(draw.cur!==cur){draw.cur=cur;ui.cur.textContent=cur}
  if(draw.dur!==dur){draw.dur=dur;ui.dur.textContent=dur}
  /* lingkaran berputar di tombol play selama notifikasi "disiapkan" tampil */
  const busy=playing&&held,state=busy?"busy":playing?"pause":"play";
  if(draw.p!==state){draw.p=state;const ic=busy?'<svg class="i spin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".25"/><path class="arc" d="M21 12a9 9 0 0 0-9-9"/></svg>':icon(playing?"pause":"play",1);ui.mPlay.innerHTML=ic;ui.pIc.innerHTML=ic}
  const tx=playing?"Jeda":"Putar";
  if(draw.tx!==tx){draw.tx=tx;ui.pTx.textContent=tx}
  const max=String(Math.round(total)),now=String(Math.round(pos));
  if(draw.max!==max){draw.max=max;ui.track.setAttribute("aria-valuemax",max)}
  if(draw.now!==now){draw.now=now;ui.track.setAttribute("aria-valuenow",now)}
  if(draw.pl!==playing){draw.pl=playing;ui.pPlay.classList.toggle("pl",playing)}
}
function updateModeButtons(){
  $("#coverMode").classList.toggle("active",playerMode==="cover");
  $("#videoMode").classList.toggle("active",playerMode==="video");
  $("#coverMode").setAttribute("aria-pressed",String(playerMode==="cover"));
  $("#videoMode").setAttribute("aria-pressed",String(playerMode==="video"));
}
function tick(){clearInterval(timer);if(playing&&!IDS[idx])timer=setInterval(()=>{pos++;if(pos>=total){rep?pos=0:load(shuf?Math.random()*S.length|0:idx+1)}draw()},1000)}
function aplay(){if(!yt(idx))return;renderStart();au.play().catch(e=>{if(e&&e.name==="AbortError")return;renderStop();playing=false;draw();toast("Lagu gagal diputar. Cek koneksi atau server musik")})}
function toggle(){
  playing=!playing;if(playing)started=true;if(yt(idx)){playing?aplay():(au.pause(),renderStop())}draw();tick()
}
function playTrack(i){
  load(i);started=true;playing=true;aplay();draw();tick();taste(i);warmAround(idx)
}
/* mode Video dinonaktifkan: website hanya menampilkan cover + audio */
function setPlayerMode(mode){
  if(mode==="video")toast("Video dinonaktifkan. Hanya cover dan audio.");
  playerMode="cover";updateModeButtons()
}
async function play(i){
  const target=((i%S.length)+S.length)%S.length,track=S[target];if(!track)return;
  if(yt(target)){playTrack(target);return}
  const title=dec(track[0]).trim(),artist=dec(track[1]).trim();
  playing=false;au.pause();draw();tick();
  const doneFind=slowNote("Mencari lagu...",1200);
  try{
    let matches=await ytSearch(`${title} ${artist}`);
    let match=matches.find(video=>videoMatchesTitle(title,video));
    if(!match&&title){
      matches=await ytSearch(title);
      match=matches.find(video=>videoMatchesTitle(title,video));
    }
    if(!match){
      toast("Video lagu ini tidak tersedia di YouTube.");
      return;
    }
    playTrack(addYT(match));
  }catch(error){
    toast(`Gagal mencari video: ${error.message||error}`);
  }finally{doneFind()}
}
$("#mPlay").onclick=e=>{e.stopPropagation();toggle()};$("#pPlay").onclick=toggle;
$("#coverMode").onclick=()=>setPlayerMode("cover");
$("#videoMode").onclick=()=>setPlayerMode("video");
/* "Sebelumnya" hanya ada setelah pindah ke lagu lain; kembali ke lagu yang tadi diputar */
function goBack(){
  if(!hist.length)return;
  const t=hist.pop();goingBack=true;updatePrev();
  Promise.resolve(play(t)).finally(()=>{goingBack=false})
}
const curTime=()=>yt(idx)&&au.getAttribute("src")?au.currentTime:pos;
function skipBy(sec){seekTo(Math.max(0,Math.min(total,curTime()+sec)))}
$("#mPrev").onclick=e=>{e.stopPropagation();goBack()};$("#mNext").onclick=e=>{e.stopPropagation();play(idx+1)};
$("#pPrev").onclick=goBack;$("#pNext").onclick=()=>play(idx+1);
$("#pBack").onclick=()=>skipBy(-10);$("#pFwd").onclick=()=>skipBy(10);
$("#mini").onclick=()=>$("#player").classList.add("open");
$("#mini").onkeydown=e=>{if(e.key==="Enter")$("#player").classList.add("open")};
$("#pClose").onclick=()=>{closeLyrics();$("#player").classList.remove("open")};
/* slider lagu: bisa digeser (drag) maupun diketuk */
const trackEl=$("#track");let scrubbing=false,scrubId=null;
const posFromX=x=>{const r=trackEl.getBoundingClientRect();return Math.max(0,Math.min(total,(x-r.left)/r.width*total))};
function seekTo(t){
  pos=Math.floor(t);
  if(yt(idx)){
    if(au.readyState>0)au.currentTime=t;
    else au.addEventListener("loadedmetadata",()=>{au.currentTime=t},{once:true});
  }
  draw();
}
trackEl.addEventListener("pointerdown",e=>{
  if(scrubbing||(e.pointerType==="mouse"&&e.button!==0))return;
  scrubbing=true;scrubId=e.pointerId;trackEl.setPointerCapture(e.pointerId);trackEl.classList.add("scrub");
  pos=posFromX(e.clientX);draw();e.preventDefault();
});
trackEl.addEventListener("pointermove",e=>{
  if(!scrubbing||e.pointerId!==scrubId)return;
  pos=posFromX(e.clientX);draw();
});
function endScrub(e,commit){
  if(!scrubbing||e.pointerId!==scrubId)return;
  scrubbing=false;scrubId=null;trackEl.classList.remove("scrub");
  if(commit)seekTo(posFromX(e.clientX));
  else{pos=Math.floor(au.currentTime||0);draw()}
}
trackEl.addEventListener("pointerup",e=>endScrub(e,true));
trackEl.addEventListener("pointercancel",e=>endScrub(e,false));
trackEl.addEventListener("keydown",e=>{
  const step=e.key==="ArrowRight"||e.key==="ArrowUp"?5:e.key==="ArrowLeft"||e.key==="ArrowDown"?-5:0;
  if(!step)return;e.preventDefault();seekTo(Math.max(0,Math.min(total,pos+step)));
});
$("#like").onclick=()=>{
  const key=trackKey(idx);
  if(liked){
    likedTracks=likedTracks.filter(track=>track.key!==key);
  }else{
    likedTracks=likedTracks.filter(track=>track.key!==key);
    likedTracks.push({
      key,
      title:dec(S[idx][0]),
      artist:dec(S[idx][1]),
      art:ART[idx]||"",
      id:IDS[idx]||"",
      duration:DUR[idx]||0,
      source:SRC[idx]||""
    });
  }
  liked=!liked;
  saveLikedTracks();
  updateLikeButton();
  libR(true);
  if(currentLibDetail===0&&$("#s-lib").classList.contains("detail"))openLib(0);
  toast(liked?"Ditambahkan ke Disukai":"Dihapus dari Disukai");
};
$("#share").onclick=()=>toast("Tautan disalin");
$("#shufB").onclick=e=>{shuf=!shuf;e.currentTarget.classList.toggle("act",shuf);toast(shuf?"Acak aktif":"Acak mati")};
$("#repB").onclick=e=>{rep=!rep;e.currentTarget.classList.toggle("act",rep);toast(rep?"Ulangi lagu":"Ulang mati")};
$("#moreB").onclick=()=>{$("#sheet").classList.add("open");$("#scrim").classList.add("on")};
$("#scrim").onclick=()=>{$("#sheet").classList.remove("open");$("#scrim").classList.remove("on")};
$("#vol").oninput=e=>{$("#volV").textContent=e.target.value+"%";au.volume=e.target.value/100};
$$("#sheet [data-t]").forEach(b=>b.onclick=()=>{toast(b.dataset.t);$("#scrim").click()});
let tt;function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>t.classList.remove("on"),1800)}
/* notifikasi status yang bertahan selama proses lama (memakai toast yang sama) */
function toastHold(m){const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(tt)}
function toastDone(){clearTimeout(tt);$("#toast").classList.remove("on")}
function slowNote(msg,ms){let on=false;const t=setTimeout(()=>{on=true;toastHold(msg)},ms);return()=>{clearTimeout(t);if(on)toastDone()}}
const LIKED_STORAGE_KEY="musik-coklat-liked-tracks";
function trackKey(i){
  if(SRC[i])return `source:${SRC[i]}`;
  return `track:${dec(S[i][0]).trim().toLowerCase()}|${dec(S[i][1]).trim().toLowerCase()}`;
}
let likedTracks=[];
try{
  const saved=JSON.parse(localStorage.getItem(LIKED_STORAGE_KEY)||"[]");
  if(Array.isArray(saved))likedTracks=saved.filter(track=>track&&typeof track.key==="string"&&typeof track.title==="string"&&typeof track.artist==="string");
}catch(error){
  console.error("Gagal membaca lagu Disukai dari penyimpanan lokal.",error);
  toast("Daftar Disukai tidak bisa dibaca dari browser");
}
function saveLikedTracks(){
  try{
    localStorage.setItem(LIKED_STORAGE_KEY,JSON.stringify(likedTracks));
  }catch(error){
    console.error("Gagal menyimpan lagu Disukai.",error);
    toast("Lagu tidak bisa disimpan. Periksa penyimpanan browser");
  }
}
function restoreLikedTrack(track){
  const existing=S.findIndex((_,i)=>trackKey(i)===track.key);
  if(existing>=0)return existing;
  S.push([esc(track.title),esc(track.artist),String(track.source||"").startsWith("yt:")?"@yt":""]);
  ART.push(safeUrl(track.art||""));
  IDS.push(track.id||"");
  DUR.push(Number(track.duration)||0);
  SRC.push(safeUrl(track.source||""));
  return S.length-1;
}
 
/* ===== LIRIK (papan dari bawah, mengikuti alur lagu) ===== */
const lyrEl=$("#lyr"),lyrBody=$("#lyrBody"),lyrBtn=$("#lyrBtn"),lyrGrip=$("#lyrGrip"),LYR_ANCHOR=36,LYR_CACHE=new Map();
/* Penundaan lirik (detik). Baris menyala setelah waktu di file lirik + nilai ini.
   Naikkan jika baris putih masih mendahului suara, turunkan jika terlambat. */
const LYR_DELAY=0.45;
let lyrOpen=false,lyrData=null,lyrKey="",lyrItems=[],lyrEls=[],lyrIdx=-2,lyrHold=0,lyrRaf=0,lyrResync=false;
/* Papan lirik punya 2 ukuran: "half" (normal) dan "full" (hampir penuh).
   HP: tinggi papan, gagang di atas (geser ke atas = penuh, ke bawah = tutup).
   Laptop: lebar papan, gagang di sisi kiri (geser ke kiri = penuh, ke kanan = tutup). */
const playerEl=$("#player"),lyrScrim=$("#lyrScrim"),mqDesk=matchMedia("(min-width:900px)");
let lyrState="closed";
function lyrMetrics(){
  const pr=playerEl.getBoundingClientRect();
  if(mqDesk.matches){
    const half=Math.round(Math.min(620,Math.max(400,pr.width*.42)));
    return{desk:true,total:pr.height,half,full:Math.max(half,Math.round(pr.width-18-80))};
  }
  const c=$(".ctl").getBoundingClientRect(),topHalf=Math.max(0,c.bottom-pr.top+14),topFull=Math.min(topHalf,Math.max(0,Math.min(56,topHalf-80)));
  return{desk:false,total:pr.height,half:pr.height-topHalf,full:pr.height-topFull};
}
/* e = ukuran papan (tinggi di HP, lebar di laptop) */
function setLyrExtent(m,e,cl=0){
  if(m.desk){lyrEl.style.top="";lyrEl.style.width=e+"px";playerEl.style.setProperty("--lw",m.half+"px")}
  else{lyrEl.style.width="";lyrEl.style.top=(m.total-e)+"px"}
  const p=m.full>m.half?Math.max(0,Math.min(1,(e-m.half)/(m.full-m.half))):0;
  lyrScrim.style.opacity=p;lyrScrim.classList.toggle("on",p>0.5);
  /* bar kontrol dan cover (laptop) ikut posisi gagang */
  playerEl.style.setProperty("--hide",Math.max(p,cl));playerEl.style.setProperty("--cl",cl);
}
function setLyrState(state,instant){
  const m=lyrMetrics();lyrState=state;
  if(instant)lyrEl.classList.add("drag");
  setLyrExtent(m,state==="full"?m.full:m.half);
  lyrEl.style.transform="";lyrEl.classList.toggle("full",state==="full");playerEl.classList.toggle("lyr-full",state==="full");
  if(instant){void lyrEl.offsetWidth;lyrEl.classList.remove("drag")}
}
function placeLyrics(){if(lyrOpen)setLyrState(lyrState==="full"?"full":"half",true)}
function lyrTime(){return scrubbing?pos:(yt(idx)&&au.getAttribute("src")?au.currentTime:pos)}
function openLyrics(){
  lyrOpen=true;setLyrState("half",true);playerEl.classList.add("lyr-open");lyrEl.classList.add("open");lyrEl.setAttribute("aria-hidden","false");lyrBtn.setAttribute("aria-expanded","true");
  if(lyrKey!==trackKey(idx))loadLyrics();else syncLyrics(true);
  cancelAnimationFrame(lyrRaf);lyrRaf=requestAnimationFrame(lyrLoop);
}
function closeLyrics(){
  lyrOpen=false;cancelAnimationFrame(lyrRaf);lyrState="closed";
  lyrEl.style.transform="";lyrScrim.style.opacity=0;lyrScrim.classList.remove("on");playerEl.classList.remove("lyr-open");
  lyrEl.classList.remove("open","full");playerEl.classList.remove("lyr-full");playerEl.style.setProperty("--hide",0);playerEl.style.setProperty("--cl",0);lyrEl.setAttribute("aria-hidden","true");lyrBtn.setAttribute("aria-expanded","false");
}
function lyrLoop(){if(!lyrOpen)return;syncLyrics();lyrRaf=requestAnimationFrame(lyrLoop)}
async function loadLyrics(){
  const i=idx,key=trackKey(i);lyrKey=key;lyrData=null;lyrItems=[];lyrEls=[];lyrIdx=-2;
  lyrBody.innerHTML='<p class="lyr-msg">Memuat lirik...</p>';
  let data=LYR_CACHE.get(key);
  if(!data){
    try{
      const q=new URLSearchParams({id:String(SRC[i]||"").replace(/^yt:/,""),title:dec(S[i][0]),artist:dec(S[i][1]),duration:Math.round(DUR[i]||au.duration||0)});
      const r=await fetch(`${APIBASE}/api/lyrics?${q}`);
      if(!r.ok)throw new Error("server "+r.status);
      data=await r.json();LYR_CACHE.set(key,data);
    }catch(error){
      if(lyrKey!==key)return;
      lyrKey="";lyrBody.innerHTML='<p class="lyr-msg">Lirik gagal dimuat. Tutup lalu buka lagi untuk mencoba ulang.</p>';return;
    }
  }
  if(lyrKey!==key)return;
  lyrData=data;renderLyrics();
}
function renderLyrics(){
  const d=lyrData,lines=(d&&d.lines)||[];
  lyrItems=[];lyrEls=[];lyrIdx=-2;
  if(!lines.length){
    lyrBody.innerHTML=`<p class="lyr-msg">${d&&d.instrumental?"Lagu ini instrumental.":"Lirik belum tersedia untuk lagu ini."}</p>`;return;
  }
  const notes=`<div class="ll notes" role="img" aria-label="Bagian instrumental">${icon("music-2")}${icon("music-2")}${icon("music-2")}</div>`;
  let html="";
  if(d.synced){
    lyrItems=lines.map(l=>({t:Number(l.t)||0,text:String(l.text||"").trim()}));
    if(lyrItems[0].text&&lyrItems[0].t>0.5)lyrItems.unshift({t:0,text:""});
    html=lyrItems.map((l,k)=>l.text?`<p class="ll" data-k="${k}">"${esc(l.text)}"</p>`:notes.replace('class="ll notes"',`class="ll notes" data-k="${k}"`)).join("");
  }else{
    html='<p class="lyr-note">Lirik ini belum punya waktu per baris, jadi tidak bergerak otomatis.</p>'+
      lines.map(l=>String(l.text||"").trim()?`<p class="ll plain">"${esc(String(l.text).trim())}"</p>`:'<div class="lyr-gap"></div>').join("");
  }
  lyrBody.innerHTML=html+'<div class="lyr-pad"></div>';
  lyrEls=[...lyrBody.querySelectorAll(".ll[data-k]")];
  lyrBody.scrollTop=0;lyrHold=0;
  syncLyrics(true);
}
function syncLyrics(force){
  if(!lyrData||!lyrData.synced||!lyrItems.length)return;
  const t=lyrTime()-LYR_DELAY;
  let k=-1;
  for(let n=0;n<lyrItems.length;n++){if(lyrItems[n].t<=t)k=n;else break}
  if(k!==lyrIdx||force){
    if(lyrEls[lyrIdx])lyrEls[lyrIdx].classList.remove("on");
    if(lyrEls[k])lyrEls[k].classList.add("on");
    lyrIdx=k;lyrResync=true;
  }
  if(lyrResync&&performance.now()>=lyrHold){
    lyrResync=false;
    const el=lyrEls[Math.max(k,0)];
    if(el)lyrBody.scrollTo({top:Math.max(0,el.offsetTop-LYR_ANCHOR),behavior:force?"auto":"smooth"});
  }
}
/* geser manual: pause ikut-otomatis sebentar, lalu kembali ke baris yang sedang dinyanyikan */
lyrBody.addEventListener("touchstart",()=>{lyrHold=Infinity;lyrResync=true},{passive:true});
["touchend","touchcancel"].forEach(ev=>lyrBody.addEventListener(ev,()=>{lyrHold=performance.now()+3500},{passive:true}));
lyrBody.addEventListener("wheel",()=>{lyrHold=performance.now()+3500;lyrResync=true},{passive:true});
lyrBtn.onclick=()=>lyrOpen?closeLyrics():openLyrics();
/* gagang putih: geser ke bawah (atau ketuk) untuk menutup */
let lyrDrag=null;
lyrGrip.addEventListener("pointerdown",e=>{
  if(lyrDrag||(e.pointerType==="mouse"&&e.button!==0))return;
  const m=lyrMetrics();
  lyrDrag={id:e.pointerId,m,x:e.clientX,y:e.clientY,d:0,t:performance.now(),start:lyrState,e0:lyrState==="full"?m.full:m.half};
  lyrGrip.setPointerCapture(e.pointerId);playerEl.classList.add("dragging");lyrEl.classList.add("drag");lyrScrim.classList.add("drag");
});
lyrGrip.addEventListener("pointermove",e=>{
  const g=lyrDrag;if(!g||e.pointerId!==g.id)return;
  g.d=g.m.desk?e.clientX-g.x:e.clientY-g.y; /* positif = papan mengecil */
  const raw=g.e0-g.d,ext=Math.max(g.m.half,Math.min(g.m.full,raw)),over=Math.max(0,g.m.half-raw);
  setLyrExtent(g.m,ext,over?Math.min(1,over/g.m.half):0);
  lyrEl.style.transform=over?(g.m.desk?`translateX(${over}px)`:`translateY(${over}px)`):"";
  g.over=over;g.max=Math.max(g.max||0,Math.abs(g.d));
});
function endLyrDrag(e,cancelled){
  const g=lyrDrag;if(!g||e.pointerId!==g.id)return;
  lyrDrag=null;playerEl.classList.remove("dragging");lyrEl.classList.remove("drag");lyrScrim.classList.remove("drag");
  const speed=g.d/Math.max(1,performance.now()-g.t),size=g.m.half,over=g.over||0;
  let next=g.start;
  if(cancelled)next=g.start;
  else if((g.max||0)<6)next=g.start==="full"?"half":"close";
  else if(over>0)next=(over>size*0.25||speed>0.6)?"close":"half";
  else if(g.start==="half")next=(-g.d>40||speed<-0.5)?"full":"half";
  else next=(g.d>40||speed>0.5)?"half":"full";
  if(next==="close"){closeLyrics()}else setLyrState(next,false);
}
lyrGrip.addEventListener("pointerup",e=>endLyrDrag(e,false));
lyrGrip.addEventListener("pointercancel",e=>endLyrDrag(e,true));
lyrScrim.addEventListener("click",()=>{if(lyrState==="full")setLyrState("half",false)});
lyrGrip.addEventListener("keydown",e=>{
  const up=e.key==="ArrowUp"||e.key==="ArrowLeft",down=e.key==="ArrowDown"||e.key==="ArrowRight";
  if(up){e.preventDefault();setLyrState("full",false)}
  else if(down){e.preventDefault();lyrState==="full"?setLyrState("half",false):closeLyrics()}
  else if(e.key==="Enter"||e.key===" "){e.preventDefault();lyrState==="full"?setLyrState("half",false):closeLyrics()}
  else if(e.key==="Escape"){e.preventDefault();closeLyrics()}
});
addEventListener("resize",()=>{if(lyrOpen)placeLyrics()});
document.addEventListener("click",e=>{const c=e.target.closest("[data-p]");if(c)play(+c.dataset.p)});
$("#shuffle").onclick=()=>play(Math.random()*S.length|0);
$$(".chip").forEach(c=>c.onclick=()=>{c.parentNode.querySelectorAll(".chip").forEach(x=>x.classList.remove("sel"));c.classList.add("sel")});
 
/* NAV */
function go(n){
  $("#friendsView").classList.remove("on");
  if(n==="home"){
    $("#albumView").classList.remove("on");
    $("#s-lib").classList.remove("detail");
    closeLyrics();
    $("#player").classList.remove("open");
    $("#sheet").classList.remove("open");
    $("#scrim").classList.remove("on");
  }
  $$(".screen").forEach(s=>s.classList.remove("on"));
  $("#s-"+n).classList.add("on");
  $$(".nav button").forEach(b=>{
    const active=b.dataset.go===n;
    b.classList.toggle("on",active);
    if(active)b.setAttribute("aria-current","page");
    else b.removeAttribute("aria-current");
  });
  $(".nav").dataset.active=n;
  if(n==="home"){
    $("#s-home").scrollTop=0;
    $("#albumView").scrollTop=0;
  }
  if(n==="search")renderSearch();
}
function openSection(sourceId,title){
  const source=document.getElementById(sourceId);
  if(!source)return;
  const view=$("#albumView");
  view.replaceChildren();
  const header=document.createElement("div");
  header.className="dhead";
  const back=document.createElement("button");
  back.className="ibtn";
  back.type="button";
  back.setAttribute("aria-label","Kembali ke Beranda");
  back.innerHTML=icon("arrow-left");
  back.onclick=()=>view.classList.remove("on");
  const heading=document.createElement("h1");
  heading.textContent=title;
  header.append(back,heading);
  const items=document.createElement("div");
  items.className="section-items";
  [...source.children].forEach(child=>items.append(child.cloneNode(true)));
  if(!items.children.length){
    const empty=document.createElement("p");
    empty.className="empty";
    empty.textContent="Belum ada konten untuk ditampilkan.";
    items.append(empty);
  }
  view.append(header,items);
  view.classList.add("on");
  view.scrollTop=0;
}
/* isi "About Us": ubah nama, kata-kata, atau foto di sini.
   Foto ada di folder img; kalau "foto" dihapus, dipakai foto profil GitHub. */
const ABOUT=[
  {user:"chiraanatsumii",foto:"img/chira.jpg",text:"stop the coding"},
  {user:"anotheroom1",foto:"img/anotheroom.jpg",text:"ou shi :33:"},
  {user:"sran42435-lgtm",foto:"img/sran.jpg?v=2",link:"https://github.com/deepmindofficial26-jpg",text:"masukan teks"}
];
function aboutSection(){
  const box=document.createElement("div");
  box.className="about";
  box.innerHTML='<h2>About Us</h2><div class="about-grid">'+ABOUT.map(a=>{
    const url=a.link||`https://github.com/${a.user}`,foto=a.foto||`${url}.png?size=300`;
    return `<article class="about-card"><span class="about-foto">${ini(a.user).toUpperCase()}<img src="${foto}" alt="Foto ${a.user}" onerror="this.remove()"></span><h3>${a.user}</h3><p>${a.text}</p><a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a></article>`;
  }).join("")+'</div>';
  return box;
}
function openFriends(){
  const view=$("#friendsView");
  view.replaceChildren();
  const header=document.createElement("div");
  header.className="dhead";
  const back=document.createElement("button");
  back.className="ibtn";
  back.type="button";
  back.setAttribute("aria-label","Kembali");
  back.innerHTML=icon("arrow-left");
  back.onclick=()=>view.classList.remove("on");
  const heading=document.createElement("h1");
  heading.textContent="web untuk kasih kritik dan saran";
  header.append(back,heading);
  const empty=document.createElement("p");
  empty.className="empty";
  const link=document.createElement("a");
  link.href="https://chiraanatsumii.github.io/sanmusicsaran-kritik/";
  link.target="_blank";
  link.rel="noopener noreferrer";
  link.textContent="https://chiraanatsumii.github.io/sanmusicsaran-kritik/";
  empty.append(link);
  view.append(header,empty,aboutSection());
  view.classList.add("on");
  view.scrollTop=0;
}
$$(".friend-trigger").forEach(button=>button.addEventListener("click",openFriends));
$("#s-home").addEventListener("click",e=>{
  const arrow=e.target.closest(".arrow[data-section]");
  if(!arrow)return;
  const title=arrow.closest(".sec").querySelector("h2").textContent;
  openSection(arrow.dataset.section,title);
});
$$(".nav button").forEach(b=>{
  b.addEventListener("click",e=>{
    e.preventDefault();
    e.stopPropagation();
    go(b.dataset.go);
  },true);
});
const navEl=$(".nav"),navTabs=$$(".nav button[data-go]");
let navDrag=null,suppressNavClick=false;
function positionNavIndicator(clientX){
  const bounds=navEl.getBoundingClientRect();
  const left=Math.max(0,Math.min(bounds.width-76,clientX-bounds.left-38));
  navEl.style.setProperty("--indicator-left",left+"px");
}
function nearestNavTab(clientX){
  return navTabs.reduce((nearest,button)=>{
    const bounds=button.getBoundingClientRect();
    return Math.abs(clientX-(bounds.left+bounds.width/2))<Math.abs(clientX-(nearest.getBoundingClientRect().left+nearest.getBoundingClientRect().width/2))?button:nearest;
  },navTabs[0]);
}
navEl.addEventListener("pointerdown",e=>{
  if(!e.target.closest("button[data-go]"))return;
  navDrag={pointerId:e.pointerId,startX:e.clientX,moved:false};
  navEl.setPointerCapture(e.pointerId);
  e.preventDefault();
  positionNavIndicator(e.clientX);
});
navEl.addEventListener("pointermove",e=>{
  if(!navDrag||e.pointerId!==navDrag.pointerId)return;
  if(Math.abs(e.clientX-navDrag.startX)>3)navDrag.moved=true;
  positionNavIndicator(e.clientX);
});
navEl.addEventListener("pointerup",e=>{
  if(!navDrag||e.pointerId!==navDrag.pointerId)return;
  positionNavIndicator(e.clientX);
  const destination=nearestNavTab(e.clientX).dataset.go;
  const moved=navDrag.moved;
  navDrag=null;
  navEl.style.removeProperty("--indicator-left");
  if(moved)suppressNavClick=true;
  go(destination);
  if(moved)setTimeout(()=>{suppressNavClick=false},0);
});
navEl.addEventListener("pointercancel",()=>{
  navDrag=null;
  navEl.style.removeProperty("--indicator-left");
});
navEl.addEventListener("click",e=>{
  if(!suppressNavClick)return;
  e.preventDefault();
  e.stopImmediatePropagation();
  suppressNavClick=false;
},true);
 
/* SEARCH */
let recent=["you all i need radio head","you all i need"];
function renderSearch(){
  const q=$("#q").value.trim();$("#qx").style.display=q?"":"none";
  if(!q){$("#sBody").innerHTML=`<div class="sec"><h2>Pencarian terbaru</h2><span class="ibtn" style="cursor:pointer" id="clr">${icon("x")}</span></div>`+recent.map(r=>`<div class="hist" data-q="${r}"><span style="color:var(--mut)">${icon("history")}</span><span style="flex:1">${r}</span><span style="color:var(--mut)">${icon("arrow-up-left")}</span></div>`).join("");
   const c=$("#clr");if(c)c.onclick=()=>{recent=[];renderSearch()};return}
  $("#sBody").innerHTML=`<div class="sec"><h2>Saran</h2></div><div class="sug" data-q="${q}"><i>${icon("search")}</i><span>${q}</span><span class="go">${icon("arrow-up-left")}</span></div>`+
   S.filter(s=>(s[0]+s[1]).toLowerCase().includes(q.toLowerCase())).slice(0,3).map(s=>`<div class="sug" data-q="${s[0]}"><i>${icon("music")}</i><span>${s[0]} • ${s[1]}</span></div>`).join("");
}
const esc=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=u=>String(u||"").replace(/['"()<>\s\\]/g,"");
const CH='<div class="chips"><span class="chip sel">YouTube</span></div>';
function results(q){
  if(!q)return;recent=[q,...recent.filter(r=>r!==q)].slice(0,6);
  $("#sBody").innerHTML=CH+'<div class="sk"><i></i><div><b></b><b style="width:60%"></b></div></div>'.repeat(5);
  const done=slowNote("Mencari di YouTube Music...",1500);
  ytSearch(q).then(yv=>{
    done();
    if($("#q").value.trim()!==q)return;
    const yi=yv.map(addYT).filter(i=>i>=0);
    warmIds(yi.slice(0,2).map(i=>SRC[i].slice(3)));
    const sec=(t,a)=>a.length?`<div class="sec"><h2>${t}</h2></div>`+a.map(row).join(""):"";
    $("#sBody").innerHTML=CH+(yi.length?sec("YouTube",yi):`<div class="empty">Tidak ada hasil YouTube untuk ${esc(q)}</div>`);
  }).catch(error=>{done();$("#sBody").innerHTML=CH+`<div class="empty">Pencarian gagal dimuat. ${esc(error.message||error)}</div>`})
}
$("#q").oninput=renderSearch;
$("#q").onkeydown=e=>{if(e.key==="Enter"){e.target.blur();results(e.target.value.trim())}};
$("#qx").onclick=()=>{$("#q").value="";renderSearch();$("#q").focus()};
$("#sBody").onclick=e=>{const ch=e.target.closest(".chip[data-f]");if(ch){const f=ch.dataset.f;$$("#sBody .chip").forEach(x=>x.classList.toggle("sel",x===ch));const L=$("#secLagu"),A=$("#secAlbum");if(L)L.style.display=f==="album"?"none":"";if(A)A.style.display=f==="lagu"?"none":"";return}const h=e.target.closest("[data-q]");if(h){$("#q").value=h.dataset.q;results(h.dataset.q)}};
 
/* LIBRARY */
const lib=[["Disukai","Lagu favorit","linear-gradient(135deg,#ff5a7a,#c2185b)",icon("heart",1),"#7a1233"],["Tercache","Lagu di-cache","linear-gradient(135deg,var(--acc2),var(--acc))",icon("refresh"),"#3a1a08"]];
function libR(grid){
  $("#libGrid").className=grid?"vgrid":"vgrid vlist";$("#libGrid").style.gridTemplateColumns=grid?"":"1fr";
  $("#libGrid").innerHTML=lib.map((l,n)=>`<div class="card" data-l="${n}" tabindex="0"><div class="cv ${grid?"":"sm"}" style="background:${l[2]};color:${l[4]};font-size:${grid?38:22}px;text-shadow:none">${l[3]}</div><div style="min-width:0"><p>${l[0]}</p><small>${n===0?`${likedTracks.length} lagu`:l[1]}</small></div></div>`).join("");
}
libR(true);
const cachedSongs=[7,8,13];
function openLib(n){
  currentLibDetail=n;
  const l=lib[n],ids=(n===0?likedTracks.slice().reverse().map(restoreLikedTrack):cachedSongs).filter(i=>i<S.length);
  $("#libDetail").innerHTML=`<div class="dhead"><button class="ibtn" id="dBack" aria-label="Kembali" style="background:var(--surf)">${icon("arrow-left")}</button><h1>${l[0]}</h1></div>
  <div class="dhero"><div class="cv" style="background:${l[2]};color:${l[4]};text-shadow:none">${l[3]}</div><div><b style="font-weight:500;font-size:18px">${l[0]}</b><br><small>${l[1]} • ${ids.length} lagu</small><br>${ids.length?`<button class="pall" id="pAll">${icon("play",1)}<span>Putar semua</span></button>`:''}</div></div>`+
  (ids.length?ids.map(row).join(""):`<div class="empty">Belum ada lagu di sini.<br>Lagu yang Anda tambahkan akan muncul di halaman ini.</div>`);
  $("#s-lib").classList.add("detail");$("#s-lib").scrollTop=0;
  $("#dBack").onclick=()=>{$("#s-lib").classList.remove("detail");currentLibDetail=null};
  const pa=$("#pAll");if(pa)pa.onclick=()=>play(ids[0]);
}
$("#libGrid").onclick=e=>{const c=e.target.closest("[data-l]");if(c)openLib(+c.dataset.l)};
$("#libGrid").onkeydown=e=>{if(e.key==="Enter"){const c=e.target.closest("[data-l]");if(c)openLib(+c.dataset.l)}};
 
function renderHome(){
  const c=i=>`<div class="card" data-p="${i}">${cov(i,"")}<p>${S[i][0]}</p><small>${S[i][1]}</small></div>`;
  const h=(a,b)=>S.slice(a,b).map((_,k)=>c(a+k)).join("");
  const rows=(a,b)=>S.slice(a,b).map((_,k)=>row(a+k)).join("");
  $("#speed").innerHTML=h(0,8);
  $("#mix").innerHTML=rows(8,14);
  $("#plist").innerHTML=h(14,20);
  $("#trend").innerHTML=rows(20,25);
  $("#gym").innerHTML=h(25,31);$("#run").innerHTML=h(31,37);
}
S.length=ART.length=IDS.length=DUR.length=SRC.length=0;
["#speed","#mix","#plist","#trend","#gym","#run"].forEach(selector=>$(selector).innerHTML="");
$("#albH").style.display=$("#albums").style.display="none";
Promise.resolve().then(loadCharts).catch(error=>toast(`YouTube gagal dimuat: ${error.message||error}`));
/* ===== FILTER MOOD & GENRE ===== */
const MOODS=[["Senang","happy","Upbeat"],["Bersantai","chill","Easygoing"],["Sedih","sad","Melancholy"],["Mengisi energi","energy","Energizing"],["Olahraga","workout","Empowering"],["Romantis","love","Romantic"],["Fokus","focus","Peaceful"],["Pesta","party","Excited"]];
const GENRES=["Pop","Rock","Hip-Hop/Rap","R&B/Soul","Electronic","Jazz","Lo-Fi","Acoustic","Folk","Country","Reggae","Latin","Classical","Blues","Metal","Punk","Alternative","Ambient","Funk","Disco","House","Techno","Trap","Dubstep","Drum & Bass","Soundtrack","World","Devotional","Dancehall","Hyperpop"];
let act=null;
function chipsR(){
  $("#moods").innerHTML=MOODS.map((m,i)=>`<button class="chip${act==="m"+i?" sel":""}" data-f="m${i}">${m[0]}</button>`).join("");
  $("#genres").innerHTML=GENRES.map((g,i)=>`<button class="chip g${act==="g"+i?" sel":""}" data-f="g${i}">${esc(g)}</button>`).join("");
}
function showFilter(label,videos){
  const ids=videos.map(addYT).filter(i=>i>=0);
  $("#filterView").innerHTML=`<div class="sec"><h2>${esc(label)}</h2>${ids.length?`<button class="pall" id="fAll" style="margin:0;height:38px">${icon("play",1)}<span>Putar semua</span></button>`:""}</div>`+
    (ids.length?ids.map(row).join(""):`<div class="empty">Belum ada lagu untuk ${esc(label)}. Coba pilihan lain.</div>`);
  const b=$("#fAll");if(b)b.onclick=()=>play(ids[0]);
}
function applyFilter(f){
  const home=$("#s-home");
  if(act===f){act=null;home.classList.remove("filtered");chipsR();return}
  act=f;chipsR();home.classList.add("filtered");home.scrollTop=0;
  $("#filterView").innerHTML='<div class="sk"><i></i><div><b></b><b style="width:60%"></b></div></div>'.repeat(6);
  const kind=f[0],n=+f.slice(1),my=f;
  let label,term;
  if(kind==="m"){
    const [nm,q]=MOODS[n];label=nm;term=q;
  }else{
    const g=GENRES[n];label=g;term=g;
  }
  const done=slowNote("Memuat lagu...",1500);
  ytSearch(`${term} lagu`).then(videos=>{done();if(act===my)showFilter(label,videos)}).catch(error=>{done();if(act===my)$("#filterView").innerHTML=`<div class="empty">Gagal memuat video. ${esc(error.message||error)}</div>`});
}
$("#moods").onclick=$("#genres").onclick=e=>{const c=e.target.closest("[data-f]");if(c)applyFilter(c.dataset.f)};
chipsR();
Theme.from("img/bg-home.jpg");
/* latar beranda kustom (Tema): pilih foto, otomatis digelapkan + diburamkan lewat CSS */
const BG_KEY="musik-coklat-home-bg";
function applyHomeBg(url){
  const h=$("#hbg");
  if(url)h.style.setProperty("--home-bg",`url("${url}")`);else h.style.removeProperty("--home-bg");
  h.classList.toggle("custom",!!url);
  $("#bgReset").style.display=url?"":"none";
  if(!url)Theme.from("img/bg-home.jpg");
}
function saveHomeBg(url){
  try{url?localStorage.setItem(BG_KEY,url):localStorage.removeItem(BG_KEY)}
  catch(error){console.error(error);if(url)toast("Latar tidak bisa disimpan, penyimpanan browser penuh")}
}
/* pulihkan latar kustom setelah refresh (hilang hanya jika "Atur ulang" ditekan) */
try{
  const savedBg=localStorage.getItem(BG_KEY);
  if(savedBg){applyHomeBg(savedBg);Theme.from(savedBg)}
}catch(error){console.error(error)}
$("#themeBtn").onclick=()=>{if($("#hbg").classList.contains("custom")){applyHomeBg("");saveHomeBg("");toast("Latar dikembalikan")}else $("#bgFile").click()};
$("#bgFile").onchange=e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  const img=new Image(),obj=URL.createObjectURL(file);
  img.onload=()=>{
    const m=Math.min(1,900/Math.max(img.width,img.height)),c=document.createElement("canvas");
    c.width=Math.round(img.width*m);c.height=Math.round(img.height*m);
    c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(obj);
    const data=c.toDataURL("image/jpeg",.8);applyHomeBg(data);Theme.from(data);saveHomeBg(data);toast("Latar beranda diganti");
  };
  img.onerror=()=>{URL.revokeObjectURL(obj);toast("Gambar tidak bisa dibuka")};
  img.src=obj;
};
$("#bgReset").onclick=()=>{applyHomeBg("");saveHomeBg("");toast("Latar dikembalikan")};
$("#homeReset").onclick=()=>{
  act=null;
  $("#s-home").classList.remove("filtered");
  $("#filterView").innerHTML="";
  chipsR();
  $("#s-home").scrollTop=0;
};
 
/* geser dengan mouse (di HP sudah bisa digeser dengan jari) */
let drag=null;
document.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse")return;const el=e.target.closest(".chips,.hscroll");if(el)drag={el,x:e.clientX,l:el.scrollLeft,m:false}});
addEventListener("pointermove",e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>5)drag.m=true;if(drag.m)drag.el.scrollLeft=drag.l-dx});
addEventListener("pointerup",()=>{if(drag&&drag.m)addEventListener("click",ev=>ev.stopPropagation(),{capture:true,once:true});drag=null});
/* selera: catat artis yang sering diputar, lalu rekomendasikan lagu serupa */
function taste(i){try{const a=S[i]&&S[i][1];if(!a)return;const n=new DOMParser().parseFromString(a,"text/html").body.textContent;const h=JSON.parse(localStorage.getItem("taste")||"{}");h[n]=(h[n]||0)+1;localStorage.setItem("taste",JSON.stringify(h))}catch(e){}}
function forYou(){
  let h={};try{h=JSON.parse(localStorage.getItem("taste")||"{}")}catch(e){}
  const top=Object.entries(h).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>x[0]);
  const box=$("#forYou");box.innerHTML="";
  top.forEach((name,k)=>{
    const id="fy"+k;
    box.insertAdjacentHTML("beforeend",`<div class="sec"><h2>Karena Anda suka ${esc(name)}</h2></div><div class="hscroll" id="${id}"></div>`);
    ytSearch(name).then(videos=>videos.map(addYT).filter(i=>i>=0)).then(ids=>showIds($("#"+id),ids)).catch(error=>{
      $("#"+id).innerHTML=`<div class="empty">Rekomendasi gagal dimuat. ${esc(error.message||error)}</div>`;
    });
  });
}
/* ===== SUMBER YOUTUBE MUSIC (audio saja lewat server sendiri; tanpa video/iframe) ===== */
const yt=i=>String(SRC[i]||"").startsWith("yt:");
const audioSrc=i=>yt(i)?streamUrl(SRC[i].slice(3)):SRC[i]; // "yt:" juga cocok dengan daftar Disukai lama
const dec=t=>new DOMParser().parseFromString(String(t||""),"text/html").body.textContent;
function addYT(v){if(!v||!v.id)return -1;
  S.push([esc(dec(v.title)),esc(dec(v.artist)),"@yt"]);
  ART.push(safeUrl(v.cover));IDS.push("yt"+v.id);DUR.push(Number(v.duration)||0);SRC.push("yt:"+safeUrl(v.id));return S.length-1}
const ytmGet=(path,params,tries=3)=>{
  if(!APIBASE&&location.protocol==="file:")return Promise.reject(new Error("isi YTM_API di app.js"));
  const url=`${APIBASE}${path}?${new URLSearchParams(params)}`;
  const once=()=>{const c=new AbortController(),to=setTimeout(()=>c.abort(),25000);
    return fetch(url,{signal:c.signal}).then(r=>{if(!r.ok)throw new Error("server "+r.status);return r.json()}).then(j=>j.items||[]).finally(()=>clearTimeout(to))};
  let n=0;const go=()=>once().catch(e=>{if(++n>=tries)throw e;return new Promise(r=>setTimeout(r,800*n)).then(go)});
  return go()};
const ytmSearch=(q,n=20)=>ytmGet("/api/search",{q,limit:n});
const ytmCharts=r=>ytmGet("/api/charts",{region:r});
/* ---- status "sedang disiapkan": muncul bila lagu lama mulai ---- */
let rTimers=[],held=false;
function renderStop(){rTimers.forEach(clearTimeout);rTimers=[];if(held){held=false;toastDone();draw()}}
function renderStart(first="Lagu sedang disiapkan..."){renderStop();
  const say=m=>{held=true;toastHold(m);draw()};
  rTimers=[setTimeout(()=>say(first),1200),setTimeout(()=>say("Masih disiapkan, mohon tunggu..."),7000),setTimeout(()=>say("Server lambat, tetap menunggu..."),18000)]}
/* ---- pemanasan: siapkan link audio lagu berikutnya di server ---- */
const warmIds=list=>{const ids=list.filter(Boolean).slice(0,3);if(ids.length)fetch(`${APIBASE}/api/warm?ids=${ids.join(",")}`).catch(()=>{})};
const warmAround=i=>{if(shuf||!S.length)return;const n=[];for(let k=1;k<=2;k++){const j=(i+k)%S.length;if(yt(j))n.push(SRC[j].slice(3))}warmIds(n)};
/* ---- bangunkan server gratis yang tidur + jaga tetap hidup ---- */
async function wakeServer(){
  if(!APIBASE&&location.protocol==="file:")return false;
  const done=slowNote("Server musik sedang bangun...",2000);let ok=false;
  for(let i=0;i<8&&!ok;i++){
    try{const c=new AbortController(),to=setTimeout(()=>c.abort(),10000);
      const r=await fetch(`${APIBASE}/api/health`,{signal:c.signal,cache:"no-store"});clearTimeout(to);ok=r.ok}
    catch(e){await new Promise(r=>setTimeout(r,3000))}
  }
  done();return ok}
setInterval(()=>{if(!document.hidden)fetch(`${APIBASE}/api/health`,{cache:"no-store"}).catch(()=>{})},4*60*1000);
/* lagu gagal diputar -> coba ulang sekali, lalu lompat ke berikutnya (berhenti setelah 3 gagal beruntun) */
let auFail=0;
au.onplaying=()=>{auFail=0;renderStop()};
au.onwaiting=()=>{if(playing&&!rTimers.length)renderStart("Memuat audio...")};
au.onerror=()=>{if(!au.getAttribute("src"))return;renderStop();
  if(yt(idx)&&retry<1){retry++;const keep=pos;toast("Mencoba ulang...");
    setTimeout(()=>{au.src=audioSrc(idx)+"?r="+Date.now();if(keep>2)au.addEventListener("loadedmetadata",()=>{au.currentTime=keep},{once:true});aplay()},1200);return}
  playing=false;draw();
  if(++auFail>3){toast("Server musik tidak merespons. Cek YTM_API");return}
  toast("Lagu ini tidak bisa diputar, lanjut");setTimeout(()=>{noPush=true;play(idx+1)},1500)};
 
const ytSearch=q=>ytmSearch(q,20);
function videoMatchesTitle(title,video){
  const ignored=new Set(["and","the","for","with","your","from","official","video","audio","lyrics","live","edition"]);
  const words=[...new Set((dec(title).toLowerCase().match(/[a-z0-9]+/g)||[]).filter(word=>word.length>2&&!ignored.has(word)))];
  if(!words.length)return false;
  const candidate=`${dec(video.title||"")} ${dec(video.artist||"")}`.toLowerCase();
  const matches=words.filter(word=>candidate.includes(word)).length;
  return matches>=Math.ceil(words.length*0.6);
}
au.ontimeupdate=()=>{if(scrubbing)return;pos=Math.floor(au.currentTime);if(au.duration&&isFinite(au.duration))total=Math.floor(au.duration);draw()};
au.onended=()=>rep?(au.currentTime=0,aplay()):play(shuf?Math.random()*S.length|0:idx+1);
 
function showIds(el,ids){el.innerHTML=ids.length?ids.map((i,k)=>`<div class="card" data-p="${i}">${cov(i,"")}<p>${k+1}. ${S[i][0]}</p><small>${S[i][1]}</small></div>`).join(""):'<div class="empty" style="padding:10px 18px">Belum bisa dimuat.</div>'}
async function loadCharts(){
  await wakeServer();
  let warned=false;
  const fill=async(el,region)=>{
    try{
      const items=await ytmCharts(region);
      showIds(el,items.map(addYT).filter(i=>i>=0));
    }catch(error){
      if(!warned){warned=true;toast("Server musik belum terhubung: "+(error.message||error))}
      el.innerHTML=`<div class="empty" style="padding:10px 18px">YouTube Music gagal dimuat. ${esc(error.message||error)}</div>`;
    }
  };
  await Promise.all([fill($("#chartId"),"ID"),fill($("#chartUs"),"US")]);
  if(S.length){renderHome();load(0);warmIds([0,1,2].filter(yt).map(i=>SRC[i].slice(3)))}
  forYou();
}
if(S.length)load(0);
 
