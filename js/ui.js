// 사용자(이름) 화면 · 내 기록 · 백업 · 업데이트 알림 · 시작
const TYPE_LABEL = {spell:"스펠링", test:"뜻 쓰기"};
const LV_LABEL = {"34":"3·4학년","56":"5·6학년"};
function ov(html){ const o=$("ov"); o.innerHTML='<div class="box">'+html+'</div>'; o.classList.remove("hidden"); }
function ovClose(){ const o=$("ov"); o.classList.add("hidden"); o.innerHTML=""; }
function updateWho(){ const p=Profiles.active(); $("whoBtn").textContent = p ? "👤 "+p.name : "👤 이름 입력"; }
function fmtT(iso){ const d=new Date(iso); if(isNaN(d)) return ""; const z=n=>String(n).padStart(2,"0"); return (d.getMonth()+1)+"/"+d.getDate()+" "+z(d.getHours())+":"+z(d.getMinutes()); }

// ---- 이름 입력 / 사용자 바꾸기
function askName(first){
  const L = Profiles.list(), act = Profiles.active();
  let h = '<h3>'+(first?'처음 오셨네요! 이름을 입력하세요':'사용자 바꾸기')+'</h3>'
    +'<p class="sm">이름을 입력하면 이 기기 안에 내 학습 기록(암기 체크, 시험 점수, 틀린 단어)이 저장돼요. 다음에 같은 이름으로 들어오면 이어서 공부할 수 있어요.</p>';
  if(L.length){
    h += '<div class="plist">'+L.map(p=>'<div class="pitem"><button class="pu '+(act&&act.id===p.id?'on':'')+'" data-use="'+p.id+'">👤 '+esc(p.name)+'</button><button class="pd" data-del="'+p.id+'" aria-label="'+esc(p.name)+' 삭제">🗑</button></div>').join('')+'</div>'
      +'<p class="sm">처음 쓰는 친구는 아래에 새 이름을 입력하세요.</p>';
  }
  h += '<form id="nameForm"><input id="nameIn" maxlength="20" placeholder="이름 (예: 홍길동)" autocomplete="off"><button class="btn pri" type="submit">'+(L.length?'새 사용자로 시작':'시작하기')+'</button></form>';
  if(!first && act) h += '<div class="row2"><button class="btn" id="ovClose">닫기</button></div>';
  ov(h);
  document.querySelectorAll("[data-use]").forEach(b=> b.onclick = ()=> enter(b.dataset.use));
  document.querySelectorAll("[data-del]").forEach(b=> b.onclick = ()=>{
    const p = Profiles.list().find(x=>x.id===b.dataset.del); if(!p) return;
    if(!confirm("‘"+p.name+"’의 학습 기록을 이 기기에서 모두 지울까요? 되돌릴 수 없어요.")) return;
    const wasActive = act && act.id===p.id;
    Profiles.remove(p.id);
    if(wasActive){ Store.setProfile(null); $("whoBtn").textContent="👤 이름 입력"; }
    askName(!Profiles.active());
  });
  $("nameForm").onsubmit = e=>{ e.preventDefault(); const p = Profiles.add($("nameIn").value); if(!p){ $("nameIn").focus(); return; } enter(p.id); };
  const c = $("ovClose"); if(c) c.onclick = ovClose;
  setTimeout(()=>{ const i=$("nameIn"); if(i && !L.length) i.focus(); }, 50);
}
function enter(id){
  Profiles.use(id); applyProfile(); updateWho(); ovClose(); $("sheetX").click(); render(); Sync.flush();
}

// ---- 기록 저장(시험 결과)
function recordSpell(){
  const sp = S.spell; if(!sp || S.level===undefined) return;
  const wrong = []; let ok = 0;
  S.list.forEach((it,i)=>{ if(sp.res[i]) ok++; else wrong.push({en:it.en, ko:it.ko, typed:sp.typed[i]||""}); });
  Rec.add({type:"spell", level:S.level, day:S.day, score:ok, total:S.list.length, listen:!!sp.listen, hint:!!sp.hint, wrong});
}
function recordTest(){
  let ok=0, x=0; const wrong=[];
  S.list.forEach((it,i)=>{ const m=S.marks[i]; if(m==="o") ok++; else if(m==="x"){ x++; wrong.push({en:it.en, ko:it.ko, typed:(S.typed||{})[dayKey()+"-"+i]||""}); } });
  if(ok+x===0){ toast("O/X로 채점한 뒤에 기록할 수 있어요"); return; }
  Rec.add({type:"test", level:S.level, day:S.day, score:ok, total:S.list.length, answered:ok+x, wrong});
  toast("기록했어요 ("+ok+" / "+S.list.length+")");
}

