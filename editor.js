const $=id=>document.getElementById(id);let data=null,states=[],running=false,testing=false,controller=null;let layout={},undoStack=[];
const labels={pending:'未处理',running:'润色中',edited:'已润色',unchanged:'原文不变',skipped:'保护 / 跳过',failed:'失败 · 保留原文',deleted:'已删除'};
const presets={openai:'https://api.openai.com/v1',deepseek:'https://api.deepseek.com/v1',ollama:'http://localhost:11434/v1',openrouter:'https://openrouter.ai/api/v1'};
$('base').value=localStorage.getItem('tg-base')||$('base').value;$('model').value=localStorage.getItem('tg-model')||'';
$('parallel').value=localStorage.getItem('tg-parallel')||'3';$('scope').value=localStorage.getItem('tg-scope')||$('scope').value;$('style').value=localStorage.getItem('tg-style')||$('style').value;
function endpointIdentity(){try{return TGEditor.endpoint($('base').value).url}catch{return ''}}
function restoreKey(){try{const saved=JSON.parse(localStorage.getItem('tg-secret')||'null');if(saved&&saved.url===endpointIdentity()){ $('key').value=saved.key;$('remember').checked=true;return;}}catch{}$('key').value='';$('remember').checked=false;}
restoreKey();let boundEndpoint=endpointIdentity();
function endpointChanged(){const next=endpointIdentity();if(next!==boundEndpoint){boundEndpoint=next;restoreKey();}}
$('base').addEventListener('input',endpointChanged);
$('parallel').onchange=()=>localStorage.setItem('tg-parallel',$('parallel').value);$('scope').onchange=()=>localStorage.setItem('tg-scope',$('scope').value);$('style').onchange=()=>localStorage.setItem('tg-style',$('style').value);
$('remember').onchange=()=>{if(!$('remember').checked)localStorage.removeItem('tg-secret');else if($('key').value.trim()&&endpointIdentity())localStorage.setItem('tg-secret',JSON.stringify({url:endpointIdentity(),key:$('key').value.trim()}));};

