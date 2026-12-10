// @ts-nocheck
/* UI glue. The logic lives in ./lib (strict types, tested); this file wires it to the page.
   Still awaiting its own typed rewrite. */
import { norm, plain, settle, esc } from "./lib/text";
import { CAST, STOCK } from "./lib/known";
import { SAMPLE, SAMPLE_ANIME } from "./lib/samples";
import { readExport } from "./lib/mal";
import { crunch } from "./lib/stats";
import { VOCAB } from "./lib/vocab";
import { buildRoast, delta, duel, scanFlags, stuckOn } from "./lib/engine";
import { loadMeta, pickIds } from "./lib/meta";
import { SPINES, spinesHTML } from "./lib/spines";
import { buildScenes } from "./ui/scenes";
import { words } from "./ui/views";

const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
const quiet=e=>{if(e!==STOP)console.error(e)};

/* ---------- one list at a time, kept in memory only: nothing is saved ---------- */
let D=null,SHOWS=STOCK,KIND="anime",META={},pickKind=null,sampleOn=false;
const V=()=>VOCAB[KIND];
function useList(rows){
  D=crunch(rows);
  const names=[...new Set(D.named.slice().sort((a,b)=>b.read-a.read).map(x=>x.t))].slice(0,14);
  for(const t of STOCK)if(names.length<10&&!names.includes(t))names.push(t);
  SHOWS=names;
}
{ /* ?sample or ?sample=manga loads the demo list so the flow can be tried without a file */
  const p=new URLSearchParams(location.search);
  if(p.has("sample")){KIND=p.get("sample")==="manga"?"manga":"anime";const ty=KIND==="manga"?"m":"a";useList((KIND==="manga"?SAMPLE:SAMPLE_ANIME).map(r=>[r[0],r[1],r[2],r[3],r[4]??0,ty]));sampleOn=true}
}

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
    else if(!still&&!$(".gallery.focus"))G.x+=G.speed*dt;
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
  const el=put("msg");await wait(Math.min(1200,500+String(text).length*10),id);await type(el,text,id);await wait(pause*.55,id);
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

/* ---------- the intro: pick a list and import it, all inside the chat ---------- */
let fileWaiter=null;
function settleFile(r){if(!fileWaiter)return false;const w=fileWaiter;fileWaiter=null;w.box.remove();w.resolve(r);return true}
/* the import buttons are real <label for="file"> so the file picker opens from the tap itself (iOS blocks it otherwise) */
function chooseList(id,withQuestion){
  return new Promise((resolve,reject)=>{
    const box=put("replies",`<label class="reply" for="file" data-kind="anime">Import Anime</label><label class="reply" for="file" data-kind="manga">Import Manga</label>`+(withQuestion?`<button class="reply" data-q="1">how would you know whats good?</button>`:""));
    const t=setInterval(()=>{if(id!==run){clearInterval(t);fileWaiter=null;reject(STOP)}},300);
    const done=v=>{clearInterval(t);fileWaiter=null;box.remove();resolve(v)};
    box.addEventListener("click",e=>{const l=e.target.closest("[data-kind]");if(l)pickKind=l.dataset.kind;if(e.target.closest("[data-q]"))done({q:1})});
    fileWaiter={box,resolve:done};
  });
}
async function intro(id){
  rawMode=true;
  const begin=()=>{rawMode=false;verdict=null;answers={};go(S.findIndex(x=>x.id==="chat"))};
  await wait(900,id); /* a beat of silence after Find Out, then the typing indicator */
  if(D&&sampleOn){await say_("sample list loaded. skipping the import",id,300);return begin()}
  await say_("hi im an ai that scans your MyAnimeList.\ni will scan your stuff and tell you exactly what i think.",id,350);
  await say_("i will not save your data or anything.\ni only look up your titles on MyAnimeList and forget you.",id,350);
  let withQuestion=true;
  for(;;){
    const r=await chooseList(id,withQuestion);
    if(r.q){
      await say_("i have seen every list on this site\nyours will not be the one that changes my mind",id,400);
      await say_("can you just import your list already?",id,300);
      withQuestion=false;continue;
    }
    if(r.error){await say_(`${r.error}. try again`,id,300);continue}
    put("me").textContent=r.got[0].kind==="manga"?"Import Manga":"Import Anime";
    break;
  }
  await wait(700,id);
  begin();
}

