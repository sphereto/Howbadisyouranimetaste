// @ts-nocheck
/* Transitional UI glue, ported as-is from the old single file. All logic lives in ./lib (strict types, tested).
   This file gets a typed rewrite together with the new UI. */
import { norm, plain, settle, esc } from "./lib/text";
import { CAST, STOCK } from "./lib/known";
import { SAMPLE, SAMPLE_ANIME } from "./lib/samples";
import { readExport } from "./lib/mal";
import { crunch } from "./lib/stats";
import { VOCAB } from "./lib/vocab";
import { buildPrompt, backup, stuckOn } from "./lib/prompt";
import { normalizeRoast, whyFrom } from "./lib/verdict";
import { askModel } from "./lib/ai";
import { SPINES, spinesHTML } from "./lib/spines";

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
let D=null,SHOWS=STOCK;
function useList(rows,sample){
  D=crunch(rows,sample);
  const names=[...new Set(D.named.slice().sort((a,b)=>b.read-a.read).map(x=>x.t))].slice(0,14);
  for(const t of STOCK)if(names.length<10&&!names.includes(t))names.push(t);
  SHOWS=names;
}
const saved={get(){try{return JSON.parse(sessionStorage.getItem("list"))}catch{return null}},set(v){try{sessionStorage.setItem("list",JSON.stringify(v))}catch{}}};
let LISTS={manga:null,anime:null},MODE="manga",sampleOn=false,pickKind=null;
const V=()=>VOCAB[MODE];
function rebuild(){
  const m=LISTS.manga&&LISTS.manga.map(r=>[...r.slice(0,5),"m"]),a=LISTS.anime&&LISTS.anime.map(r=>[...r.slice(0,5),"a"]);
  if(MODE==="both"&&!(m&&a))MODE=m?"manga":"anime";
  if(MODE==="manga"&&!m)MODE=a?"anime":"manga";
  if(MODE==="anime"&&!a)MODE=m?"manga":"anime";
  const rows=MODE==="manga"?m:MODE==="anime"?a:[...m,...a];
  if(!rows){D=null;return}
  useList(rows,sampleOn);
}
const persist=()=>saved.set({lists:LISTS,sample:sampleOn,mode:MODE});
{const s=saved.get();if(s?.lists){LISTS=s.lists;sampleOn=!!s.sample;MODE=s.mode||MODE;rebuild()}}
if(new URLSearchParams(location.search).has("sample")){LISTS={manga:SAMPLE,anime:SAMPLE_ANIME};sampleOn=true;MODE="both";rebuild()} /* ?sample loads the demo lists */
/* ---------- house voice: lowercase, no punctuation ---------- */
const clean=n=>{
  if(n.nodeType===3){if(n.parentElement?.closest(".addr,.site-bar,#landing,[data-raw],script,style"))return;const t=plain(n.data);if(t!==n.data)n.data=t}
  else n.childNodes?.forEach(clean);
};
new MutationObserver(ms=>ms.forEach(m=>m.type==="characterData"?clean(m.target):m.addedNodes.forEach(clean))).observe(document.body,{subtree:true,childList:true,characterData:true});
clean(document.body);

