
'use strict';
(()=>{
const tokenKey='daily-journal-cloud-session-v1';
let token='',revision=null,connected=false,timer=null,dirty=false,busy=false,proposal=null,epoch=0;
try{token=sessionStorage.getItem(tokenKey)||''}catch{}
const status=s=>$('cloudStatus').textContent=s;
const aiStatus=s=>$('aiStatus').textContent=s;
const canonical=days=>JSON.stringify(Object.entries(days).sort(([a],[b])=>a.localeCompare(b)).map(([date,d])=>[date,{fields:FIELDS.map(k=>d[k]||''),groups:GROUPS.map(([k])=>d.groups[k].map(t=>[t.text,t.done]))}]));
const normalized=days=>Object.fromEntries(Object.entries(days).map(([d,v])=>[d,cleanDay(v)]));
function buttons(){ $('disconnectCloud').hidden=!connected;$('syncCloud').hidden=!token;$('cloudToken').hidden=connected;$('connectCloud').hidden=connected; }
async function api(path,method='GET',payload){
 const res=await fetch('/api/'+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+token,...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{})});
 const result=await res.json().catch(()=>({error:'無法讀取雲端回應'}));if(!res.ok){const e=Error(result.error||'雲端錯誤');e.status=res.status;throw e}return result;
}
function pause(msg){connected=false;revision=null;clearTimeout(timer);status(msg);buttons()}
function schedule(){if(!connected)return;dirty=true;clearTimeout(timer);timer=setTimeout(push,1100);status('本機已儲存；等待雲端同步…')}
async function push(){
 if(!connected||busy||!dirty)return;
 const generation=epoch;busy=true;dirty=false;const sent=JSON.stringify(data);
 try{const r=await api('journal','PUT',{revision,days:JSON.parse(sent)});if(generation!==epoch)return;revision=r.revision;status('已同步至私人雲端 · '+new Date().toLocaleTimeString('zh-TW'))}
 catch(e){if(generation===epoch){dirty=true;pause(e.message+'。本機內容仍在，請重新同步。')}}
 finally{busy=false;if(generation===epoch&&connected&&dirty)schedule()}
}
async function connect(){
 if(busy)return;
 const entered=$('cloudToken').value.trim();if(entered)token=entered;
 if(!token){status('請輸入部署時設定的私人存取密碼');return}
 busy=true;clearTimeout(timer);connected=false;const generation=++epoch;status('正在連線…');
 try{
  const r=await api('journal');if(generation!==epoch)return;
  const remote=normalized(r.days||{});const merged={...remote};
  for(const [d,local] of Object.entries(data)){
    if(!remote[d]){merged[d]=local;continue}
    if(canonical({[d]:remote[d]})===canonical({[d]:local}))continue;
    // No silent conflict resolution. Preserve both versions via local backup.
    download(JSON.stringify({version:1,days:data},null,2),'同步前本機備份.json','application/json');
    if(!confirm(d+' 有不同的本機與雲端版本。已嘗試下載本機備份。按確定保留本機版本並在同步時更新雲端；按取消保留雲端版本。')){
      if(!confirm('確定採用 '+d+' 的雲端版本？取消將中止同步，不修改任何版本。'))throw Error('已中止衝突同步');
    }else merged[d]=local;
  }
  const needsPush=canonical(merged)!==canonical(remote);
  if(needsPush){const w=await api('journal','PUT',{revision:r.revision,days:merged});revision=w.revision}else revision=r.revision;
  // Do not lose edits made while network requests were in flight.
  data=merged;persistAll();go(current);
  try{sessionStorage.setItem(tokenKey,token)}catch{}
  $('cloudToken').value='';connected=true;dirty=false;status('已登入；日記修改將自動同步。');buttons();
 }catch(e){pause(e.message+'；本機紀錄保留。')}
 finally{busy=false;document.querySelectorAll('[data-field]').forEach(x=>x.disabled=false)}
}
// Lock the existing journal during initial synchronization to avoid race with edits.
async function guardedConnect(){
 if(busy)return;
 const lock=[...document.querySelectorAll('.layout input,.layout textarea,.layout button,.date-controls input,.date-controls button,#import,#applyImport')];
 lock.forEach(x=>x.disabled=true);
 try{await connect()}finally{lock.forEach(x=>x.disabled=false)}
}
$('connectCloud').onclick=guardedConnect;$('syncCloud').onclick=guardedConnect;
$('disconnectCloud').onclick=()=>{if(busy){status('同步中，完成後再登出');return}if(dirty&&!confirm('尚有本機修改未同步，確定登出？'))return;epoch++;token='';try{sessionStorage.removeItem(tokenKey)}catch{}pause('已登出；本機紀錄仍可使用。');};
const originalSave=save;save=function(){originalSave();schedule()};
const originalPersist=persistAll;persistAll=function(){originalPersist();schedule()};
const input=$('aiInput');
const fieldNames={lifeNote:'生活',mood:'心情與身體',reflection:'想法與收穫',blockers:'待驗證',stop:'收工訊號',reviewDone:'完成紀錄',reviewLearn:'學到的事',reviewHard:'困難',tomorrow:'明天第一件事'};
function showPatch(p){
 const el=$('aiRows');el.replaceChildren();
 for(const [type,rows] of [['notes',p.notes],['tasks',p.tasks]])for(const item of rows){
  const label=document.createElement('label');label.className='field';
  const title=document.createElement('span');title.textContent=type==='notes'?fieldNames[item.field]:GROUPS.find(([k])=>k===item.group)?.[1]+'（行動）';
  const box=document.createElement('textarea');box.rows=2;box.value=item.text;box.oninput=()=>item.text=box.value;label.append(title,box);
  if(type==='tasks'){const toggle=document.createElement('input');toggle.type='checkbox';toggle.style.width='auto';toggle.checked=item.done;toggle.onchange=()=>item.done=toggle.checked;label.append(toggle,document.createTextNode(' 已完成'))}
  const remove=document.createElement('button');remove.textContent='略過這項';remove.onclick=()=>{rows.splice(rows.indexOf(item),1);showPatch(p)};label.append(remove);el.append(label)
 }
 $('aiPreview').hidden=false;aiStatus(p.notes.length+p.tasks.length?'請檢查及編輯，再確認寫入。':'沒有辨識到新的紀錄。')
}
$('organizeAI').onclick=async()=>{
 if(!connected){aiStatus('請先登入私人雲端');return}
 if(!input.value.trim()){aiStatus('先輸入想記下的內容');return}
 const date=current,raw=input.value,existing=JSON.parse(JSON.stringify(draft));$('organizeAI').disabled=true;aiStatus('正在整理…');proposal=null;$('aiPreview').hidden=true;
 try{const p=await api('organize','POST',{date,text:raw,existing});proposal={date,raw,p};showPatch(p)}
 catch(e){aiStatus(e.message+'。原始文字未刪除。')}
 finally{$('organizeAI').disabled=false}
};
$('cancelAI').onclick=()=>{proposal=null;$('aiPreview').hidden=true;aiStatus('已取消；原始文字保留。')};
$('applyAI').onclick=()=>{
 if(!proposal)return;if(current!==proposal.date){aiStatus('請切回 '+proposal.date+' 再確認，避免寫入錯誤日期。');return}
 const p=proposal.p;
 for(const n of p.notes){const v=n.text.trim();if(!v||!fieldNames[n.field])continue;const old=draft[n.field]||'';if(!old.includes(v))draft[n.field]=old?old+'\n'+v:v}
 for(const t of p.tasks){const v=t.text.trim();if(!v||!draft.groups[t.group])continue;const old=draft.groups[t.group].find(x=>x.text.trim()===v);if(old){if(t.done)old.done=true}else draft.groups[t.group].push(task(v,t.done===true))}
 save();render();if(input.value===proposal.raw)input.value='';proposal=null;$('aiPreview').hidden=true;aiStatus('已寫入本機日記；已登入時會自動同步。');
};
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
$('speechInput').onclick=()=>{
 if(!SR){aiStatus('此瀏覽器不支援網頁語音辨識，請使用手機鍵盤麥克風或 Windows Win+H。');input.focus();return}
 if(!confirm('瀏覽器語音辨識可能將音訊傳給其語音服務。確定使用？'))return;
 try{const r=new SR();r.lang='zh-TW';r.interimResults=false;r.onresult=e=>{input.value+=(input.value?' ':'')+Array.from(e.results).map(x=>x[0].transcript).join('');aiStatus('語音已轉成文字，請確認後整理。')};r.onerror=()=>aiStatus('語音辨識失敗，可改用鍵盤麥克風。');r.start();aiStatus('請開始說話…')}catch{aiStatus('無法啟用語音輸入')}
};
buttons();if(token)guardedConnect();
})();
