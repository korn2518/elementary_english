
let DATA = null;
const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");
const LNAME = {a:"ay",b:"bee",c:"see",d:"dee",e:"ee",f:"eff",g:"gee",h:"aitch",i:"eye",j:"jay",k:"kay",l:"el",m:"em",n:"en",o:"oh",p:"pee",q:"cue",r:"are",s:"ess",t:"tee",u:"you",v:"vee",w:"double you",x:"ex",y:"why",z:"zee"};
const LIPA = {a:"eɪ",b:"bi",c:"si",d:"di",e:"i",f:"ɛf",g:"dʒi",h:"eɪtʃ",i:"aɪ",j:"dʒeɪ",k:"keɪ",l:"ɛl",m:"ɛm",n:"ɛn",o:"oʊ",p:"pi",q:"kju",r:"ɑr",s:"ɛs",t:"ti",u:"ju",v:"vi",w:"ˈdʌbəl ju",x:"ɛks",y:"waɪ",z:"zi"};
const LCAND = {a:["a"],b:["bee"],c:["sea","see"],d:["dee"],e:["ee"],f:["eff"],g:["gee","jee"],h:["aitch"],i:["eye"],j:["jay"],k:["kay"],l:["el","ell"],m:["em"],n:["en"],o:["oh","owe"],p:["pea","pee"],q:["queue","cue"],r:["are"],s:["ess"],t:["tea","tee"],u:["you","ewe"],v:["vee"],w:[],x:["ex"],y:["why","wye"],z:["zee","zed"]};
const LVL = i => i<10 ? ["쉬움","easy"] : i<20 ? ["보통","mid"] : ["어려움","hard"];
const SPK = '<svg class="spk" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 10v4h4l5 4V6L7 10H3zm13.5 2A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';