/* ---------- gallery: original generated covers, drifting / scanning / stopping ---------- */
function art(i){
  const a=34+(i*37)%40,g=n=>`hsl(228 7% ${n}%)`;
  const shapes=[`<circle cx="${a+10}" cy="42" r="30" fill="${g(62)}"/><circle cx="${a+28}" cy="56" r="22" fill="${g(22)}"/>`,
   [0,1,2,3,4,5].map(k=>`<rect x="${k*18}" y="${(k*i*13)%46}" width="10" height="90" fill="${g(24+k*8)}"/>`).join(""),
   [46,34,23,12].map((v,k)=>`<circle cx="50" cy="${a}" r="${v}" fill="${g(k%2?18:52)}"/>`).join(""),
   `<path d="M0 100L${a} 18L100 100Z" fill="${g(48)}"/><path d="M30 100L${a+30} 46L100 100Z" fill="${g(28)}"/>`];
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="100" fill="${g(14+(i%3)*4)}"/>${shapes[i%4]}</svg>`;
}
const galleryHTML=()=>`<div class="gallery" aria-hidden="true"><div class="track">${[0,1].map(()=>SHOWS.map((t,i)=>`<div class="tile" data-t="${i}">${art(i)}<span>${esc(t)}</span></div>`).join("")).join("")}</div></div>`;
let G={x:0,speed:28,target:null};
function gallery(mode,title){
  const box=$(".gallery");if(!box)return;
  $$(".tile",box).forEach(t=>t.classList.remove("hit"));box.classList.remove("focus");G.target=null;
  if(mode==="scan")G.speed=900;
  if(mode==="drift")G.speed=28;
  if(mode==="stop"){
    const i=SHOWS.findIndex(s=>norm(s)===norm(title));if(i<0){G.speed=28;return}
    const tile=$(".tile",box).offsetWidth,span=(tile+10)*SHOWS.length;
    let to=i*(tile+10)-(box.offsetWidth-tile)/2; while(to<G.x+span*.35)to+=span;
    box.classList.add("focus");$$(`[data-t="${i}"]`,box).forEach(t=>t.classList.add("hit"));
    if(still)G.x=to; else G.target=to;
  }
}
let gl=null;
function moveGallery(now){
  const dt=Math.min((now-(gl??now))/1000,.05);gl=now;
  const track=$(".track");
  if(track&&!document.hidden){
    const tile=track.firstElementChild.offsetWidth,span=(tile+10)*SHOWS.length;
    if(G.target!==null)G.x+=(G.target-G.x)*Math.min(1,dt*4.5);
    else if(!still&&!paused&&!$(".gallery.focus"))G.x+=G.speed*dt;
    track.style.transform=`translate3d(${-(((G.x%span)+span)%span)}px,0,0)`;
  }
  requestAnimationFrame(moveGallery);
}

/* ---------- typewriter ---------- */
let run=0,hurry=false,rawMode=false; /* rawMode: the intro chat keeps capitals and punctuation, as designed */
const STOP=Symbol("stop");
const alive=id=>{if(id!==run)throw STOP};
async function wait(ms,id){let left=still?ms*.4:ms;while(left>0){const t=Math.min(50,left);await new Promise(r=>setTimeout(r,t));alive(id);if(!document.hidden&&!$("dialog[open]"))left-=hurry?t*4:t}}
const NEAR={a:"s",e:"r",i:"o",o:"p",n:"m",t:"y",s:"d",r:"t",l:"k",u:"i"};
async function type(el,text,id,speed=24){
  const raw=!!el.dataset.raw,P=raw?(s=>String(s)):plain,final=raw?String(text).replace(/\{([^{}|]*)\|([^{}|]*)\}/g,"$2"):settle(text);$("#sr").textContent=final;
  if(still){el.textContent=final;return}
  el.classList.add("typing");const box=el.closest("#chat,.body2")||el.parentElement;
  let out="",fi=0,slips=0;
  const follow=()=>{const r=[...(el.firstChild?.getClientRects?.()||[])].pop(),b=box.getBoundingClientRect();if(r&&r.bottom>b.bottom-10)box.scrollTop+=r.bottom-b.bottom+28};
  /* the typed text and the not-yet-typed text sit in the same paragraph, so lines wrap once and never jump */
  const show=()=>{el.innerHTML=`<span class="tt">${esc(out)}</span><span class="gh">${esc(final.slice(fi))}</span>`;follow()};
  const tap=async(c,real=true)=>{out+=c;if(real)fi++;show();await wait(speed*(.45+Math.random()*1.25)+(c===" "?speed*(Math.random()<.16?6:.6):0),id)};
  const erase=async n=>{for(;n>0;n--){out=out.slice(0,-1);show();await wait(speed*.8,id)}};
  const write=async(str,real=true)=>{for(const c of str){if(hurry)return;
    if(NEAR[c]&&slips<2&&out.length>5&&Math.random()<.035){slips++;await tap(NEAR[c],false);await wait(180,id);await erase(1)}
    await tap(c,real)}};
  for(const part of String(text).split(/(\{[^{}|]*\|[^{}|]*\})/)){
    if(hurry)break;
    const swap=part.match(/^\{([^{}|]*)\|([^{}|]*)\}$/);
    if(!swap){await write(P(part));continue}
    const harsh=P(swap[1]);
    await write(harsh,false);if(hurry)break;
    await wait(520,id);await erase(harsh.length);await wait(240,id);await write(P(swap[2]));
  }
  el.textContent=final;el.classList.remove("typing");follow();
}
function put(cls,html=""){const c=$("#chat"),d=document.createElement("div");d.className=cls;if(rawMode)d.dataset.raw="1";d.innerHTML=html;c.append(d);c.scrollTop=c.scrollHeight;return d}
async function say_(text,id,pause=650){
  hurry=false;$$("#chat .msg").slice(0,-1).forEach(m=>m.classList.add("old"));
  const el=put("msg");await wait(Math.min(900,350+String(text).length*8),id);await type(el,text,id);await wait(pause*.55,id);
}
function ask(options,id){
  return new Promise((resolve,reject)=>{
    const box=put("replies",options.map((o,i)=>`<button class="reply" data-i="${i}">${esc(o[0])}</button>`).join(""));
    $("#chat").scrollTop=$("#chat").scrollHeight;
    box.onclick=e=>{const b=e.target.closest(".reply");if(!b)return;e.stopPropagation();box.remove();
      if(id!==run)return reject(STOP);put("me").textContent=options[+b.dataset.i][0];resolve(+b.dataset.i)};
  });
}
function kmk(cast,id){
  return new Promise(resolve=>{
    const pick={},acts=["Kiss","Marry","Kill"];
    const box=put("fmk",cast.map((x,i)=>`<div><p>${esc(x.c)} <small>${esc(x.t)}</small></p><div class="three" role="group" aria-label="${esc(x.c)}">${acts.map(a=>`<button data-s="${i}" data-a="${a}" aria-pressed="false">${a}</button>`).join("")}</div></div>`).join(""));
    $("#chat").scrollTop=$("#chat").scrollHeight;
    box.onclick=e=>{
      const b=e.target.closest("button");if(!b||id!==run)return;e.stopPropagation();
      const a=b.dataset.a,i=+b.dataset.s;
      if(pick[a]===i)delete pick[a];else{for(const k in pick)if(pick[k]===i)delete pick[k];pick[a]=i}
      $$("button",box).forEach(x=>{const on=pick[x.dataset.a]===+x.dataset.s;x.setAttribute("aria-pressed",on);x.disabled=!on&&pick[x.dataset.a]!==undefined});
      gallery("stop",cast[i].t);
      if(Object.keys(pick).length===3){const out=Object.fromEntries(acts.map(k=>[k,cast[pick[k]]]));setTimeout(()=>{if(id!==run)return;box.remove();put("me").textContent=acts.map(k=>`${k}: ${out[k].c}`).join(" · ");resolve(out)},500)}
    };
  });
}

/* ---------- the intro: pick and upload a list inside the chat ---------- */
let fileWaiter=null;
function settleFile(r){if(!fileWaiter)return false;const w=fileWaiter;fileWaiter=null;w.box.remove();w.resolve(r);return true}
/* a real <label for="file"> so the file picker opens from the tap itself (iOS blocks it otherwise) */
function askFile(kind,id){
  return new Promise((resolve,reject)=>{
    const box=put("replies",`<label class="reply" for="file">Upload ${kind} list</label><button class="reply" data-act="help">how do i export it?</button>`);
    pickKind=kind;
    const t=setInterval(()=>{if(id!==run){clearInterval(t);fileWaiter=null;reject(STOP)}},300);
    fileWaiter={box,resolve:v=>{clearInterval(t);resolve(v)}};
  });
}
async function intro(id){
  rawMode=true;
  const begin=()=>{rawMode=false;verdict=null;answers={};revealed=false;guess=null;go(S.findIndex(x=>x.id==="chat"))};
  const upload=async kind=>{for(;;){
    const r=await askFile(kind,id);
    if(r.error){await say_(`${r.error}. try again`,id,300);continue}
    put("me").textContent=r.got.map(g=>g.kind).join(" and ")+" list";return}};
  if(D){
    await say_("oh youre back\ni still have your list",id,300);
    if(!await ask([["Roast it again"],["Import a different list"]],id))return begin();
    LISTS={manga:null,anime:null};sampleOn=false;rebuild();persist();
  }
  await say_("hi im an ai that scans your MyAnimeList\nwhich would you like to import?",id,300);
  let opts=[["Import Manga"],["Import Anime"],["how would you know whats good?"]],kind;
  for(;;){
    const i=await ask(opts,id);
    if(i<2){kind=i?"anime":"manga";break}
    await say_("i have seen every list on this site\nyours will not be the one that changes my mind",id,400);
    await say_("now. which one?",id,200);opts=opts.slice(0,2);
  }
  await say_("can i see your stuff now?",id,300);
  await upload(kind);
  await say_(`got it. ${(LISTS.manga?.length||0)+(LISTS.anime?.length||0)} entries`,id,400);
  const missing=!LISTS.manga?"manga":!LISTS.anime?"anime":null;
  if(missing){
    await say_(`want me to judge your ${missing} too?`,id,300);
    if(!await ask([[`Add my ${missing} list`],[`Just the ${missing==="manga"?"anime":"manga"}`]],id))await upload(missing);
  }
  await say_("okay. lets begin",id,500);
  begin();
}

/* ---------- the interview ---------- */
let answers={},progress=0;
/* the scan: counts up through your list, flashes real titles (unlisted ones stay blacked out) and pins a flag each time it finds something */
async function scan(id){
  hurry=false;
  const v=V(),n=D.total;
  const finds=[
    [.18,D.planned.length&&`${D.planned.length} sitting in ${v.plan}`],
    [.38,D.quick&&`${D.quick} dropped by ${v.unit1} 3`],
    [.58,D.close.length&&`${D.close.length} abandoned at the finish line`],
    [.76,D.tropes[0]&&`${D.tropes[0].n} ${D.tropes[0].k} titles`],
    [.9,D.dropAvg&&`you quit after ${D.dropAvg} ${D.dropAvg===1?v.unit1:v.unit} on average`],
    [.97,D.longest&&`one title is ${D.longest.t.length} characters long`]].filter(f=>f[1]);
  const box=put("scan",`<div class="sh"><span>scanning your ${v.noun} list</span><b class="sn">0</b></div><i class="sbar"><b></b></i><div class="scur">&nbsp;</div><div class="sfind"></div>`);
  const nEl=$(".sn",box),fillEl=$(".sbar b",box),cur=$(".scur",box),fd=$(".sfind",box),steps=Math.min(36,Math.max(12,n));
  let shown=0;
  for(let k=1;k<=steps;k++){
    const p=k/steps,x=D.all[Math.min(n-1,Math.floor(p*n))];
    nEl.textContent=Math.round(p*n);fillEl.style.transform=`scaleX(${p})`;
    cur.textContent=x.k?x.t:"▒".repeat(8+(k*5)%9);
    while(shown<finds.length&&finds[shown][0]<=p){const d=document.createElement("div");d.innerHTML=`<b>flag</b>${esc(finds[shown][1])}`;fd.append(d);shown++;$("#chat").scrollTop=$("#chat").scrollHeight}
    await wait(80,id);
  }
  cur.textContent="done";$(".sh span",box).textContent="scan complete";
  await wait(500,id);
  return finds.length;
}
async function interview(id){
  answers={};progress=0;
  const v=V(),mark=n=>{progress=n/6;fill()};
  const trope=D.tropes[0],stuck=stuckOn(D);
  let i;

  gallery("scan");const flags=await scan(id);gallery("drift");
  await say_(flags?`${flags} red flags and i have barely started`:"no red flags yet which is somehow a red flag",id,700);
  await say_("lol",id,500);await say_("oh this is {tragic|chopped as hell}",id,500);
  await say_("okay hold the fuck up",id,800);
  await say_(`${D.total} ${v.noun} on this list and you finished ${D.done.length}?`,id,200);
  const fin=["I share this account with someone else",`I am still ${v.ing} the rest`,"Finishing is for quitters"];
  i=await ask(fin.map(x=>[x]),id);answers.finishing=fin[i];
  await say_(["yeah totally the other person has the same {awful|dogshit} habits as you",`still ${v.ing} ${D.reading.length} things at once sure and i {am a scholar|know ball}`,"said with {confidence|your whole chest} by someone who finishes {nothing|fuck all}"][i],id,900);mark(1);

  gallery("scan");await wait(900,id);
  if(trope){
    gallery("drift");await say_(`seeing {way too much|a shit ton of} ${trope.k}`,id);
    await say_(`${trope.n} titles of it`,id);await say_("like a {concerning amount|fuck ton}",id,900);
  }
  if(D.longest){
    gallery("stop",D.longest.t);await say_("oh boy.",id,300);await say_(`${D.longest.t}`,id,500);
    await say_("that is not a title thats {a paragraph|a whole damn essay}",id);
    await say_("oh great another overpowered main character {enjoyer|glazer}",id,900);
  }
  mark(2);

  gallery("drift");await say_(`you have ${D.reading.length} series marked as ${v.ing}`,id);
  await say_("u okay?",id,200);
  const fine=["I'm fine","I'm locked in","Don't worry about it"];
  i=await ask(fine.map(x=>[x]),id);answers.reading=fine[i];
  await say_([`fine is crazy with ${D.reading.length} bookmarks {open|screaming at you}`,"locked in to what exactly all of them {at once|at the same damn time}",`i am {worried|worried as hell} about your bookmarks specifically`][i],id,900);mark(3);

  if(stuck){
    const an=stuck.ty==="a",unit=an?"episodes":"chapters",gap=stuck.total>stuck.read?stuck.total-stuck.read:0;
    gallery("stop",stuck.t);await say_(`wait. ${stuck.t}.`,id,500);
    await say_(stuck.total?`${stuck.read} out of ${stuck.total} ${unit}`:`${stuck.read} ${unit} and then nothing`,id,300);
    const why=gap?"why the hell would you stop there?":stuck.st==="D"?"why the hell did you drop it there?":`you ${an?"watched":"read"} all of it. why is it not marked done?`;
    await say_(why,id,200);
    const opts=gap||stuck.st==="D"?["I'm saving it","I forgot","I fear endings"]:["I forgot","It feels unfinished to me","Status buttons are optional"];
    i=await ask(opts.map(x=>[x]),id);answers.stopped={title:stuck.t,reply:opts[i]};
    await say_((stuck.k.cl?(an?stuck.k.cl.replace(/chapter/g,"episode"):stuck.k.cl):"that is {commitment issues|some bullshit} with a progress bar"),id,700);
    if(!an&&stuck.k.al)await say_(stuck.k.al,id,900);
  }
  const fav=D.top[0];
  if(fav){
    const an=fav.ty==="a";
    gallery("stop",fav.t);await say_(`do you really ${an?"watch":"read"} ${fav.t}`,id,300);
    const rr=an?["Every single episode","I mostly watched the clips","I read the wiki summary"]:["Every single chapter","I mostly watched the anime","I read the recaps"];
    i=await ask(rr.map(x=>[x]),id);answers.really={title:fav.t,reply:rr[i]};
    await say_((an
      ?["every episode sure and the rest of this list gets {nothing|a polite wave}","the clips are doing {all the work|a lot of heavy lifting} in that answer","watching the summary is not watching its {a trailer with extra steps|speedrunning a personality}"]
      :["every chapter sure and the rest of this list gets {nothing|a polite wave}","the anime is doing {all the work|a lot of heavy lifting} in that answer","reading the recap is not reading its {a trailer with extra steps|speedrunning a personality}"])[i],id,900);
  }
  mark(4);

  const have=new Set(D.all.map(x=>norm(x.t)));
  const cast=[...CAST.filter(c=>have.has(norm(c.t))),...CAST.filter(c=>!have.has(norm(c.t)))].slice(0,3);
  await say_("quick. choose fast.",id,300);await say_("Kiss, Marry, Kill.",id,200);
  const k=await kmk(cast,id);answers.kmk={kiss:k.Kiss.c,marry:k.Marry.c,kill:k.Kill.c};
  gallery("stop",k.Kill.t);await say_("oh… you went there",id,900);
  await say_(`you killed ${k.Kill.c}? ${k.Kill.kill}`,id);
  gallery("stop",k.Marry.t);await say_(`and marrying ${k.Marry.c}? ${k.Marry.marry}`,id,900);mark(5);

  gallery("drift");await say_("have you been to Anime Expo?",id,200);
  i=await ask([["No"],["Yes"],["I attend from my bed"]],id);
  answers.expo=["No","Yes","From bed"][i];
  await say_(["no shit you barely leave your {house|room}",`so you queued for hours and still cannot get through a {backlog|damn backlog}`,"bed rotting at a professional level your mattress knows your whole {list|damn list}"][i],id,900);mark(6);
  await say_("okay ive seen {enough|too much shit}",id,600);await say_(`writing your {review|obituary as a ${v.doer}}`,id,900);
  go(S.findIndex(x=>x.id==="judge"));
}

/* ---------- the verdict: Claude when available, otherwise a clearly labelled written one ---------- */
let writing=0;
async function writeUp(id){
  const box=$("#verdictBox");
  if(!verdict){
    box.innerHTML='<p></p>';await type(box.firstChild,"{destroying|reviewing} you one sec",id);
    let out=null,why="";
    try{out=normalizeRoast(await askModel(buildPrompt(D,V(),answers)),D)}catch(e){why=whyFrom(e)}
    alive(id);
    verdict=out||{...backup(D,V(),answers),why};drawBar();
  }
  const v=verdict;box.innerHTML="";hurry=false;
  for(const t of v.body){const p=document.createElement("p");box.append(p);await type(p,t,id,14);await wait(300,id)}
  const more=visible().some(i=>i>cur);
  $("#words").innerHTML=words(`<span class="vt">${esc(v.title)}</span>`,v.source==="ai"?"written by an ai from your numbers and your answers":`${esc(v.why||"")} this one is a pre written template filled with your numbers`,
    `<div class="row">${more?`<button class="btn solid" data-act="next">see your report card</button>`:`<button class="btn solid" data-act="replay">play again</button>`}${v.source!=="ai"?`<button class="btn" data-act="retry">try the ai again</button>`:""}</div>`);
}

/* ---------- scenes: every scene is a visual above the bar and words below it ---------- */
const list=rows=>`<ol class="list">${rows.map(([n,t,s,v])=>`<li>${n===""?"":`<span class="n">${n}</span>`}<span class="t"><span class="clamp">${esc(t)}</span>${s?`<small>${esc(s)}</small>`:""}</span><span class="v">${v}</span></li>`).join("")}</ol>`;
const words=(h,p,extra="")=>`<h1>${h}</h1><p class="sub">${p}</p>${extra}`;
const bars=rows=>{const max=Math.max(1,...rows.map(r=>r[1]));return rows.map(([k,n])=>`<div class="gbar"><span>${esc(k)}</span><span><i class="grow-x" style="width:${n/max*100}%"></i></span><span>${n}</span></div>`).join("")};
const hero=(n,label)=>`<div class="hero" data-count="${n}">${n}</div><p class="sub">${label}</p>`;
const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
let verdict=null,sample=null,guess=null,revealed=false,note="";

const again=`<div class="row"><button class="btn" data-act="replay">play again</button></div>`;
const S=[
{id:"start",ch:"Dropped",wait:1,talk:1,
 v:()=>`<div id="chat" role="group" aria-label="Chat with the importer"></div>`,
 w:()=>""},
{id:"chat",ch:"The interview",wait:1,talk:1,v:()=>`<div id="chat" role="group" aria-label="Chat with the judge"></div>`,w:()=>galleryHTML()+`<button class="link" data-act="skipchat">Skip the chat</button><p class="satire">tap the chat to hurry it up</p>`},
{id:"judge",ch:"The verdict",wait:1,talk:1,v:()=>`<div class="body2" id="verdictBox"></div>`,w:()=>words("Hold on","The judge is typing.")},
{id:"grades",ch:"The verdict",t:12,need:"grades",v:()=>`<div class="grid2">${["Finishing","Variety","Patience","Restraint"].map((n,i)=>{const g=verdict.grades[i]||{};return`<div>${n}<b>${esc(String(g.grade||"-").slice(0,3))}</b><small>${esc(String(g.reason||"").slice(0,70))}</small></div>`}).join("")}</div>`,w:()=>words(`Your <span>report card</span>`,"Four grades from the judge.",again)},
{id:"picks",ch:"The verdict",t:11,need:"picks",v:()=>list(verdict.picks.map((p,i)=>[i+1,p.title,p.reason,""])),w:()=>words(`${V().go} these <span>next</span>`,`Chosen from your ${V().plan} pile.`,again)}

];

/* ---------- spring (mass, tension, friction model) ---------- */
let stops=[];
function spring(fn,{tension=130,friction=22,delay=0}={}){
  if(still){fn(1);return}
  let x=0,v=0,last,t0,raf;
  const step=now=>{t0??=now;if(now-t0<delay){raf=requestAnimationFrame(step);return}
    let dt=Math.min((now-(last??now))/1000,.064);last=now;
    for(;dt>0;dt-=.004){const h=Math.min(dt,.004);v+=(tension*(1-x)-friction*v)*h;x+=v*h}
    if(Math.abs(1-x)<.001&&Math.abs(v)<.01){fn(1);return}fn(x);raf=requestAnimationFrame(step)};
  fn(0);raf=requestAnimationFrame(step);stops.push(()=>cancelAnimationFrame(raf));
}


/* ---------- player ---------- */
const PLAY='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>', PAUSE='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg>';
let cur=0,elapsed=0,paused=false,downloads=null,last=null;
const visible=()=>S.map((s,i)=>i).filter(i=>D?(!S[i].need||verdict?.[S[i].need]?.length)&&(!S[i].ok||S[i].ok()):i===0);
const timed=()=>{const s=S[cur];return !s.wait};
function drawBar(){
  $("#bar").innerHTML=visible().map(i=>`<button data-go="${i}" aria-label="Scene ${S[i].ch}" ${i===cur?'aria-current="step"':""}><i><b></b></i></button>`).join("");
  fill();
}
function fill(){$$("#bar button").forEach(b=>{const i=+b.dataset.go,s=S[i];$("b",b).style.transform=`scaleX(${i<cur?1:i>cur?0:timed()?Math.min(1,elapsed/s.t):s.id==="chat"?progress:1})`})}
function chrome(){
  const t=timed();
  $("#pause").style.visibility=t?"":"hidden";
  $("#pause").innerHTML=paused?PLAY:PAUSE;$("#pause").setAttribute("aria-label",paused?"Play":"Pause");
  $("#hint").textContent=t&&paused?"Paused. Tap to continue.":"";
}
function render(animate=true){
  const s=S[cur];stops.forEach(f=>f());stops=[];run++;hurry=false;progress=0;G={x:G.x,speed:28,target:null};
  $("#app").classList.toggle("talk",!!s.talk);
  $("#chapter").textContent=s.ch+(cur&&s.id!=="recap"&&D.sample?" · sample":"");
  $("#visual").innerHTML=s.v();$("#words").innerHTML=s.w();
  $("#visualZone").scrollTop=$("#wordsZone").scrollTop=0;
  document.body.classList.toggle("playing",s.id!=="start");
  for(const el of [$("#visual"),$("#words")]){el.classList.remove("in");void el.offsetWidth;el.classList.add("in")}
  drawBar();chrome();
  const quiet=e=>{if(e!==STOP)console.error(e)};
  rawMode=false;
  if(s.id==="start"&&entered)intro(run).catch(quiet);
  if(s.id==="chat")interview(run).catch(quiet);
  if(s.id==="judge")writeUp(run).catch(quiet);
  if(!animate)return;
  [$("#visual"),$("#words")].forEach((el,i)=>spring(p=>{el.style.opacity=Math.min(1,p);el.style.transform=p===1?"":`translateY(${(1-p)*18}px)`},{delay:i*140}));
  $$(".grow-x,.grow-y").forEach((el,i)=>spring(p=>el.style.transform=`scale${el.classList.contains("grow-x")?"X":"Y"}(${p})`,{delay:150+i*50}));
  $$("[data-count]").forEach(el=>{const to=+el.dataset.count;spring(p=>el.textContent=Math.round(to*Math.min(1,p)),{tension:110,friction:22})});
}
function go(i){
  if(i<0||i>=S.length)return;
  cur=i;elapsed=0;paused=false;render();
  try{window.history.replaceState(null,"","#"+S[i].id)}catch{}
}
const step=d=>{const v=visible(),n=v[v.indexOf(cur)+d];if(n!==undefined)go(n)};
function tick(now){
  const dt=Math.min((now-(last??now))/1000,.1);last=now;
  if(timed()&&!paused&&!document.hidden&&!$("dialog[open]")){elapsed+=dt;if(elapsed>=S[cur].t)step(1);else fill()}
  requestAnimationFrame(tick);
}
const toggle=()=>{if(!timed())return;paused=!paused;chrome()};
const say=t=>{const el=$("#status");if(el)el.textContent=t};

addEventListener("click",e=>{
  if(e.target.closest("dialog"))return;
  const b=e.target.closest("button,input,label");
  if(!b){if(S[cur].talk){hurry=true;return}if(e.target.closest("#visualZone,#wordsZone"))toggle();return}
  if(b.dataset.go)return go(+b.dataset.go);
  switch(b.dataset.act){
    case"play":verdict=null;answers={};revealed=false;guess=null;step(1);break;
    case"sample":LISTS={manga:SAMPLE,anime:SAMPLE_ANIME};sampleOn=true;MODE="both";note="sample lists loaded";rebuild();persist();verdict=null;answers={};guess=null;revealed=false;go(S.findIndex(x=>x.id==="chat"));break;
    case"skipchat":go(S.findIndex(x=>x.id==="judge"));break;
    case"next":step(1);break;
    case"retry":verdict=null;render(false);break;
    case"help":$("#help").showModal();break;
    case"replay":revealed=false;verdict=null;go(0);break;
  }
});
$("#file").onchange=async e=>{
  const fs=[...e.target.files];if(!fs.length)return;
  const msg=t=>{note=t;const el=$("#fileMsg");if(el)el.textContent=t};
  msg("reading your list");
  const got=[];
  try{for(const f of fs){const r=await readExport(f);if(!r.rows.length)throw"there is nothing in that file";got.push(r)}}
  catch(err){const m=typeof err==="string"?err:"could not read that file";if(!settleFile({error:m}))msg(m);return}
  if(sampleOn){LISTS={manga:null,anime:null};sampleOn=false}
  for(const r of got)LISTS[r.kind]=r.rows;
  MODE=LISTS.manga&&LISTS.anime?"both":got[got.length-1].kind;
  note=got.map(r=>r.kind+" list loaded").join(" and ")+(got.length===1&&pickKind&&got[0].kind!==pickKind?`. that one was a ${got[0].kind} list so it went in the ${got[0].kind} slot`:"");
  rebuild();persist();verdict=null;answers={};guess=null;revealed=false;
  if(!settleFile({got}))go(0);
};
$("#pause").onclick=toggle;
addEventListener("keydown",e=>{
  if(e.target.closest("input,dialog"))return;
  if(e.key===" "&&!e.target.closest("button")){e.preventDefault();toggle()}
  if(e.key==="ArrowRight"&&timed())step(1);
  if(e.key==="ArrowLeft")step(-1);
});
let sx=null,sy;
addEventListener("touchstart",e=>{const t=e.touches[0];sx=e.touches.length>1||e.target.closest("input,button,dialog")||t.clientX<28||t.clientX>innerWidth-28?null:t.clientX;sy=t.clientY},{passive:true});
addEventListener("touchend",e=>{if(sx===null)return;const t=e.changedTouches[0],dx=t.clientX-sx;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(t.clientY-sy)*2&&(dx>0||timed()))step(dx<0?1:-1);sx=null},{passive:true});

/* ---------- age gate (self-declared, remembered for this tab only) ---------- */
const tab={get(){try{return sessionStorage.getItem("seen")}catch{return null}},set(v){try{sessionStorage.setItem("seen",v)}catch{}}};
let entered=tab.get()==="ok";
$("#spines").innerHTML=spinesHTML();
$(".shelf").style.setProperty("--n",String(SPINES.length));
if(!entered){$("#landing").hidden=false;$("#app").inert=true}
$("#find").onclick=()=>{entered=true;tab.set("ok");$("#landing").hidden=true;$("#app").inert=false;intro(run).catch(e=>{if(e!==STOP)console.error(e)})};

/* ---------- loading ---------- */
(()=>{
  let loaded=false,shown=0;const t0=performance.now();
  const fonts=document.fonts?Promise.all([500,600,700].map(w=>document.fonts.load(`${w} 32px "Plus Jakarta Sans"`).catch(()=>{}))):Promise.resolve();
  Promise.race([fonts,new Promise(r=>setTimeout(r,3500))]).then(()=>loaded=true);
  const frame=()=>{
    const target=Math.min((performance.now()-t0)/1400,loaded?1:.9);shown+=(target-shown)*.14;if(target===1&&shown>.995)shown=1;
    $("#load").style.transform=`scaleX(${shown})`;
    if(shown<1)return requestAnimationFrame(frame);
    const i=S.findIndex(s=>"#"+s.id===location.hash&&D&&!s.need&&(!s.ok||s.ok()));requestAnimationFrame(moveGallery);go(entered?Math.max(0,i):0);$("#loader").classList.add("done");requestAnimationFrame(tick);
  };
  requestAnimationFrame(frame);
})();