function revokeConsent(){localStorage.removeItem('tg-consent');$('consent').checked=false;}
$('consent').checked=localStorage.getItem('tg-consent')==='1';
$('consent').onchange=()=>{if($('consent').checked)localStorage.setItem('tg-consent','1');else localStorage.removeItem('tg-consent');};
$('preset').onchange=()=>{if(presets[$('preset').value]){$('base').value=presets[$('preset').value];$('model').value='';endpointChanged();}revokeConsent();};
$('base').addEventListener('input',revokeConsent);
$('forget').onclick=()=>{localStorage.removeItem('tg-secret');$('key').value='';$('remember').checked=false;revokeConsent();$('teststatus').textContent='已清除本地保存的 API Key。';};
function previewEndpoint(){try{$('endpointpreview').textContent='实际 POST 地址：'+TGEditor.endpoint($('base').value).url;}catch{$('endpointpreview').textContent='请输入有效的 API URL';}}
$('base').addEventListener('input',previewEndpoint);$('preset').addEventListener('change',previewEndpoint);previewEndpoint();
function config(){endpointChanged();const ep=TGEditor.endpoint($('base').value),model=$('model').value.trim();if(!model)throw Error('请填写 Model ID');return {...ep,model,key:$('key').value.trim()};}
function safeError(e){return String(e?.message||'未知错误').slice(0,300);}
async function permission(c){const granted=await chrome.permissions.contains({origins:[c.origin]});if(!granted){const ok=await chrome.permissions.request({origins:[c.origin]});if(!ok)throw Error('未授权访问 API 地址');}localStorage.setItem('tg-base',$('base').value);localStorage.setItem('tg-model',c.model);if($('remember').checked&&c.key)localStorage.setItem('tg-secret',JSON.stringify({url:c.url,key:c.key}));}
function controls(){for(const id of ['preset','base','model','key','scope','style','parallel','remember','consent','forget','revisionMode','target','instruction'])$(id).disabled=running||testing;$('test').disabled=running||testing;$('start').disabled=!data||running||testing;$('retry').disabled=!data||running||testing||!states.some(s=>s.state==='failed');$('stop').disabled=!running;$('stopRevision').disabled=!running;$('export').disabled=!data||running||testing||!states.some(s=>['edited','unchanged','skipped','deleted'].includes(s.state))||states.every(s=>s.state==='deleted');$('revise').disabled=!data||running||testing;$('undo').disabled=running||testing||!undoStack.length;}
function currentMessage(i){const m=data.messages[i],s=states[i];return s.html?{role:m.role,html:s.html,text:s.text}:m;}
function currentData(preview=false){const list=[];data.messages.forEach((_,i)=>{if(states[i]?.state!=='deleted')list.push(currentMessage(i))});return {...data,messages:list,layout,preview,edited:states.some(s=>['edited','unchanged','deleted'].includes(s.state)),notice:preview?'当前稿件 · 未处理或失败的内容暂用捕获文字。':data.notice+' AI 编辑稿；仅包含当前版本。'};}
function refreshPreview(){if(!data)return;$('preview').srcdoc=tgRender(currentData(true));$('previewstatus').textContent=summary();}
function chat(text,kind=''){const p=document.createElement('p');p.className=kind;p.textContent=text;const log=$('chat');log.append(p);const wrap=log.closest('details');if(wrap)wrap.open=true;log.scrollTop=log.scrollHeight;}
function snapshot(){undoStack.push({states:states.map(s=>({...s})),layout:{...layout}});if(undoStack.length>12)undoStack.shift();}
$('undo').onclick=()=>{if(running||!undoStack.length)return;const previous=undoStack.pop();states=previous.states;layout=previous.layout;states.forEach((_,i)=>draw(i));refreshPreview();chat('已撤销上一次修改。');controls();};
$('revisionMode').onchange=()=>{$('targetLabel').hidden=$('revisionMode').value==='layout';};
$('test').onclick=async()=>{if(running||testing)return;testing=true;controls();try{const c=config();await permission(c);$('teststatus').textContent='正在测试连接…';await TGEditor.request(c,[{role:'user',content:'Reply with OK.'}]);$('teststatus').textContent='连接成功：模型返回了文本。';}catch(e){$('teststatus').textContent=safeError(e);}finally{testing=false;controls();}};
function syncTargetOption(i){const opt=$('target').querySelector('option[value="'+i+'"]');if(!opt)return;if(!opt.dataset.label)opt.dataset.label=opt.textContent;opt.disabled=states[i].state==='deleted';opt.textContent=(opt.disabled?'[已删除] ':'')+opt.dataset.label;if(opt.disabled&&$('target').value===String(i))$('target').value='all';}
 function draw(i){const s=states[i],m=data.messages[i];let row=$('r'+i);if(!row){row=document.createElement('details');row.id='r'+i;row.className='row';$('rows').append(row);}const open=row.open;row.replaceChildren();const summary=document.createElement('summary'),tag=document.createElement('span');tag.className='state';tag.textContent=labels[s.state]||s.state;summary.append(tag,document.createTextNode(`${i+1}. ${m.role==='user'?'YOU':'CHATGPT'} · ${m.text.replace(/\s+/g,' ').slice(0,90)}`));row.append(summary);if(s.reason){const p=document.createElement('p');p.className=s.state==='failed'?'error':'muted';p.textContent=s.reason;row.append(p);}if(s.state==='deleted'){const p=document.createElement('p');p.className='muted';p.textContent='这条回答已从预览和导出中删除。';row.append(p);}else{const compare=document.createElement('div');compare.className='compare';for(const [label,text] of [['原文',m.text],['润色版',s.text||m.text]]){const box=document.createElement('div'),caption=document.createElement('p'),pre=document.createElement('pre');caption.textContent=label;pre.textContent=text;box.append(caption,pre);compare.append(box);}row.append(compare);}const actions=document.createElement('div');actions.className='rowactions';if(s.state==='deleted'){const restore=document.createElement('button');restore.textContent='恢复';restore.disabled=running||testing;restore.onclick=()=>{if(running||testing)return;states[i]=s.prev||{state:'pending'};draw(i);refreshPreview();controls();$('status').textContent='已恢复第 '+(i+1)+' 条回答。';};actions.append(restore);}else{const edit=document.createElement('button');edit.textContent=m.role==='assistant'?'修改回答':'修改提问';edit.disabled=running||testing;edit.onclick=()=>{if(running||testing)return;$('revisionMode').value='text';$('targetLabel').hidden=false;$('target').value=String(i);$('instruction').focus();$('instruction').scrollIntoView({block:'center',behavior:'smooth'});$('status').textContent='已选中第 '+(i+1)+' 条，输入要求后点击应用修改。';};actions.append(edit);if(m.role==='assistant'){const del=document.createElement('button');del.className='danger';del.textContent='删除回答';del.disabled=running||testing;del.onclick=()=>{if(running||testing)return;if(!confirm('删除第 '+(i+1)+' 条 GPT 回答？可在导出前恢复或撤销。'))return;snapshot();states[i]={state:'deleted',prev:{...states[i]}};draw(i);refreshPreview();controls();$('status').textContent='已删除第 '+(i+1)+' 条回答；可恢复或撤销。';};actions.append(del);}}row.append(actions);row.open=open;syncTargetOption(i);}