// ---- 저장: 사용자(이름)별로 store.js 가 키를 나눠 저장해요
const store = { get:(k,d)=>Store.get(k,d), set:(k,v)=>Store.set(k,v) };
const S = { level:"34", day:1, mode:"study", always:false, engine:"native", voice:"", done:{}, spell:null, reveal:false, marks:{}, sel:null, list:[], alpha:{shuffle:false} };
function applyProfile(){
  S.level=store.get("level","34"); S.day=store.get("day",1); S.always=store.get("always",false);
  S.engine=store.get("engine","native"); S.voice=store.get("voice",""); S.done=store.get("done",{}); S.mode="study";
  if(S.level==="56" && S.day===0) S.day=1;
  resetTest();
}
const $ = id => document.getElementById(id);
function esc(s){ return String(s).replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
function toast(msg){ const t=$("toast"); t.textContent=msg; t.style.display="block"; clearTimeout(toast._t); toast._t=setTimeout(()=>t.style.display="none",2600); }

// ---- 음성
let voices = [];
function loadVoices(){
  if(!("speechSynthesis" in window)) return;
  voices = speechSynthesis.getVoices().filter(v=>/^en/i.test(v.lang));
  voices.sort((a,b)=> (/en[-_]US/i.test(b.lang)) - (/en[-_]US/i.test(a.lang)) || a.name.localeCompare(b.name));
  const sel = $("voiceSel"); sel.innerHTML = "";
  if(!voices.length){ sel.innerHTML = '<option>(영어 음성 없음)</option>'; return; }
  voices.forEach(v=>{ const o=document.createElement("option"); o.value=v.name; o.textContent=v.name+" ("+v.lang+")"; sel.appendChild(o); });
  const pref = ["Samantha","Google US English","Aria","Jenny","Ava","Allison","Zira"];
  let pick = voices.find(v=>v.name===S.voice);
  if(!pick) for(const p of pref){ pick = voices.find(v=>v.name.includes(p) && /en[-_]US/i.test(v.lang)); if(pick) break; }
  if(!pick) pick = voices.find(v=>/en[-_]US/i.test(v.lang)) || voices[0];
  sel.value = pick.name; S.voice = pick.name;
}
if("speechSynthesis" in window){ loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function speakText(en){
  if(/^[A-Z]{2}$/.test(en)) en = en.split("").join(" ");   // TV
  if(en==="close") en = "cloze";                            // 닫다(동사) 발음
  return en.replace(/~/g," ").replace(/-ing/g," ").replace(/\s+/g," ").trim();
}
function tts(text, rate){
  if(!("speechSynthesis" in window)) return false;
  try{
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = voices.find(v=>v.name===S.voice);
    if(v){ u.voice = v; u.lang = v.lang; } else u.lang = "en-US";
    u.rate = rate || 0.9; u.pitch = 1;
    speechSynthesis.speak(u);
    return true;
  }catch(e){ return false; }
}

// ---- 원어민 녹음 (Free Dictionary API → Wiktionary/Wikimedia Commons 사람 녹음)
const A = new Audio(); A.preload = "auto";
let unlocked = false, playTok = 0;
function unlock(){ if(unlocked) return; unlocked = true; try{ A.src="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA="; const p=A.play(); if(p&&p.catch) p.catch(()=>{}); }catch(e){} }
document.addEventListener("pointerdown", unlock, {once:true, capture:true});
const AC = new Map();
async function lookup(word){
  word = word.toLowerCase();
  if(AC.has(word)) return AC.get(word);
  const ls = store.get("aud2:"+word, undefined);
  if(ls !== undefined){ AC.set(word, ls); return ls; }
  let res = null;
  try{
    const ctl = new AbortController(); const to = setTimeout(()=>ctl.abort(), 7000);
    const r = await fetch("https://api.dictionaryapi.dev/api/v2/entries/en/"+encodeURIComponent(word), {signal: ctl.signal});
    clearTimeout(to);
    if(r.status===404){ res = null; }
    else if(!r.ok){ return {err:true}; }
    else {
      const j = await r.json(); const urls = [];
      (Array.isArray(j)?j:[]).forEach(e=>(e.phonetics||[]).forEach(p=>{ if(p.audio) urls.push(p.audio.indexOf("//")===0 ? "https:"+p.audio : p.audio); }));
      const pick = urls.find(u=>/-us\./.test(u)) || urls.find(u=>/-uk\./.test(u)) || urls.find(u=>/-au\./.test(u)) || urls[0];
      res = pick ? {url:pick, acc: /-us\./.test(pick)?"미국식":/-uk\./.test(pick)?"영국식":/-au\./.test(pick)?"호주식":"원어민"} : null;
    }
  }catch(e){ return {err:true}; }
  AC.set(word, res); store.set("aud2:"+word, res);
  return res;
}
function setSrc(cls, txt){ const e=$("cS"); if(e){ e.className="src "+cls; e.textContent=txt; } }
function stopAll(){ playTok++; try{ A.pause(); }catch(e){} try{ if("speechSynthesis" in window) speechSynthesis.cancel(); }catch(e){} }
function playUrl(url, rate, tok){
  return new Promise((res, rej)=>{
    if(tok!==playTok) return res("cancel");
    A.onended = ()=>res("ok"); A.onerror = ()=>rej(new Error("audio"));
    A.src = url; A.defaultPlaybackRate = rate; A.playbackRate = rate;
    const p = A.play(); if(p && p.catch) p.catch(e=>rej(e));
  });
}
function gUrl(w){ w=String(w).toLowerCase().replace(/[^a-z]/g,""); if(w.length<2) return null; return "https://ssl.gstatic.com/dictionary/static/pronunciation/2022-03-02/audio/"+w.slice(0,2)+"/"+w+"_en_us_1.mp3"; }
function playG(url, rate, tok, onStart){
  return new Promise((res, rej)=>{
    if(tok!==playTok) return res("cancel");
    let done=false; const fin=(f,v)=>{ if(done) return; done=true; clearTimeout(to); A.onplaying=null; f(v); };
    const to = setTimeout(()=>fin(rej,new Error("timeout")), 6000);
    A.onplaying = ()=>{ if(tok===playTok) onStart(); };
    A.onended = ()=>fin(res,"ok"); A.onerror = ()=>fin(rej,new Error("audio"));
    A.src = url; A.defaultPlaybackRate = rate; A.playbackRate = rate;
    const p = A.play(); if(p && p.catch) p.catch(e=>fin(rej,e));
  });
}
function nativeList(it){
  if(S.engine==="tts") return null;
  if(it.cands) return it.cands.length ? it.cands : null;
  if(it.en==="close") return null;
  const w = it.say.toLowerCase().replace(/[^a-z' ]/g," ").split(/\s+/).filter(Boolean);
  return w.length===1 ? w : null;
}
async function playItem(it, slow){
  stopAll(); const tok = playTok;
  const list = nativeList(it);
  const synth = (why)=>{
    if(tok!==playTok) return;
    const ok = tts(it.say, slow?0.55:0.9);
    setSrc("syn", ok ? "🤖 합성음 · "+why : "소리를 재생할 수 없어요 (브라우저가 음성을 지원하지 않아요)");
  };
  if(S.engine==="tts") return synth("합성음 모드");
  setSrc("ld", "원어민 발음 찾는 중…");
  const rate = slow?0.7:1;
  // 1순위: 구글 사전 발음(미국식) — 단어만, 서버에 없으면 바로 다음 방법으로
  for(const w of (list||[])){
    const g = gUrl(w); if(!g) continue;
    try{
      const x = await playG(g, rate, tok, ()=>setSrc("nat", "🎙 구글 사전 발음 · 미국식"+(it.letter?" (알파벳 이름과 같은 소리)":"")));
      if(x==="cancel") return;
      return;
    }catch(e){ if(tok!==playTok) return; }
  }
  // 2순위: 구글 번역 음성 — 단어·표현·문장 모두 가능(구글이 만든 음성)
  try{
    const q = it.say.replace(/~/g,"").replace(/\bTV\b/g,"T V");
    const x = await playG("https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q="+encodeURIComponent(q), rate, tok,
      ()=>setSrc("nat", "🔊 구글 음성 · 표현·문장도 읽어줘요"));
    if(x==="cancel") return;
    return;
  }catch(e){ if(tok!==playTok) return; }
  // 3순위: Wiktionary 사람 녹음(dictionaryapi.dev)
  let r = null;
  if(!list) return synth("인터넷 연결이 없거나 구글 음성을 불러오지 못해 합성음이에요");
  for(const w of list){
    r = await lookup(w);
    if(tok!==playTok) return;
    if(r && r.err) return synth("인터넷 연결이 없어 합성음으로 재생했어요");
    if(r) break;
  }
  if(!r) return synth(it.letter ? "이 글자는 녹음이 없어 합성음이에요" : "이 단어는 녹음이 없어 합성음이에요");
  try{
    setSrc("nat", "🎙 원어민 녹음 · "+r.acc+(it.letter?" (알파벳 이름과 같은 소리)":""));
    const x = await playUrl(r.url, rate, tok);
    if(x==="cancel") return;
  }catch(e){ if(tok===playTok) synth("녹음을 불러오지 못해 합성음으로 재생했어요"); }
}
async function prefetch(items){
  if(S.engine==="tts") return;
  for(const it of items){ const l=nativeList(it); if(l && !AC.has(l[0])){ await lookup(l[0]); await new Promise(r=>setTimeout(r,120)); } }
}

// ---- 현재 항목 / 카드
function cur(){ return S.list[S.sel]; }
function showCard(i, play){
  S.sel = i; const it = S.list[i]; if(!it) return;
  $("cW").textContent = it.en;
  $("cP").textContent = it.ipa ? "/ " + it.ipa + " /" : "";
  const showKo = S.mode==="study" || S.reveal || it.letter;
  $("cM").textContent = it.ko ? (showKo ? it.ko : "뜻은 [정답 보기]를 누르면 나와요") : "";
  $("sheet").classList.remove("hidden"); setSrc("ld","");
  prefetch(S.list.slice(i+1,i+4));
  document.querySelectorAll(".sel").forEach(e=>e.classList.remove("sel"));
  const el = document.querySelector('[data-i="'+i+'"]'); if(el) el.classList.add("sel");
  if(play) playItem(it,false);
}
$("bPlay").onclick = ()=>{ const it=cur(); if(it) playItem(it,false); };
$("bSlow").onclick = ()=>{ const it=cur(); if(it) playItem(it,true); };
$("bPrev").onclick = ()=>{ if(S.sel>0) showCard(S.sel-1, true); };
$("bNext").onclick = ()=>{ if(S.sel<S.list.length-1) showCard(S.sel+1, true); };
$("sheetX").onclick = ()=>{ $("sheet").classList.add("hidden"); document.querySelectorAll(".sel").forEach(e=>e.classList.remove("sel")); };
document.addEventListener("keydown", e=>{
  if(e.target.tagName==="INPUT") return;
  if(e.key==="Escape") $("sheetX").click();
  if(e.key==="ArrowRight") $("bNext").click();
  if(e.key==="ArrowLeft") $("bPrev").click();
  if(e.key===" " && !$("sheet").classList.contains("hidden")){ e.preventDefault(); $("bPlay").click(); }
});
$("voiceSel").onchange = e=>{ S.voice = e.target.value; store.set("voice", S.voice); const it=cur(); setSrc("syn","🤖 합성음 목소리를 바꿨어요 (녹음이 없을 때만 사용돼요)"); tts(it?it.say:"Hello! Nice to meet you.",0.9); };
$("engSel").onchange = e=>{ S.engine = e.target.value; store.set("engine", S.engine); stopAll(); const it=cur(); if(it) playItem(it,false); };
$("alwaysIpa").onchange = e=>{ S.always = e.target.checked; store.set("always", S.always); render(); };

// ---- 렌더
function newSpell(){ return {listen:false, hint:false, graded:false, typed:{}, res:{}, locked:{}}; }
function resetTest(){ S.reveal=false; S.marks={}; S.typed={}; S.spell=newSpell(); }
function norm(s){ return String(s).toLowerCase().replace(/[^a-z0-9]/g,""); }
function dayKey(){ return S.level+"-"+S.day; }
function renderDays(){
  const days = DATA[S.level]; let h = "";
  if(S.level==="34") h += '<button class="abc'+(S.day===0?' on':'')+'" data-d="0">ABC</button>';
  days.forEach(d=>{
    const doneN = (S.done[S.level+"-"+d.n]||[]).length;
    h += '<button data-d="'+d.n+'" class="'+(S.day===d.n?'on ':'')+(doneN>=30?'done':'')+'">'+d.n+'</button>';
  });
  $("days").innerHTML = h;
  $("days").querySelectorAll("button").forEach(b=> b.onclick = ()=>{ S.day = +b.dataset.d; resetTest(); store.set("day",S.day); $("sheetX").click(); render(); window.scrollTo({top:0,behavior:"smooth"}); });
}
function render(){
  document.querySelectorAll("#levelSeg button").forEach(b=> b.classList.toggle("on", b.dataset.l===S.level));
  $("alwaysIpa").checked = S.always; $("engSel").value = S.engine;
  renderDays();
  if(S.level==="34" && S.day===0) return renderAlpha();
  if(!DATA[S.level].find(d=>d.n===S.day)) S.day = 1;
  const d = DATA[S.level].find(d=>d.n===S.day);
  S.list = d.items.map((it,i)=>({en:it[0], ko:it[1], ipa:it[2], say:speakText(it[0]), i}));
  const done = new Set(S.done[dayKey()]||[]);
  let h = '<div class="meta"><h2>Day '+String(d.n).padStart(2,"0")+' — '+esc(d.title)+'</h2><div class="tabs">'
    +'<button class="study '+(S.mode==="study"?"on":"")+'" data-m="study">단어장</button>'
    +'<button class="test '+(S.mode==="test"?"on":"")+'" data-m="test">뜻 쓰기</button>'
    +'<button class="spell '+(S.mode==="spell"?"on":"")+'" data-m="spell">스펠링</button></div></div>';
  if(S.mode==="study"){
    h += '<p class="legend">단어를 누르면 발음기호가 나오고 소리가 들려요. 난이도: 1~10번 <b class="easy">쉬움</b> · 11~20번 <b class="mid">보통</b> · 21~30번 <b class="hard">'+(S.level==="34"?"어려움(표현·문장)":"어려움(숙어·표현)")+'</b> &nbsp;|&nbsp; 암기 <b id="dn">'+done.size+'</b>/30</p>';
    h += '<div class="row head"><div>번호</div><div>난이도</div><div>영어 단어 / '+(S.level==="34"?"표현":"숙어")+'</div><div>우리말 뜻</div><div>암기</div></div>';
    S.list.forEach((it,i)=>{
      const [ln,lc] = LVL(i);
      h += '<div class="row" data-i="'+i+'"><div class="no">'+(i+1)+'</div><div class="lv '+lc+'">'+ln+'</div>'
        +'<button class="word" data-i="'+i+'">'+'<span>'+esc(it.en)+SPK+'</span>'+(S.always&&it.ipa?'<span class="ipa">/ '+esc(it.ipa)+' /</span>':'')+'</button>'
        +'<div class="ko">'+esc(it.ko)+'</div>'
        +'<div class="chk"><input type="checkbox" data-c="'+i+'" '+(done.has(i)?"checked":"")+' aria-label="암기"></div></div>';
    });
  } else if(S.mode==="spell"){
    h += spellHTML();
  } else {
    const sc = Object.values(S.marks).filter(v=>v==="o").length;
    h += '<div class="tbar"><button class="btn pri" id="revBtn">'+(S.reveal?"정답 가리기":"정답 보기")+'</button><button class="btn" id="resetBtn">다시 풀기</button><button class="btn" id="saveTest" style="background:#b45309;border-color:#b45309;color:#fff">결과 기록</button>'
      +'<span style="color:var(--sub);font-size:.85rem">영어를 누르면 소리가 나요. 뜻을 써 보고 정답을 확인한 뒤 O/X를 눌러 채점하세요.</span><span class="score">점수 '+sc+' / 30</span></div>';
    h += '<div class="row head test"><div>번호</div><div>영어 단어 / '+(S.level==="34"?"표현":"숙어")+'</div><div>우리말 뜻 쓰기</div><div>채점</div></div>';
    S.list.forEach((it,i)=>{
      const m = S.marks[i];
      h += '<div class="row test" data-i="'+i+'"><div class="no">'+(i+1)+'</div>'
        +'<button class="word" data-i="'+i+'"><span>'+esc(it.en)+SPK+'</span>'+(S.always&&it.ipa?'<span class="ipa">/ '+esc(it.ipa)+' /</span>':'')+'</button>'
        +'<div>'+(S.reveal?'<div class="ko" style="color:#047857;font-weight:700">'+esc(it.ko)+'</div>':'<input class="ans" data-a="'+i+'" placeholder="뜻 쓰기" autocomplete="off">')+'</div>'
        +'<div class="ox"><button class="o '+(m==="o"?"on":"")+'" data-o="'+i+'">O</button><button class="x '+(m==="x"?"on":"")+'" data-x="'+i+'">X</button></div></div>';
    });
  }
  $("panel").innerHTML = h;
  bind();
}
function acceptSet(i){ const it=S.list[i]; return S.list.filter(x=>x.ko===it.ko).map(x=>norm(x.en)); }
function hintOf(en){ return en.split(/\s+/).map(w=>w.replace(/[A-Za-z0-9]/g,"_").split("").join(" ")).join("   "); }
function spellHTML(){
  const sp = S.spell; const nOk = Object.values(sp.res).filter(v=>v).length;
  let h = '<div class="tbar">'
    +'<label class="opt"><input type="radio" name="spm" value="read" '+(!sp.listen?"checked":"")+'> 뜻 보고 쓰기</label>'
    +'<label class="opt"><input type="radio" name="spm" value="listen" '+(sp.listen?"checked":"")+'> 듣고 쓰기</label>'
    +'<label class="opt"><input type="checkbox" id="spHint" '+(sp.hint?"checked":"")+'> 글자 수 힌트</label>'
    +'<button class="btn pri" id="spGrade" style="background:#b45309;border-color:#b45309">채점하기</button>'
    +'<button class="btn" id="spReset">다시 풀기</button>'
    +(sp.graded && nOk<30 ? '<button class="btn" id="spRetry">틀린 것만 다시</button>' : '')
    +'<span class="score">'+(sp.graded ? '점수 '+nOk+' / 30' : '')+'</span></div>';
  h += '<p class="legend">'+(sp.listen?'🔊 버튼을 눌러 소리를 듣고':'우리말 뜻을 보고')+' 영어 철자를 입력하세요. 대소문자와 마침표·물음표는 달라도 맞는 것으로 처리돼요. (~ 표시는 쓰지 않아도 돼요) Enter를 누르면 다음 칸으로 가요.</p>';
  h += '<div class="row head spell"><div>번호</div><div>'+(sp.listen?'듣기':'우리말 뜻')+'</div><div>영어로 쓰기</div><div>채점</div></div>';
  S.list.forEach((it,i)=>{
    const typed = sp.typed[i]||""; const done = sp.graded || sp.locked[i];
    const r = sp.res[i];
    const q = sp.listen ? '<button class="lis" data-sp="'+i+'">🔊 듣기</button>' : '<span>'+esc(it.ko)+'</span><button class="lis" data-sp="'+i+'" aria-label="소리 듣기">🔊</button>';
    h += '<div class="row spell" data-i="'+i+'"><div class="no" style="padding-top:12px">'+(i+1)+'</div><div class="q">'+q+'</div>'
      +'<div><input class="sin '+(done?(r?"ok":"bad"):"")+'" data-s="'+i+'" value="'+esc(typed)+'" '+(done?"disabled":"")+' autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="'+(sp.hint?esc(hintOf(it.en)):"")+'">'
      +(done && !r ? '<div class="corr">정답: '+esc(it.en)+'</div>' : '')+'</div>'
      +'<div class="res '+(done?(r?"ok":"bad"):"")+'">'+(done?(r?"O":"X"):"")+'</div></div>';
  });
  return h;
}
function gradeSpell(){
  const sp = S.spell;
  S.list.forEach((it,i)=>{
    if(sp.locked[i]) return;
    const v = norm(sp.typed[i]||"");
    sp.res[i] = v.length>0 && acceptSet(i).includes(v);
  });
  sp.graded = true; recordSpell(); render();
}
function bindSpell(){
  const sp = S.spell;
  document.querySelectorAll("input[name=spm]").forEach(r=> r.onchange = ()=>{ sp.listen = (r.value==="listen"); render(); });
  const hc = $("spHint"); if(hc) hc.onchange = ()=>{ sp.hint = hc.checked; render(); };
  $("spGrade").onclick = gradeSpell;
  $("spReset").onclick = ()=>{ S.spell = newSpell(); S.spell.listen = sp.listen; S.spell.hint = sp.hint; render(); };
  const rt = $("spRetry"); if(rt) rt.onclick = ()=>{
    S.list.forEach((it,i)=>{ if(sp.res[i]) sp.locked[i]=true; else { delete sp.typed[i]; delete sp.res[i]; } });
    sp.graded = false; render();
  };
  document.querySelectorAll("[data-sp]").forEach(b=> b.onclick = ()=>{ const it=S.list[+b.dataset.sp]; if(it) playItem(it,false); });
  const ins = [...document.querySelectorAll(".sin")];
  ins.forEach((inp,k)=>{
    inp.oninput = ()=>{ sp.typed[inp.dataset.s] = inp.value; };
    inp.onkeydown = e=>{ if(e.key==="Enter"){ e.preventDefault(); const nx = ins.slice(k+1).find(x=>!x.disabled); if(nx) nx.focus(); else gradeSpell(); } };
  });
}
function keepAnswers(){ // 정답 보기/가리기 전에 입력값 보관
  S.typed = S.typed || {}; document.querySelectorAll(".ans").forEach(a=> S.typed[dayKey()+"-"+a.dataset.a] = a.value);
}
function bind(){
  document.querySelectorAll("#panel .tabs button").forEach(b=> b.onclick = ()=>{ S.mode=b.dataset.m; S.reveal=false; $("sheetX").click(); render(); });
  document.querySelectorAll("#panel .word").forEach(b=> b.onclick = ()=> showCard(+b.dataset.i, true));
  if(S.mode==="spell") bindSpell();
  document.querySelectorAll("[data-c]").forEach(c=> c.onchange = ()=>{
    const key = dayKey(); const set = new Set(S.done[key]||[]); const i=+c.dataset.c;
    c.checked ? set.add(i) : set.delete(i); S.done[key]=[...set]; store.set("done", S.done); store.set("stateDirty", true); Sync.flush();
    const dn = $("dn"); if(dn) dn.textContent = set.size; renderDays();
  });
  const rb = $("revBtn"); if(rb) rb.onclick = ()=>{ keepAnswers(); S.reveal=!S.reveal; render(); const it=cur(); };
  const rs = $("resetBtn"); if(rs) rs.onclick = ()=>{ S.marks={}; S.typed={}; S.reveal=false; render(); };
  const sv = $("saveTest"); if(sv) sv.onclick = recordTest;
  document.querySelectorAll("[data-o]").forEach(b=> b.onclick = ()=>{ S.marks[b.dataset.o] = S.marks[b.dataset.o]==="o"?undefined:"o"; keepAnswers(); render(); });
  document.querySelectorAll("[data-x]").forEach(b=> b.onclick = ()=>{ S.marks[b.dataset.x] = S.marks[b.dataset.x]==="x"?undefined:"x"; keepAnswers(); render(); });
  document.querySelectorAll(".ans").forEach(a=>{ const v=(S.typed||{})[dayKey()+"-"+a.dataset.a]; if(v) a.value=v; a.oninput=()=>{ S.typed=S.typed||{}; S.typed[dayKey()+"-"+a.dataset.a]=a.value; }; });
  if(S.sel!==null && !$("sheet").classList.contains("hidden")){ const el=document.querySelector('.row[data-i="'+S.sel+'"]'); if(el) el.classList.add("sel"); }
}

// ---- 알파벳
function renderAlpha(){
  S.mode = S.mode==="test" ? "test" : "study";
  let order = LETTERS.slice();
  if(S.alpha.shuffle){ const r = mulberry(7); for(let i=order.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [order[i],order[j]]=[order[j],order[i]]; } }
  S.list = [];
  const mk = (ch, up) => { const l=ch; const it={en: up?l.toUpperCase():l, ko:"", ipa:LIPA[l], say:LNAME[l], letter:true, cands:LCAND[l]}; it.i=S.list.length; S.list.push(it); return it; };
  let h = '<div class="meta"><h2>알파벳 — 소문자·대문자</h2><div class="tabs">'
    +'<button class="study '+(S.mode==="study"?"on":"")+'" data-m="study">알아보기</button>'
    +'<button class="test '+(S.mode==="test"?"on":"")+'" data-m="test">확인하기</button></div></div>';
  if(S.mode==="study"){
    h += '<p class="legend">글자를 누르면 이름의 발음기호가 나오고 소리가 들려요.</p>';
    h += '<div class="sechead">소문자 a ~ z</div><div class="agrid">';
    LETTERS.forEach(l=>{ const it=mk(l,false); h+='<button class="acard" data-i="'+it.i+'"><div class="big">'+it.en+'</div><div class="nm">'+LIPA[l]+'</div></button>'; });
    h += '</div><div class="sechead">대문자 A ~ Z</div><div class="agrid">';
    LETTERS.forEach(l=>{ const it=mk(l,true); h+='<button class="acard" data-i="'+it.i+'"><div class="big">'+it.en+'</div><div class="nm">'+LIPA[l]+'</div></button>'; });
    h += '</div>';
  } else {
    h += '<div class="tbar"><button class="btn pri" id="shufBtn">'+(S.alpha.shuffle?"순서대로 보기":"섞어서 보기")+'</button><span style="color:var(--sub);font-size:.85rem">글자를 누르면 소리가 나고, 짝이 되는 글자가 나타나요. 먼저 머릿속으로(또는 종이에) 써 본 뒤 확인하세요.</span></div>';
    h += '<div class="sechead">소문자를 보고 대문자 떠올리기</div><div class="agrid">';
    order.forEach(l=>{ const it=mk(l,false); h+='<button class="acard q" data-q="'+it.i+'" data-p="'+l.toUpperCase()+'"><div class="big">'+l+'</div><div class="pair hid">'+l.toUpperCase()+'</div></button>'; });
    h += '</div><div class="sechead">대문자를 보고 소문자 떠올리기</div><div class="agrid">';
    order.slice().reverse().forEach(l=>{ const it=mk(l,true); h+='<button class="acard q" data-q="'+it.i+'" data-p="'+l+'"><div class="big">'+l.toUpperCase()+'</div><div class="pair hid">'+l+'</div></button>'; });
    h += '</div>';
  }
  $("panel").innerHTML = h;
  document.querySelectorAll("#panel .tabs button").forEach(b=> b.onclick = ()=>{ S.mode=b.dataset.m; $("sheetX").click(); render(); });
  document.querySelectorAll(".acard[data-i]").forEach(c=> c.onclick = ()=> showCard(+c.dataset.i, true));
  document.querySelectorAll(".acard[data-q]").forEach(c=> c.onclick = ()=>{ const p=c.querySelector(".pair"); p.classList.remove("hid"); c.classList.add("flip"); showCard(+c.dataset.q, true); });
  const sb=$("shufBtn"); if(sb) sb.onclick=()=>{ S.alpha.shuffle=!S.alpha.shuffle; render(); };
}
function mulberry(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; } }

document.querySelectorAll("#levelSeg button").forEach(b=> b.onclick = ()=>{ S.level=b.dataset.l; S.mode="study"; S.day = (S.level==="34" && S.day===0)?0:Math.max(1,S.day||1); resetTest(); store.set("level",S.level); $("sheetX").click(); render(); });