/* ---------- the interview ---------- */
let answers={};
/* batches fill META as they arrive, so giving up after the deadline still keeps whatever MyAnimeList had answered by then */
const fetchMeta=()=>{META={};return loadMeta(KIND,pickIds(D),{into:META}).then(()=>META)};
/* the scan: counts through your list, flashes real titles (unlisted ones stay blacked out), pins a flag each time it finds something, then asks MyAnimeList about your titles */
async function scan(id,metaP){
  hurry=false;
  const v=V(),n=D.total;
  const finds=[
    [.18,D.planned.length&&`${D.planned.length} sitting in ${v.plan}`],
    [.38,D.quick&&`${D.quick} dropped by ${v.unit1} 3`],
    [.58,D.close.length&&`${D.close.length} abandoned at the finish line`],
    [.76,D.tropes[0]&&`${D.tropes[0].n} ${D.tropes[0].k} titles`],
    [.9,D.dropAvg&&`you quit after ${D.dropAvg} ${D.dropAvg===1?v.unit1:v.unit} on average`],
    [.97,D.longest&&`one title is ${D.longest.t.length} characters long`]].filter(f=>f[1]);
  const box=put("scan",`<div class="sh"><span>scanning your ${v.noun} list</span><b class="sn">0</b></div><div class="scur">&nbsp;</div><div class="sfind"></div>`);
  const nEl=$(".sn",box),cur=$(".scur",box),fd=$(".sfind",box),steps=Math.min(36,Math.max(12,n));
  const pin=t=>{const d=document.createElement("div");d.innerHTML=`<b>flag</b>${esc(t)}`;fd.append(d);$("#chat").scrollTop=$("#chat").scrollHeight};
  let shown=0;
  for(let k=1;k<=steps;k++){
    const p=k/steps,x=D.all[Math.min(n-1,Math.floor(p*n))];
    nEl.textContent=Math.round(p*n);
    cur.textContent=x.k?x.t:"▒".repeat(8+(k*5)%9);
    while(shown<finds.length&&finds[shown][0]<=p){pin(finds[shown][1]);shown++}
    await wait(80,id);
  }
  cur.textContent="asking myanimelist";$(".sh span",box).textContent="looking up your titles";
  const meta=await Promise.race([metaP,new Promise(r=>setTimeout(()=>r(META),12000))]);
  alive(id);
  const got=Object.keys(meta).length,asked=pickIds(D).length;
  const extra=asked?(got?[`myanimelist knew ${got} of ${asked} titles`,...scanFlags({D,meta,answers:{},v,kind:KIND,seed:0})]:["myanimelist did not answer so im going on instinct"]):[];
  for(const t of extra){pin(t);await wait(350,id)}
  cur.textContent="done";$(".sh span",box).textContent="scan complete";
  await wait(500,id);
  return finds.length+extra.length;
}
async function interview(id){
  answers={};
  const v=V(),metaP=fetchMeta();
  const trope=D.tropes[0],stuck=stuckOn(D);
  let i;

  gallery("scan");const flags=await scan(id,metaP);gallery("drift");
  await say_(flags?`${flags} red flags and i have barely started`:"no red flags yet which is somehow a red flag",id,700);
  await say_("lol",id,500);await say_("oh this is {tragic|chopped as hell}",id,500);
  await say_("okay hold the fuck up",id,800);
  await say_(`${D.total} ${v.noun} on this list and you finished ${D.done.length}?`,id,200);
  const fin=["I share this account with someone else",`I am still ${v.ing} the rest`,"Finishing is for quitters"];
  i=await ask(fin.map(x=>[x]),id);answers.finishing=fin[i];
  await say_(["yeah totally the other person has the same {awful|dogshit} habits as you",`still ${v.ing} ${D.reading.length} things at once sure and i {am a scholar|know ball}`,"said with {confidence|your whole chest} by someone who finishes {nothing|fuck all}"][i],id,900);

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

  gallery("drift");await say_(`you have ${D.reading.length} series marked as ${v.ing}`,id);
  await say_("u okay?",id,200);
  const fine=["I'm fine","I'm locked in","Don't worry about it"];
  i=await ask(fine.map(x=>[x]),id);answers.reading=fine[i];
  await say_([`fine is crazy with ${D.reading.length} bookmarks {open|screaming at you}`,"locked in to what exactly all of them {at once|at the same damn time}",`i am {worried|worried as hell} about your bookmarks specifically`][i],id,900);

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

  const have=new Set(D.all.map(x=>norm(x.t)));
  const cast=[...CAST.filter(c=>have.has(norm(c.t))),...CAST.filter(c=>!have.has(norm(c.t)))].slice(0,3);
  await say_("quick. choose fast.",id,300);await say_("Kiss, Marry, Kill.",id,200);
  const k=await kmk(cast,id);answers.kmk={kiss:k.Kiss.c,marry:k.Marry.c,kill:k.Kill.c};
  gallery("stop",k.Kill.t);await say_("oh… you went there",id,900);
  await say_(`you killed ${k.Kill.c}? ${k.Kill.kill}`,id);
  gallery("stop",k.Marry.t);await say_(`and marrying ${k.Marry.c}? ${k.Marry.marry}`,id,900);

  gallery("drift");await say_("have you been to Anime Expo?",id,200);
  i=await ask([["No"],["Yes"],["I attend from my bed"]],id);
  answers.expo=["No","Yes","From bed"][i];
  await say_(["no shit you barely leave your {house|room}",`so you queued for hours and still cannot get through a {backlog|damn backlog}`,"bed rotting at a professional level your mattress knows your whole {list|damn list}"][i],id,900);
  await say_("okay ive seen {enough|too much shit}",id,600);await say_(`writing your {review|obituary as a ${v.doer}}`,id,900);
  go(S.findIndex(x=>x.id==="judge"));
}