// ---- 내 기록
function showRecords(){
  const p = Profiles.active(); if(!p){ askName(true); return; }
  const done = Store.get("done",{}), log = Rec.log();
  let totalDone = 0; Object.values(done).forEach(a=> totalDone += (a||[]).length);
  const best = {}; // key: level-day-type → 최고점
  log.forEach(e=>{ const k=e.level+"-"+e.day+"-"+e.type; if(best[k]===undefined || e.score>best[k]) best[k]=e.score; });
  const wc = {}; log.forEach(e=> (e.wrong||[]).forEach(w=>{ const k=w.en; (wc[k]=wc[k]||{n:0,ko:w.ko}).n++; }));
  const top = Object.entries(wc).sort((a,b)=>b[1].n-a[1].n).slice(0,12);
  const tests = log.filter(e=>e.total>0);
  const avg = tests.length ? Math.round(tests.reduce((s,e)=>s+e.score/e.total,0)/tests.length*100) : null;
  let h = '<h3>📊 '+esc(p.name)+' 의 학습 기록</h3>'
    +'<div class="cards"><div><b>'+totalDone+'</b><span>외운 단어 (체크)</span></div><div><b>'+tests.length+'</b><span>본 시험 횟수</span></div><div><b>'+(avg===null?'-':avg+'%')+'</b><span>시험 평균</span></div></div>';
  ["34","56"].forEach(lv=>{
    h += '<h4>'+LV_LABEL[lv]+' — 날짜를 누르면 이동해요</h4><div class="pg">';
    for(let d=1; d<=30; d++){
      const n = (done[lv+"-"+d]||[]).length, sb = best[lv+"-"+d+"-spell"], tb = best[lv+"-"+d+"-test"];
      const tip = "Day "+d+" · 암기 "+n+"/30"+(sb!==undefined?" · 스펠링 최고 "+sb:"")+(tb!==undefined?" · 뜻쓰기 최고 "+tb:"");
      h += '<button data-go="'+lv+':'+d+'" title="'+tip+'" style="--p:'+(n/30).toFixed(2)+'" class="'+(n>=30?'full':'')+'">'+d+'</button>';
    }
    h += '</div>';
  });
  h += '<h4>최근 시험</h4><div class="hist">'+(tests.length ? tests.slice(-12).reverse().map(e=>'<div><span>'+fmtT(e.t)+' · '+LV_LABEL[e.level]+' Day '+String(e.day).padStart(2,"0")+' · '+(TYPE_LABEL[e.type]||e.type)+'</span><span class="sc">'+e.score+' / '+e.total+'</span></div>').join('') : '<span class="sm">아직 기록이 없어요. 시험 탭에서 채점하면 여기에 쌓여요.</span>')+'</div>';
  h += '<h4>자주 틀린 단어</h4>'+(top.length ? '<div class="wl">'+top.map(([en,o])=>'<span>'+esc(en)+' · '+esc(o.ko)+(o.n>1?' ×'+o.n:'')+'</span>').join('')+'</div>' : '<span class="sm">틀린 단어가 없어요.</span>');
  const last = Store.gget("lastSync",0);
  h += '<div class="stat">'+(Sync.enabled()
      ? '🌐 온라인 기록 보내기: 켜짐 · 아직 못 보낸 기록 '+Sync.pending()+'건'+(last?' · 마지막 전송 '+fmtT(new Date(last).toISOString()):'')
      : '🌐 온라인 기록 보내기: 꺼짐 (지금은 이 기기에만 저장돼요. 나중에 선생님 서버를 연결하면 켤 수 있어요.)')
    +'<br>📱 앱 버전 '+esc(CONFIG.APP_VERSION)+' · 사용자 번호 '+esc(p.id.slice(-6))+'</div>';
  h += '<div class="row2"><button class="btn pri" id="bkOut">💾 기록 백업 내려받기</button><button class="btn" id="bkIn">📂 백업 불러오기</button><button class="btn" id="ovClose">닫기</button></div>'
    +'<input type="file" id="bkFile" accept="application/json,.json" class="hidden">'
    +'<p class="sm">백업 파일은 브라우저 데이터를 지우거나 기기를 바꿀 때 기록을 되살리는 데 써요. 이 기기에서 같은 이름으로 불러오면 합쳐져요.</p>';
  ov(h);
  document.querySelectorAll("[data-go]").forEach(b=> b.onclick = ()=>{ const [lv,d]=b.dataset.go.split(":"); S.level=lv; S.day=+d; S.mode="study"; resetTest(); store.set("level",S.level); store.set("day",S.day); ovClose(); $("sheetX").click(); render(); window.scrollTo({top:0}); });
  $("ovClose").onclick = ovClose;
  $("bkOut").onclick = exportBackup;
  $("bkIn").onclick = ()=> $("bkFile").click();
  $("bkFile").onchange = e=>{ const f=e.target.files[0]; if(f) importBackup(f); };
}
function exportBackup(){
  const p = Profiles.active(); if(!p) return;
  const data = {app:"eng30", format:1, appVersion:CONFIG.APP_VERSION, exported:new Date().toISOString(), profile:{name:p.name, created:p.created},
    state:{done:Store.get("done",{}), level:Store.get("level","34"), day:Store.get("day",1)}, log:Rec.log()};
  const blob = new Blob([JSON.stringify(data,null,1)], {type:"application/json"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  const d = new Date(); const z=n=>String(n).padStart(2,"0");
  a.download = "영단어기록_"+p.name+"_"+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+".json";
  document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 500);
  toast("백업 파일을 내려받았어요");
}
function importBackup(file){
  const fr = new FileReader();
  fr.onload = ()=>{
    try{
      const j = JSON.parse(fr.result);
      if(j.app!=="eng30" || !j.profile || !j.profile.name) throw new Error("형식");
      const cur = Profiles.active();
      if(!cur || cur.name !== j.profile.name){
        if(!confirm("백업 파일의 이름은 ‘"+j.profile.name+"’예요. 이 이름의 사용자로 불러올까요?")) return;
        Profiles.add(j.profile.name);
      }
      const n = Rec.merge(j.log);
      const done = Store.get("done",{}); const sd = (j.state&&j.state.done)||{};
      Object.keys(sd).forEach(k=>{ done[k] = Array.from(new Set([...(done[k]||[]), ...sd[k]])).sort((a,b)=>a-b); });
      Store.set("done", done); Store.set("stateDirty", true);
      applyProfile(); updateWho(); render(); ovClose(); toast("불러왔어요 (시험 기록 "+n+"건 추가)"); Sync.flush();
    }catch(e){ alert("백업 파일을 읽지 못했어요. 이 앱에서 내려받은 .json 파일인지 확인해 주세요."); }
  };
  fr.readAsText(file);
}

// ---- 온라인 업데이트 알림
async function checkUpdate(){
  try{
    const r = await fetch("version.json?t="+Date.now(), {cache:"no-store"}); if(!r.ok) return;
    const j = await r.json();
    if(j.version && j.version !== CONFIG.APP_VERSION){
      const b = $("updBar");
      b.innerHTML = '<span>🔔 새 버전 '+esc(j.version)+' 이 나왔어요'+(j.notes?' — '+esc(j.notes):'')+'</span><button id="updGo">지금 업데이트</button>';
      b.classList.remove("hidden");
      $("updGo").onclick = async ()=>{
        try{ const rg = await navigator.serviceWorker.getRegistration(); if(rg) await rg.update(); }catch(e){}
        try{ const ks = await caches.keys(); await Promise.all(ks.map(k=>caches.delete(k))); }catch(e){}
        location.reload();
      };
    }
  }catch(e){}
}
function registerSW(){ if("serviceWorker" in navigator && /^(https:|http:\/\/(localhost|127\.0\.0\.1))/.test(location.protocol+"//"+location.hostname)) navigator.serviceWorker.register("sw.js").catch(()=>{}); }

// ---- 시작
$("whoBtn").onclick = ()=> askName(!Profiles.active());
$("recBtn").onclick = showRecords;
document.addEventListener("keydown", e=>{ if(e.key==="Escape" && !$("ov").classList.contains("hidden") && Profiles.active()) ovClose(); });
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) checkUpdate(); });
(async function boot(){
  try{ const r = await fetch("data/words.json", {cache:"no-cache"}); if(!r.ok) throw 0; DATA = await r.json(); }
  catch(e){ $("panel").innerHTML = '<p class="legend">단어 자료를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.</p>'; return; }
  const p = Profiles.active();
  if(p){ enter(p.id); } else { applyProfile(); askName(true); }
  registerSW(); checkUpdate();
})();
