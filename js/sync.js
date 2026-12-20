// 온라인 기록 보내기(선택). CONFIG.SYNC_URL 이 비어 있으면 아무것도 하지 않아요.
// 보내는 것: 이름, 시험 기록(이벤트), 암기 체크 현황. 같은 이벤트는 id로 중복 제거되니 여러 번 보내도 안전해요.
const Sync = {
  enabled(){ return !!CONFIG.SYNC_URL; },
  pending(){
    let n = 0;
    Profiles.list().forEach(p=>{ n += Math.max(0, Store.getFor(p.id,"log",[]).length - Store.getFor(p.id,"syncIdx",0)); if(Store.getFor(p.id,"stateDirty",false)) n++; });
    return n;
  },
  async flush(){
    if(!this.enabled() || this._busy || !navigator.onLine) return;
    this._busy = true;
    try{
      for(const p of Profiles.list()){
        for(let round=0; round<30; round++){
          const log = Store.getFor(p.id,"log",[]); const idx = Store.getFor(p.id,"syncIdx",0);
          const dirty = Store.getFor(p.id,"stateDirty",false);
          if(idx>=log.length && !dirty) break;
          const events = log.slice(idx, idx+100);
          const body = JSON.stringify({
            key: CONFIG.SYNC_KEY, app: CONFIG.APP_VERSION, device: deviceId(),
            profile: {id:p.id, name:p.name, created:p.created}, events,
            state: {done: Store.getFor(p.id,"done",{}), level: Store.getFor(p.id,"level","34"), day: Store.getFor(p.id,"day",1)}
          });
          const r = await fetch(CONFIG.SYNC_URL, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body});
          let ok = r.ok; try{ const j = await r.json(); if(j && j.ok===false) ok=false; }catch(e){}
          if(!ok) throw new Error("sync");
          Store.setFor(p.id,"syncIdx", idx+events.length);
          if(idx+events.length>=log.length) Store.setFor(p.id,"stateDirty",false);
          Store.gset("lastSync", Date.now());
        }
      }
    }catch(e){ /* 인터넷이 없거나 서버 오류: 다음 기회에 다시 보내요 */ }
    this._busy = false;
  }
};
window.addEventListener("online", ()=>Sync.flush());
document.addEventListener("visibilitychange", ()=>{ if(!document.hidden) Sync.flush(); });