/* ---------- the verdict: written by the engine from your list, your answers and MyAnimeList ---------- */
async function writeUp(id){
  const box=$("#verdictBox");
  if(!verdict){
    box.innerHTML='<p></p>';await type(box.firstChild,"{destroying|reviewing} you one sec",id);await wait(500,id);
    verdict=buildRoast({D,meta:META,answers,v:V(),kind:KIND,seed:Math.floor(Math.random()*2**31),now:Date.now()});
    alive(id);
  }
  const v=verdict;box.innerHTML="";hurry=false;
  for(const t of v.body){const p=document.createElement("p");box.append(p);await type(p,t,id,14);await wait(300,id)}
  $("#words").innerHTML=words(`<span class="vt">${esc(v.title)}</span>`,"",navHTML());
}

/* a second list: a friend's (duel) or an older export of yours (delta). Everything stays on this device. */
let second={phase:"idle"};
async function writeVersus(id){
  const box=$("#versusBox");if(!box||!second.result)return;
  box.innerHTML="";hurry=false;
  for(const t of second.result.body){const p=document.createElement("p");box.append(p);await type(p,t,id,14);p.scrollIntoView({block:"nearest",behavior:still?"auto":"smooth"});await wait(300,id)}
}
async function compare(mode){
  const s=second;if(!s.stats)return;
  /* ask MyAnimeList about the second list's titles too, but never keep the person waiting long for it */
  await Promise.race([loadMeta(KIND,pickIds(s.stats,60),{into:META}),new Promise(r=>setTimeout(r,4000))]);
  const inp={a:D,b:s.stats,meta:META,kind:KIND,v:V(),seed:Math.floor(Math.random()*2**31)};
  second={phase:"done",stats:s.stats,result:(mode==="duel"?duel:delta)(inp)};
  render();
}

/* ---------- scenes: the registry lives in ./ui/scenes (typed and tested); this file only drives it ---------- */
let verdict=null;
const S=buildScenes({roast:()=>verdict,vocab:V,gallery:galleryHTML,second:()=>second});
/* the button row under a scene: where to go next, and a way out */
function navHTML(){
  const v=visible(),n=v[v.indexOf(cur)+1],judge=S[cur].id==="judge";
  const next=n!==undefined?`<button class="btn solid" data-act="next">${esc(S[n].label)}</button>`:"";
  const replay=!judge||n===undefined?`<button class="btn" data-act="replay">play again</button>`:"";
  return `<div class="row">${next}${replay}</div>`;
}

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

