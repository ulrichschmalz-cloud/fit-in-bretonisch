/* Fit in … Bretonisch – interaktive Panels
   Authentische Stimmen: Lingua Libre (Wikimedia Commons, Muttersprachler/innen), zur Laufzeit gesucht.
   Keine Computerstimme. */
(function(){
"use strict";
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
const el = (tag, attrs={}, ...kids) => { const e=document.createElement(tag);
  for (const [k,v] of Object.entries(attrs)) { if(k==="class") e.className=v; else if(k==="html") e.innerHTML=v; else if(k.startsWith("on")) e.addEventListener(k.slice(2),v); else e.setAttribute(k,v); }
  for (const k of kids) if(k!=null) e.append(k.nodeType?k:document.createTextNode(k)); return e; };
const shuffle = a => { a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
const norm = s => (s||"").toLowerCase().replace(/[’‘`´]/g,"'").replace(/[„“”"«»]/g,"").replace(/[.!?,;:…–—-]/g," ").replace(/\s+/g," ").trim();

/* ---------- Speicher (nur Komfort, darf fehlen) ---------- */
const store = {
  get(k, d){ try{ const v=localStorage.getItem("fib:"+k); return v==null?d:JSON.parse(v);}catch(e){return d;} },
  set(k, v){ try{ localStorage.setItem("fib:"+k, JSON.stringify(v)); }catch(e){} }
};
function addXP(n){ const x=store.get("xp",0)+n; store.set("xp",x); const b=$("#xp"); if(b){ b.textContent=x+" XP"; b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); } }
function markDone(lesson, mod){ const d=store.get("done:"+lesson,{}); if(!d[mod]){ d[mod]=1; store.set("done:"+lesson,d); addXP(10);} renderProgress(); }
function renderProgress(){ const L=window.LESSON; if(!L) return; const d=store.get("done:"+L.n,{}); const mods=$$("[data-mod]").map(s=>s.dataset.mod);
  const n=mods.filter(m=>d[m]).length; const bar=$("#progress i"); if(bar) bar.style.width=(100*n/Math.max(1,mods.length))+"%";
  const t=$("#progress-t"); if(t) t.textContent=n+" / "+mods.length+" Stationen";
  if(n===mods.length && mods.length){ const b=$("#badge"); if(b) b.hidden=false; store.set("lesson-complete:"+L.n,1);} }

/* ---------- Authentische Aufnahmen: Lingua Libre über Wikimedia Commons ---------- */
const API="https://commons.wikimedia.org/w/api.php";
const audioCache = {};
function lookupTerm(w){ return w.split(" / ")[0].replace(/\(.*?\)/g,"").replace(/[?!…]/g,"").replace(/\s+/g," ").trim(); }
async function findRecording(word){
  const w = lookupTerm(word); const key=norm(w);
  if(audioCache[key]!==undefined) return audioCache[key];
  const cached = store.get("ll:"+key, null); if(cached){ audioCache[key]=cached; return cached; }
  let found=null;
  const queries = [
    'intitle:"LL-Q12107 (bre)" ' + w.split(/\s+/).map(x=>'intitle:"'+x+'"').join(" "),
    'intitle:"LL-Q12107 (bre)" ' + w.replace(/['’]/g," ")
  ];
  for(const q of queries){
    if(found) break;
    try{
      const url = API+"?action=query&format=json&origin=*&list=search&srnamespace=6&srlimit=50&srsearch="+encodeURIComponent(q);
      const r = await fetch(url); const j = await r.json();
      const hits = (j.query && j.query.search) || [];
      for(const h of hits){
        const m = h.title.match(/^File:LL-Q12107 \(bre\)-(.+?)-(.+)\.(wav|ogg|oga|mp3|flac|webm)$/i);
        if(!m) continue;
        if(norm(m[2].replace(/_/g," "))===key){ found={file:h.title.slice(5), speaker:m[1]}; break; }
      }
    }catch(e){ /* nächste Abfrage */ }
  }
  audioCache[key]=found; if(found) store.set("ll:"+key, found); return found;
}
function tempo(){ return parseFloat(store.get("tempo", (window.LESSON&&window.LESSON.tempo)||1)); }
let current=null;
async function play(word, btn, info){
  if(btn) btn.classList.add("loading");
  const rec = await findRecording(word);
  if(btn) btn.classList.remove("loading");
  if(!rec){
    if(btn) btn.classList.add("missing");
    if(info){ const w=encodeURIComponent(lookupTerm(word));
      info.innerHTML = 'Keine Lingua-Libre-Aufnahme gefunden. Echte Stimmen: <a target="_blank" rel="noopener" href="https://forvo.com/word/'+w+'/#br">Forvo</a> · <a target="_blank" rel="noopener" href="https://br.wiktionary.org/wiki/'+w+'">Wikeriadur</a>'; }
    return false; }
  if(current){ try{current.pause();}catch(e){} }
  const a = new Audio("https://commons.wikimedia.org/wiki/Special:FilePath/"+encodeURIComponent(rec.file));
  a.preservesPitch = true; a.mozPreservesPitch = true; a.webkitPreservesPitch = true;
  a.playbackRate = tempo(); current=a;
  if(btn){ btn.classList.add("playing"); a.onended=()=>btn.classList.remove("playing"); a.onerror=()=>{btn.classList.remove("playing"); btn.classList.add("missing");}; }
  if(info){ info.innerHTML = 'Stimme: <b>'+rec.speaker+'</b> · <a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(rec.file)+'">Lingua Libre / Wikimedia Commons</a> (freie Lizenz, s. Dateiseite)'; }
  try{ await a.play(); }catch(e){ if(btn) btn.classList.remove("playing"); }
  return true;
}
window.FIBplay = play;

function speakerBtn(word, info){ return el("button",{class:"spk", title:"Muttersprachliche Aufnahme abspielen", "aria-label":"Anhören: "+word, onclick:(ev)=>{ev.stopPropagation(); play(word, ev.currentTarget, info);}},"🔊"); }

/* ---------- Tempo-Regler ---------- */
function tempoControl(){
  const box = el("div",{class:"tempo"}, el("span",{},"Tempo der Aufnahmen: "));
  [["0.75","langsam"],["0.9","lernfreundlich"],["1","natürlich"]].forEach(([v,l])=>{
    const b=el("button",{class:"chip"+(Math.abs(tempo()-v)<.01?" on":""), onclick:()=>{store.set("tempo",parseFloat(v)); $$(".tempo .chip").forEach(c=>c.classList.remove("on")); b.classList.add("on");}}, l+" ("+v.replace(".",",")+"×)");
    box.append(b); });
  box.append(el("small",{}," Die Stimme bleibt echt – nur das Abspieltempo ändert sich."));
  return box;
}

/* ---------- Module ---------- */
function section(mod, icon, title, sub){ const s=el("section",{class:"card", "data-mod":mod, id:mod}, el("h2",{}, el("span",{class:"ic"},icon), title), sub?el("p",{class:"sub"},sub):null); return s; }

function modListen(L){
  const s=section("hoeren","🎧","Selaou! – Hörkarten","Tippe auf 🔊: Du hörst Muttersprachler/innen aus dem Projekt Lingua Libre.");
  s.append(tempoControl());
  const info=el("p",{class:"info"},"");
  const grid=el("div",{class:"vgrid"});
  let played=0;
  L.vocab.forEach(([br,de])=>{
    const card=el("div",{class:"vcard"}, el("div",{class:"br"},br), el("div",{class:"de"},de));
    const b=speakerBtn(br, info); b.addEventListener("click",()=>{ if(++played>=5) markDone(L.n,"hoeren"); });
    card.prepend(b); grid.append(card); });
  s.append(grid, info);
  return s;
}

function modDialog(L){
  const s=section("dialog","🗣️", L.n===21?"Lesetext":"Dialog","Lies laut mit. Tippe auf ein Wort, um es von einer Muttersprachlerin / einem Muttersprachler zu hören. Nimm dich dann selbst auf.");
  const info=el("p",{class:"info"},"");
  const box=el("div",{class:"dialog"});
  L.dialog.forEach(([sp,br,de])=>{
    const words=el("span",{class:"words"});
    br.split(/(\s+)/).forEach(tok=>{ if(/^\s+$/.test(tok)){words.append(tok);return;}
      const clean=tok.replace(/^[„“"«(]+|[”“"».,!?…:;)]+$/g,"");
      if(!clean){words.append(tok);return;}
      words.append(el("span",{class:"w", onclick:(ev)=>play(clean, ev.currentTarget, info)}, tok)); });
    const tr=el("span",{class:"tr", hidden:""}, de);
    box.append(el("div",{class:"line"}, el("b",{class:"sp"},sp), el("div",{}, words, tr)));
  });
  const t=el("button",{class:"btn ghost", onclick:()=>{ $$(".dialog .tr",s).forEach(x=>x.hidden=!x.hidden); }},"Übersetzung ein/aus");
  s.append(box, t, info, recorder(()=>markDone(L.n,"dialog")));
  s.append(el("p",{class:"hint"}, "Ganze Sätze in natürlichem Sprechtempo hörst du im Kulturvideo dieser Lektion (unten)."));
  return s;
}

function recorder(onDone){
  const wrap=el("div",{class:"rec"});
  let mr=null, chunks=[], url=null;
  const status=el("span",{class:"rstat"},"");
  const btn=el("button",{class:"btn", onclick:async()=>{
    if(mr && mr.state==="recording"){ mr.stop(); return; }
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      mr=new MediaRecorder(stream); chunks=[];
      mr.ondataavailable=e=>chunks.push(e.data);
      mr.onstop=()=>{ stream.getTracks().forEach(t=>t.stop()); if(url) URL.revokeObjectURL(url); url=URL.createObjectURL(new Blob(chunks)); playB.disabled=false; btn.textContent="🎙️ Neu aufnehmen"; status.textContent="Fertig – hör dich an!"; onDone&&onDone(); };
      mr.start(); btn.textContent="⏹️ Stopp"; status.textContent="Aufnahme läuft …";
    }catch(e){ status.textContent="Mikrofon nicht verfügbar – lies einfach laut."; onDone&&onDone(); }
  }},"🎙️ Mich aufnehmen");
  const playB=el("button",{class:"btn ghost", disabled:"", onclick:()=>{ if(url) new Audio(url).play(); }},"▶️ Meine Aufnahme");
  wrap.append(btn, playB, status); return wrap;
}

function modCards(L){
  const s=section("karten","🃏","Karteikarten","Erst überlegen, dann umdrehen. Was du noch nicht kannst, kommt wieder.");
  let deck=shuffle(L.vocab.map((v,i)=>i)); let known=0;
  const front=el("div",{class:"face front"}), back=el("div",{class:"face back"});
  const card=el("div",{class:"flip", tabindex:"0", onclick:()=>card.classList.toggle("turned")}, front, back);
  const cnt=el("span",{class:"count"});
  const info=el("p",{class:"info"},"");
  function show(){ if(!deck.length){ front.innerHTML="<div class='big'>Gwellañ! 🎉</div><div>Alle Karten gewusst.</div>"; back.textContent=""; cnt.textContent=""; markDone(L.n,"karten"); return; }
    const [br,de]=L.vocab[deck[0]]; card.classList.remove("turned");
    front.innerHTML="<small>Deutsch</small><div class='big'></div>"; $(".big",front).textContent=de;
    back.innerHTML="<small>Brezhoneg</small><div class='big'></div>"; $(".big",back).textContent=br; back.append(speakerBtn(br, info));
    cnt.textContent=(L.vocab.length-deck.length)+" / "+L.vocab.length+" gewusst"; }
  const yes=el("button",{class:"btn ok", onclick:()=>{deck.shift(); show();}},"✔ Gewusst");
  const no=el("button",{class:"btn ghost", onclick:()=>{deck.push(deck.shift()); show();}},"↻ Nochmal");
  s.append(card, el("div",{class:"row"}, no, yes, cnt), info); show(); return s;
}

function mcBlock(qs, onAll){
  const box=el("div",{class:"mc"}); let right=0, answered=0;
  qs.forEach((q,qi)=>{
    const opts=shuffle(q.opts.map((o,i)=>({o,ok:i===q.ok})));
    const fb=el("div",{class:"fb"});
    const row=el("div",{class:"opts"});
    opts.forEach(({o,ok})=>row.append(el("button",{class:"opt", onclick:(ev)=>{
      if(row.dataset.done) return; row.dataset.done=1; answered++;
      ev.currentTarget.classList.add(ok?"right":"wrong");
      if(ok){ right++; fb.textContent="Mat-tre! ✔"; addXP(2);} else { fb.textContent="Ket … Richtig ist: "+q.opts[q.ok]; $$(".opt",row).forEach(b=>{ if(b.textContent===q.opts[q.ok]) b.classList.add("right");}); }
      if(answered===qs.length) onAll&&onAll(right);
    }}, o)));
    box.append(el("div",{class:"q"}, el("p",{}, (qi+1)+". "+q.q), row, fb)); });
  return box;
}

function modQuiz(L){
  const s=section("quiz","✅","Quiz","Wähle die richtige Antwort.");
  const V=L.vocab; const qs=[];
  shuffle(V.map((v,i)=>i)).slice(0,Math.min(8,V.length)).forEach((i,k)=>{
    const others=shuffle(V.map((v,j)=>j).filter(j=>j!==i)).slice(0,3);
    if(k%2===0) qs.push({q:"Wie heißt „"+V[i][1]+"“ auf Bretonisch?", opts:[V[i][0],...others.map(j=>V[j][0])], ok:0});
    else qs.push({q:"Was bedeutet „"+V[i][0]+"“?", opts:[V[i][1],...others.map(j=>V[j][1])], ok:0});
  });
  const res=el("p",{class:"result"});
  s.append(mcBlock(qs, r=>{ res.textContent=r+" von "+qs.length+" richtig."+(r>=qs.length*0.75?" Dispar!":" Probier es gleich noch einmal!"); markDone(L.n,"quiz"); }), res,
    el("button",{class:"btn ghost", onclick:()=>{ s.replaceWith(modQuiz(L)); renderProgress(); }},"Neue Fragen"));
  return s;
}

function modGaps(L){
  const s=section("luecken","✍️","Schreibtraining","Tippe die Lösung ein. Groß-/Kleinschreibung und Satzzeichen sind egal, Mutationen nicht!");
  L.ex.forEach(ex=>{
    s.append(el("h3",{},ex.t));
    ex.items.forEach(([p,a])=>{
      const inp=el("input",{type:"text", autocomplete:"off", autocapitalize:"off", spellcheck:"false", "aria-label":p});
      const fb=el("span",{class:"fb"});
      const check=()=>{ const ok = norm(inp.value)===norm(a) || norm(a).split(" / ").includes(norm(inp.value));
        inp.classList.toggle("right",ok); inp.classList.toggle("wrong",!ok);
        fb.textContent= ok?"✔":"→ "+a; if(ok) addXP(1); };
      inp.addEventListener("keydown",e=>{ if(e.key==="Enter") check(); });
      s.append(el("div",{class:"gap"}, el("label",{},p), inp, el("button",{class:"btn small", onclick:check},"prüfen"), fb));
    });
  });
  s.append(el("button",{class:"btn ok", onclick:()=>markDone(L.n,"luecken")},"Fertig ✔"));
  return s;
}

function modOrder(L){
  const s=section("satzbau","🧩","Satzbau","Tippe die Wörter in der richtigen Reihenfolge an.");
  const lines=L.dialog.map(d=>d[1]).filter(t=>{const n=t.split(/\s+/).length; return n>=4 && n<=10;}).slice(0,3);
  let solved=0;
  lines.forEach(line=>{
    const target=line.split(/\s+/);
    const pool=el("div",{class:"pool"}), out=el("div",{class:"built"}), fb=el("div",{class:"fb"});
    shuffle(target.map((w,i)=>({w,i}))).forEach(({w})=>pool.append(el("button",{class:"tok", onclick:(ev)=>{ out.append(ev.currentTarget); test(); }}, w)));
    out.addEventListener("click",ev=>{ if(ev.target.classList.contains("tok")){ pool.append(ev.target); fb.textContent=""; }});
    function test(){ if(pool.children.length) return; const got=$$(".tok",out).map(b=>b.textContent).join(" ");
      if(got===target.join(" ")){ fb.textContent="Mat-tre! ✔"; out.classList.add("right"); addXP(3); if(++solved===lines.length) markDone(L.n,"satzbau"); }
      else { fb.textContent="Noch nicht – tippe auf Wörter, um sie zurückzulegen."; } }
    s.append(el("div",{class:"order"}, out, pool, fb));
  });
  if(!lines.length) s.hidden=true;
  return s;
}

const MUT=[["ma + tad","ma zad",["ma dad","ma tad"]],["ma + kazh","ma c'hazh",["ma gazh","ma kazh"]],["ma + penn","ma fenn",["ma benn","ma penn"]],
 ["da + tad","da dad",["da zad","da tad"]],["da + mamm","da vamm",["da mamm","da famm"]],["da + breur","da vreur",["da breur","da preur"]],["da + kazh","da gazh",["da c'hazh","da kazh"]],
 ["da + gwele (Bett)","da wele",["da gwele","da kwele"]],["he + tad","he zad",["he dad","he tad"]],["ho + breur","ho preur",["ho vreur","ho breur"]],["ho + gwele","ho kwele",["ho wele","ho gwele"]],
 ["ar + mamm (f)","ar vamm",["ar mamm","ar famm"]],["ar + kazh (m)","ar c'hazh",["ar gazh","ar kazh"]],["ur + bag (f)","ur vag",["ur bag","ur pag"]],["daou + kilometr","daou gilometr",["daou c'hilometr","daou kilometr"]],
 ["tri + kilometr","tri c'hilometr",["tri gilometr","tri kilometr"]],["da + Brest","da Vrest",["da Brest","da Prest"]],["o + mont","o vont",["o mont","o font"]],["o + dont","o tont",["o zont","o dont"]],
 ["a + komz","a gomz",["a komz","a c'homz"]],["a + plij","a blij",["a plij","a fij"]],["e (Partikel) + deskez","e teskez",["e zeskez","e deskez"]],["pa + dont (deuas)","pa zeuas",["pa deuas","pa teuas"]],
 ["ur vag + bihan","ur vag vihan",["ur vag bihan","ur vag pihan"]],["daou + bloaz","daou vloaz",["daou bloaz","daou ploaz"]]];
function modMut(L){
  if(L.n<4) return null;
  const s=section("mutation","🔁","Mutations-Trainer","Welche Form ist richtig? Mutationen werden mit Übung automatisch.");
  const qs=shuffle(MUT).slice(0,6).map(([q,ok,wr])=>({q:q+" → ?", opts:[ok,...wr], ok:0}));
  const res=el("p",{class:"result"});
  s.append(mcBlock(qs, r=>{ res.textContent=r+" / "+qs.length+" richtig."; markDone(L.n,"mutation"); }), res,
    el("button",{class:"btn ghost", onclick:()=>{ s.replaceWith(modMut(L)); renderProgress(); }},"Neue Runde"));
  return s;
}

function modCulture(L){
  const c=L.cult;
  const s=section("kultur","🏛️","Kultur: "+c.t, "");
  s.append(el("p",{html:c.text}));
  s.append(el("a",{class:"btn video", href:c.url, target:"_blank", rel:"noopener"},"▶ "+c.label));
  s.append(el("h3",{},"Kultur-Check"));
  const qs=c.mc.map(([q,o,ok])=>({q,opts:o,ok}));
  s.append(mcBlock(qs, ()=>markDone(L.n,"kultur")));
  return s;
}

/* ---------- Seitenaufbau Lektion ---------- */
function buildLesson(){
  const L=window.LESSON; const main=$("#app");
  main.append(modListen(L), modDialog(L), modCards(L), modQuiz(L), modGaps(L), modOrder(L));
  const m=modMut(L); if(m) main.append(m);
  main.append(modCulture(L));
  const xp=$("#xp"); if(xp) xp.textContent=store.get("xp",0)+" XP";
  renderProgress();
}

/* ---------- Hör-Diktat (Klausuren) ---------- */
function buildDictation(){
  const D=window.DICTATION; const main=$("#app");
  const s=section("diktat","🎧","Hör-Diktat",D.intro);
  s.append(tempoControl());
  const info=el("p",{class:"info"},"");
  const list=el("ol",{class:"dict"});
  D.words.forEach((w,i)=>{ let n=0; const cnt=el("span",{class:"count"},"3 × übrig");
    const b=el("button",{class:"spk big", onclick:async(ev)=>{ if(n>=3) return; n++; cnt.textContent=(3-n)+" × übrig"; if(n>=3) ev.currentTarget.disabled=true; await play(w, ev.currentTarget, info); }},"🔊 Wort "+(i+1));
    list.append(el("li",{}, b, cnt)); });
  const sol=el("ol",{class:"sol", hidden:""}); D.words.forEach(w=>sol.append(el("li",{},w)));
  s.append(list, info, el("button",{class:"btn ghost", onclick:()=>{ if(confirm("Erst fertig schreiben! Lösung jetzt anzeigen?")) sol.hidden=false; }},"Lösung anzeigen (nach der Klausur)"), sol);
  main.append(s);
}

/* ---------- Übersicht ---------- */
function buildIndex(){
  $$("[data-lesson]").forEach(a=>{ const n=a.dataset.lesson; if(store.get("lesson-complete:"+n,0)) a.classList.add("complete"); });
  const xp=$("#xp"); if(xp) xp.textContent=store.get("xp",0)+" XP";
}

document.addEventListener("DOMContentLoaded",()=>{
  if(window.LESSON) buildLesson(); else if(window.DICTATION) buildDictation(); else buildIndex();
});
})();
