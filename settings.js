const $=id=>document.getElementById(id);
const presets={openai:'https://api.openai.com/v1',deepseek:'https://api.deepseek.com/v1',ollama:'http://localhost:11434/v1',openrouter:'https://openrouter.ai/api/v1'};
$('base').value=localStorage.getItem('tg-base')||$('base').value;
$('model').value=localStorage.getItem('tg-model')||'';
function endpointIdentity(){try{return TGEditor.endpoint($('base').value).url}catch{return ''}}
function restoreKey(){try{const saved=JSON.parse(localStorage.getItem('tg-secret')||'null');if(saved&&saved.url===endpointIdentity()){$('key').value=saved.key;$('remember').checked=true;return;}}catch{}$('key').value='';$('remember').checked=false;}
restoreKey();let bound=endpointIdentity();
$('consent').checked=localStorage.getItem('tg-consent')==='1';
for(const [k,v] of Object.entries(presets))if($('base').value.trim()===v)$('preset').value=k;
function revokeConsent(){localStorage.removeItem('tg-consent');$('consent').checked=false;}
function previewEndpoint(){try{$('endpointpreview').textContent='实际 POST 地址：'+TGEditor.endpoint($('base').value).url;}catch{$('endpointpreview').textContent='请输入有效的 API URL';}}
function endpointChanged(){const next=endpointIdentity();if(next!==bound){bound=next;restoreKey();}}
$('base').addEventListener('input',()=>{endpointChanged();revokeConsent();previewEndpoint();});
$('preset').onchange=()=>{if(presets[$('preset').value]){$('base').value=presets[$('preset').value];$('model').value='';endpointChanged();revokeConsent();previewEndpoint();}};
$('consent').onchange=()=>{if($('consent').checked)localStorage.setItem('tg-consent','1');else localStorage.removeItem('tg-consent');};
$('remember').onchange=()=>{if(!$('remember').checked)localStorage.removeItem('tg-secret');else if($('key').value.trim())saveSecret();};
previewEndpoint();
function saveSecret(){try{const ep=TGEditor.endpoint($('base').value);if($('remember').checked&&$('key').value.trim())localStorage.setItem('tg-secret',JSON.stringify({url:ep.url,key:$('key').value.trim()}));}catch{}}
function config(){const ep=TGEditor.endpoint($('base').value),model=$('model').value.trim();if(!model)throw Error('请填写 Model ID');return {...ep,model,key:$('key').value.trim()};}
function safeError(e){return String(e?.message||'未知错误').slice(0,300);}
function saveConfig(c){localStorage.setItem('tg-base',$('base').value.trim());localStorage.setItem('tg-model',c.model);if($('remember').checked&&c.key)saveSecret();else if(!$('remember').checked)localStorage.removeItem('tg-secret');if($('consent').checked)localStorage.setItem('tg-consent','1');else localStorage.removeItem('tg-consent');}
async function permission(c){const granted=await chrome.permissions.contains({origins:[c.origin]});if(!granted){const ok=await chrome.permissions.request({origins:[c.origin]});if(!ok)throw Error('未授权访问该 API 地址');}}
let busy=false;function setBusy(v){busy=v;$('save').disabled=v;$('test').disabled=v;$('forget').disabled=v;}
$('save').onclick=async()=>{if(busy)return;setBusy(true);$('status').textContent='正在保存…';try{const c=config();await permission(c);saveConfig(c);$('status').textContent='已保存。'+($('consent').checked?'捕获后会使用该配置自动增强。':'尚未授权发送，捕获后需在编辑器中确认。');}catch(e){$('status').textContent=safeError(e);}finally{setBusy(false);}};
$('test').onclick=async()=>{if(busy)return;setBusy(true);$('status').textContent='正在测试连接…';try{const c=config();await permission(c);saveConfig(c);await TGEditor.request(c,[{role:'user',content:'Reply with OK.'}]);$('status').textContent='连接成功：模型返回了文本。';}catch(e){$('status').textContent=safeError(e);}finally{setBusy(false);}};
$('forget').onclick=()=>{localStorage.removeItem('tg-secret');$('key').value='';$('remember').checked=false;$('status').textContent='已清除保存的 API Key。';};