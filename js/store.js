// 이름(사용자)별 저장소 + 학습 기록 로그. localStorage만 사용해요(서버 없음).
const NS = "eng30:";
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,8); }
const Store = (function(){
  let pid = null;
  const raw = {
    get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } },
    set(k,v){ try{ localStorage.setItem(k,v); return true; }catch(e){ return false; } },
    del(k){ try{ localStorage.removeItem(k); }catch(e){} }
  };
  function parse(v,d){ if(v===null) return d; try{ return JSON.parse(v); }catch(e){ return d; } }
  function key(k, id){
    if(k.indexOf("aud2:")===0) return NS+"g:"+k;           // 소리 주소 캐시는 모두 공용
    return NS+"p:"+(id||pid||"none")+":"+k;
  }
  return {
    setProfile(id){ pid = id; },
    get(k,d){ return parse(raw.get(key(k)), d); },
    set(k,v){ return raw.set(key(k), JSON.stringify(v)); },
    getFor(id,k,d){ return parse(raw.get(key(k,id)), d); },
    setFor(id,k,v){ return raw.set(key(k,id), JSON.stringify(v)); },
    gget(k,d){ return parse(raw.get(NS+"g:"+k), d); },
    gset(k,v){ return raw.set(NS+"g:"+k, JSON.stringify(v)); },
    wipeProfile(id){ try{ const pre = NS+"p:"+id+":"; const del=[]; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k && k.indexOf(pre)===0) del.push(k); } del.forEach(k=>localStorage.removeItem(k)); }catch(e){} }
  };
})();
function deviceId(){ let d = Store.gget("device",null); if(!d){ d = uid(); Store.gset("device", d); } return d; }

const Profiles = {
  list(){ return Store.gget("profiles", []); },
  active(){ const id = Store.gget("active", null); return this.list().find(p=>p.id===id) || null; },
  use(id){ Store.gset("active", id); Store.setProfile(id); },
  add(name){
    name = String(name||"").trim().replace(/\s+/g," ").slice(0,20); if(!name) return null;
    const L = this.list(); let p = L.find(x=>x.name===name);
    if(!p){ p = {id: uid(), name, created: new Date().toISOString()}; L.push(p); Store.gset("profiles", L); }
    this.use(p.id); return p;
  },
  remove(id){
    Store.wipeProfile(id);
    Store.gset("profiles", this.list().filter(p=>p.id!==id));
    if(Store.gget("active",null)===id) Store.gset("active", null);
  }
};

// 학습 기록(시험 결과 등). 서버 동기화를 켜면 같은 형식 그대로 보내요.
// 이벤트: {id, t, type:"spell"|"test", level:"34"|"56", day, score, total, wrong:[{en,ko,typed}] ...}
const Rec = {
  log(){ return Store.get("log", []); },
  add(ev){
    const p = Profiles.active(); if(!p) return null;
    ev = Object.assign({id: uid(), t: new Date().toISOString()}, ev);
    const L = this.log(); L.push(ev); Store.set("log", L);
    Sync.flush(); return ev;
  },
  merge(events){            // 백업 불러오기: 같은 id는 건너뛰고 합쳐요
    const L = this.log(); const have = new Set(L.map(e=>e.id)); let n=0;
    (events||[]).forEach(e=>{ if(e && e.id && !have.has(e.id)){ L.push(e); n++; } });
    L.sort((a,b)=>String(a.t).localeCompare(String(b.t))); Store.set("log", L); return n;
  }
};
