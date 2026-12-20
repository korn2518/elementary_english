/**
 * [샘플 · 아직 실제 서버에서 시험하지 않은 초안] 온라인 기록 모으기용 구글 Apps Script
 * 사용법은 README.md 의 '온라인 기록 모으기'를 보세요.
 *  - 스프레드시트에 "events"(시험 기록), "state"(암기 현황) 시트를 자동으로 만들어 저장해요.
 *  - KEY 는 js/config.js 의 SYNC_KEY 와 같아야 해요.
 */
const KEY = "여기에-나만-아는-문구";

function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_(name, header){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if(!sh){ sh = ss.insertSheet(name); sh.appendRow(header); }
  return sh;
}

function doPost(e){
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try{
    const b = JSON.parse(e.postData.contents);
    if(b.key !== KEY) return out_({ok:false, error:"key"});
    const ev = sheet_("events", ["eventId","time","profileId","name","device","type","level","day","score","total","wrong(json)"]);
    const st = sheet_("state",  ["profileId","name","device","updated","doneCount","done(json)","level","day"]);
    const last = ev.getLastRow();
    const have = new Set(last > 1 ? ev.getRange(2,1,last-1,1).getValues().map(r=>r[0]) : []);
    const rows = [];
    (b.events||[]).forEach(x=>{ if(x.id && !have.has(x.id)) rows.push([x.id, x.t, b.profile.id, b.profile.name, b.device, x.type, x.level, x.day, x.score, x.total, JSON.stringify(x.wrong||[])]); });
    if(rows.length) ev.getRange(ev.getLastRow()+1,1,rows.length,rows[0].length).setValues(rows);
    if(b.state){
      let n = 0; Object.values(b.state.done||{}).forEach(a=> n += (a||[]).length);
      const row = [b.profile.id, b.profile.name, b.device, new Date(), n, JSON.stringify(b.state.done||{}), b.state.level, b.state.day];
      const ids = st.getLastRow() > 1 ? st.getRange(2,1,st.getLastRow()-1,1).getValues().map(r=>r[0]) : [];
      const i = ids.indexOf(b.profile.id);
      if(i >= 0) st.getRange(i+2,1,1,row.length).setValues([row]); else st.appendRow(row);
    }
    return out_({ok:true, added: rows.length});
  } catch(err){ return out_({ok:false, error:String(err)}); }
  finally { lock.releaseLock(); }
}

// 선생님 화면(admin/index.html)이 읽어 가는 주소: ...?action=all&key=문구
function doGet(e){
  if(!e.parameter || e.parameter.key !== KEY) return out_({ok:false, error:"key"});
  const get = n => { const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n); return sh && sh.getLastRow() > 1 ? sh.getRange(2,1,sh.getLastRow()-1,sh.getLastColumn()).getValues() : []; };
  return out_({ok:true, events:get("events"), state:get("state")});
}
