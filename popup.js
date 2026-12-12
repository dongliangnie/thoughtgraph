const $=id=>document.getElementById(id),msg=$('msg');
function summary(){
 const base=localStorage.getItem('tg-base')||'',model=localStorage.getItem('tg-model')||'',consent=localStorage.getItem('tg-consent')==='1',secret=(()=>{try{return JSON.parse(localStorage.getItem('tg-secret')||'null')}catch{return null}})();
 let host='';try{host=new URL(base).hostname}catch{}
 $('config').textContent=model?`当前：${host||base} · ${model}${consent?' · 已授权发送':' · 未授权发送'}`+(secret?.key?' · 已记住 Key':''):'尚未配置 API，请先打开 API 设置。';
}
summary();
$('settings').onclick=async()=>{
 try{await chrome.tabs.create({url:chrome.runtime.getURL('settings.html')});window.close();}
 catch(e){msg.textContent=String(e?.message||e);}
};
$('edit').onclick=async()=>{
 const capture=$('edit');if(capture.disabled)return;capture.disabled=true;msg.textContent='正在准备…';
 try{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.id||!/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(tab.url||''))throw Error('请先打开 ChatGPT 会话。');const r=await chrome.runtime.sendMessage({type:'capture',tabId:tab.id});if(!r?.ok)throw Error(r?.message||'启动失败');window.close();}catch(e){msg.textContent=String(e?.message||e);capture.disabled=false;}
};