/* ---------- scenes ---------- */
let cur=0;
const visible=()=>S.map((s,i)=>i).filter(i=>D?(!S[i].need||S[i].need(verdict)):i===0);
function render(animate=true){
  const s=S[cur];stops.forEach(f=>f());stops=[];run++;hurry=false;G={x:G.x,speed:28,target:null};
  $("#app").classList.toggle("talk",!!s.talk);
  $("#visual").innerHTML=s.v();$("#words").innerHTML=s.w()+(s.nav?navHTML():"");
  $("#visualZone").scrollTop=$("#wordsZone").scrollTop=0;
  rawMode=false;
  if(s.id==="start"&&entered)intro(run).catch(quiet);
  if(s.id==="chat")interview(run).catch(quiet);
  if(s.id==="judge")writeUp(run).catch(quiet);
  if(s.id==="versus"&&second.phase==="done")writeVersus(run).catch(quiet);
  if(!animate)return;
  [$("#visual"),$("#words")].forEach((el,i)=>spring(p=>{el.style.opacity=Math.min(1,p);el.style.transform=p===1?"":`translateY(${(1-p)*18}px)`},{delay:i*140}));
  $$(".grow-x,.grow-y").forEach((el,i)=>spring(p=>el.style.transform=`scale${el.classList.contains("grow-x")?"X":"Y"}(${p})`,{delay:150+i*50}));
}
function go(i){if(i<0||i>=S.length)return;cur=i;render()}
const step=d=>{const v=visible(),n=v[v.indexOf(cur)+d];if(n!==undefined)go(n)};

addEventListener("click",e=>{
  if(e.target.closest("dialog"))return;
  const b=e.target.closest("button,input,label");
  if(!b){if(S[cur].talk)hurry=true;return}
  switch(b.dataset.act){
    case"skipchat":go(S.findIndex(x=>x.id==="judge"));break;
    case"next":step(1);break;
    case"duel":case"delta":compare(b.dataset.act).catch(quiet);break;
    case"replay":verdict=null;answers={};D=null;META={};second={phase:"idle"};sampleOn=false;go(0);break;
  }
});
$("#file").onchange=async e=>{
  const f=e.target.files?.[0];e.target.value="";if(!f)return;
  try{
    const r=await readExport(f);if(!r.rows.length)throw"there is nothing in that file";
    KIND=r.kind;sampleOn=false;META={};useList(r.rows);verdict=null;answers={};
    settleFile({got:[r]});
  }catch(err){settleFile({error:typeof err==="string"?err:"could not read that file"})}
};

$("#file2").onchange=async e=>{
  const f=e.target.files?.[0];e.target.value="";if(!f)return;
  try{
    const r=await readExport(f);if(!r.rows.length)throw"there is nothing in that file";
    if(r.kind!==KIND)throw`that is ${r.kind==="manga"?"a manga":"an anime"} list and the first one was ${KIND==="manga"?"manga":"anime"}`;
    second={phase:"loaded",stats:crunch(r.rows)};
  }catch(err){second={phase:"error",msg:typeof err==="string"?err:"could not read that file"}}
  render(false);
};

/* ---------- landing: Find Out starts the chat ---------- */
const tab={get(){try{return sessionStorage.getItem("seen")}catch{return null}},set(v){try{sessionStorage.setItem("seen",v)}catch{}}};
let entered=tab.get()==="ok";
document.body.classList.toggle("entered",entered);
$("#spines").innerHTML=spinesHTML();
$(".shelf").style.setProperty("--n",String(SPINES.length));
if(!entered){$("#landing").hidden=false;$("#app").inert=true}
$("#find").onclick=()=>{entered=true;tab.set("ok");document.body.classList.add("entered");$("#landing").hidden=true;$("#app").inert=false;intro(run).catch(quiet)};

/* ---------- loading ---------- */
(()=>{
  const fonts=document.fonts?Promise.all(['300 32px "Newsreader"','500 16px "JetBrains Mono"','700 16px "JetBrains Mono"'].map(f=>document.fonts.load(f).catch(()=>{}))):Promise.resolve();
  Promise.race([fonts,new Promise(r=>setTimeout(r,2500))]).then(()=>{
    requestAnimationFrame(moveGallery);go(0);$("#loader").classList.add("done");
  });
})();