function summary(){const count=k=>states.filter(s=>s.state===k).length;return `已润色 ${count('edited')} · 原文不变 ${count('unchanged')} · 跳过 ${count('skipped')} · 删除 ${count('deleted')} · 失败 ${count('failed')} · 未处理 ${count('pending')} · 进行中 ${count('running')}`;}
const allowedLayout={imageWidth:[480,600,720,900],fontSize:[15,16,17,18,19,20],contentWidth:[680,780,900,1020],mathScale:[1.12,1.18,1.3,1.4],codeTheme:['light','dark']};
async function reviseLayout(c,instruction,signal){const system='你是技术博客排版编辑。用户会提出排版需求。只能调整这些可选值：'+JSON.stringify(allowedLayout)+'。输出 JSON 对象 {"changes":{},"note":"..."}。仅返回用户要求改变的键和值；不支持的需求用 note 说明。禁止 CSS、HTML、脚本、任意属性。';const raw=await TGEditor.request(c,[{role:'system',content:system},{role:'user',content:JSON.stringify({current:{imageWidth:720,fontSize:16,contentWidth:780,mathScale:1.18,codeTheme:'dark',...layout},request:instruction})}],signal);const obj=JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));if(!obj.changes||typeof obj.changes!=='object'||Array.isArray(obj.changes))throw Error('排版返回格式错误');for(const [k,v] of Object.entries(obj.changes)){if(!Object.hasOwn(allowedLayout,k)||!allowedLayout[k].includes(v))throw Error('排版返回了不支持的属性或值');}layout={...layout,...obj.changes};return '已应用排版：'+(Object.entries(obj.changes).map(([k,v])=>k+' = '+v).join('，')||'无可用修改')+(typeof obj.note==='string'?'。'+obj.note.slice(0,300):'');}
async function run(retry,instruction=''){if(running||testing||!data)return;const isRevision=!!instruction;if(!$('consent').checked){$('status').textContent='请先确认允许发送选定文字。';if(isRevision){$('firstpass').open=true;chat('请先在初次润色区域勾选 API 数据发送授权。','error');}return;}
 running=true;controller=new AbortController();controls();try{const c=config(),scope=$('scope').value,style=$('style').value;await permission(c);if(isRevision)chat(instruction,'request');snapshot();
 if(isRevision&&$('revisionMode').value==='layout'){const note=await reviseLayout(c,instruction,controller.signal);chat(note);refreshPreview();return;}
 const target=$('target').value;
 const targets=states.map((s,i)=>i).filter(i=>states[i].state!=='deleted'&&(isRevision?(target==='all'||target===data.messages[i].role||target===String(i)):(scope==='all'||data.messages[i].role===scope)&&(retry?states[i].state==='failed':['pending','failed'].includes(states[i].state))));
 const concurrency=Math.min(6,Math.max(1,Number($('parallel').value)||3));
 const polishStyle=isRevision?'editorial':style;
 let changed=0,failed=0;
 // Build one queue of API requests across all target messages, so every slot stays busy and the next message starts as soon as its first batch can run.
 const tasks=[];
 for(const i of targets){
  const old=states[i];
  let p;try{p=TGEditor.plan(currentMessage(i));}catch(e){failed++;states[i]={...old,state:old.html?'edited':'failed',reason:safeError(e)};draw(i);continue;}
  if(!p.entries.length){states[i]={state:'skipped',reason:'没有可安全润色的文字'};draw(i);continue;}
  tasks.push({i,old,input:currentMessage(i),p,results:new Map(),left:p.batches.length,failed:'',done:false});
 }
 const jobs=[];
 const rounds=Math.max(0,...tasks.map(t=>t.p.batches.length));
 for(let b=0;b<rounds;b++)for(const task of tasks){const batch=task.p.batches[b];if(batch)jobs.push({task,batch});}
 const totalJobs=jobs.length;
 $('progress').max=Math.max(1,totalJobs);$('progress').value=0;
 let jobDone=0,active=0,nextJob=0,fatal='',msgDone=0;
 function finishTask(task){
  if(task.done)return;
  if(controller.signal.aborted){states[task.i]={...task.old,reason:'已停止，保留此前稿件'};}
  else if(task.failed){failed++;states[task.i]={...task.old,state:task.old.html?'edited':'failed',reason:task.failed};}
  else{
   try{const result=TGEditor.apply(task.p,task.results);if(result.state==='edited'){states[task.i]=result;changed++;}else{states[task.i]=task.old.html?{...task.old,state:'edited',reason:result.reason}:result;}}
   catch(e){failed++;states[task.i]={...task.old,state:task.old.html?'edited':'failed',reason:safeError(e)};}
  }
  task.done=true;msgDone++;draw(task.i);
 }
 async function worker(){
  while(!controller.signal.aborted&&nextJob<jobs.length){
   const job=jobs[nextJob++];
   if(job.task.failed||job.task.done){jobDone++;$('progress').value=jobDone;continue;}
   active++;states[job.task.i]={...states[job.task.i],state:'running'};draw(job.task.i);
   try{
    const output=await TGEditor.request(c,TGEditor.batchMessages(job.task.input.role,polishStyle,instruction,job.batch),controller.signal);
    for(const [id,text] of TGEditor.parse(output,job.batch))job.task.results.set(id,text);
   }catch(e){
    if(controller.signal.aborted)job.task.failed='已停止';
    else{job.task.failed=safeError(e);if(e.fatal||[401,403,404,429].includes(e.status)){fatal=safeError(e);controller.abort();}}
   }finally{
    active--;jobDone++;$('progress').value=jobDone;job.task.left--;
    if(job.task.left===0||job.task.failed)finishTask(job.task);
    $('status').textContent=`并发 ${active}/${concurrency} · 请求 ${jobDone}/${totalJobs} · 消息 ${msgDone}/${tasks.length}\n${summary()}`;
   }
  }
 }
 await Promise.all(Array.from({length:Math.min(concurrency,jobs.length)},()=>worker()));
 const report=(fatal?fatal+'；已停止。':controller.signal.aborted?'已停止。':'处理结束。')+` 修改 ${changed}/${targets.length} 条，失败 ${failed} 条。`;$('status').textContent=report+'\n'+summary();if(isRevision)chat(report,failed?'error':'');else if(!failed&&!controller.signal.aborted){$('firstpass').open=false;$('settings').open=false;}refreshPreview();
 }catch(e){$('status').textContent=safeError(e);if(isRevision)chat(safeError(e),'error');}finally{running=false;controller=null;controls();states.forEach((_,i)=>draw(i));}}
$('start').onclick=()=>run(false);$('retry').onclick=()=>run(true);$('stop').onclick=$('stopRevision').onclick=()=>controller?.abort();$('revise').onclick=()=>{const instruction=$('instruction').value.trim();if(!instruction){chat('请输入修改需求。','error');return;}if(instruction.length>4000){chat('修改需求请控制在 4000 字以内。','error');return;}run(false,instruction);};
$('instruction').addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();$('revise').click();}});
function exportFile(){if(!data)return;const live=states.map((s,i)=>i).filter(i=>states[i].state!=='deleted');if(!live.length){$('status').textContent='所有消息均已删除，没有可导出的内容。';return;}const missing=live.filter(i=>data.messages[i].role==='user'&&!['edited','unchanged','skipped'].includes(states[i].state)).length;const allMissing=live.filter(i=>['pending','failed','running'].includes(states[i].state)).length;if(missing){$('status').textContent=`还有 ${missing} 条提问未经成功编辑，请先润色所有提问或重试失败消息。`;chat($('status').textContent,'error');return;}if(allMissing&&!confirm(`仍有 ${allMissing} 条回答未成功润色。是否按当前稿件导出（这些回答仅保留捕获内容）？`))return;const out=currentData();const deleted=data.messages.length-live.length;out.notice=data.notice+` AI 编辑稿：成功编辑 ${states.filter(s=>s.state==='edited').length} 条；删除回答 ${deleted} 条；模型无需修改或受保护内容可能保持原样。未处理或失败 ${allMissing} 条。`;const html=tgRender(out),url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=(data.title.replace(/[\\/:*?"<>|]/g,'_').slice(0,90)||'conversation')+'-enhanced.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
$('export').onclick=exportFile;
async function autoEnhance(){
 if(!data||running||testing)return;
 if(!$('model').value.trim()||!$('base').value.trim()){$('settings').open=true;$('status').textContent='填写 API 配置并授权后，捕获会自动增强。';return;}
 if(!$('consent').checked){$('settings').open=true;$('status').textContent='勾选“允许发送所选文字”后，捕获会自动增强；也可手动点击开始润色。';return;}
 let c;try{c=config()}catch(e){$('settings').open=true;$('status').textContent=safeError(e);return;}
 const local=/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//i.test($('base').value.trim());
 if(!c.key&&!local){$('settings').open=true;$('status').textContent='未保存 API Key；填写并记住后即可自动增强。';return;}
 let granted=false;try{granted=await chrome.permissions.contains({origins:[c.origin]})}catch{}
 if(!granted){$('settings').open=true;$('status').textContent='首次使用请点击“开始润色”完成一次授权，之后捕获会自动增强。';return;}
 if(!running&&!testing)await run(false);
}
(async()=>{try{const key=location.hash.slice(1);if(!/^job-[\da-f-]+$/.test(key))throw Error('请通过扩展捕获会话');const job=(await chrome.storage.local.get(key))[key];if(!job?.data?.messages?.length)throw Error('会话不存在或已读取，请重新捕获');data=job.data;await chrome.storage.local.remove(key);history.replaceState(null,'',location.pathname);states=data.messages.map(()=>({state:'pending'}));$('title').textContent=data.title;$('info').textContent=`${data.messages.length} 条消息 · ${data.date}`;$('status').textContent=`已载入 ${data.messages.length} 条消息。`;data.messages.forEach((m,i)=>{const opt=document.createElement('option');opt.value=String(i);opt.textContent=`#${i+1} ${m.role==='user'?'提问':'回答'} · ${m.text.replace(/\s+/g,' ').slice(0,45)}`;opt.dataset.label=opt.textContent;$('target').append(opt);});states.forEach((_,i)=>draw(i));$('settings').open=!$('model').value;refreshPreview();autoEnhance();}catch(e){$('title').textContent='无法读取会话';$('status').textContent=safeError(e);}finally{controls();}})();
