const busy=new Set();
// Image bytes fetched here are not subject to the page's CORS policy; host_permissions covers the image CDN.
async function fetchImage(url){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000);
 try{
  const r=await fetch(url,{cache:'force-cache',credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal});
  if(!r.ok)return null;
  const type=(r.headers.get('content-type')||'').toLowerCase();
  if(type&&!/^image\//.test(type)&&!/octet-stream/.test(type))return null;
  const buf=await r.arrayBuffer();
  if(!buf.byteLength||buf.byteLength>12*1024*1024)return null;
  const bytes=new Uint8Array(buf);let bin='';
  for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return 'data:'+(type||'image/png')+';base64,'+btoa(bin);
 }catch{return null}finally{clearTimeout(timer)}
}
chrome.runtime.onMessage.addListener((req,sender,reply)=>{
 if(sender.id!==chrome.runtime.id)return;
 if(req?.type==='tg-image'){
  if(typeof req.url!=='string'||!/^https:\/\//i.test(req.url)||req.url.length>8192){reply({ok:false});return;}
  fetchImage(req.url).then(data=>reply(data?{ok:true,data}:{ok:false})).catch(()=>reply({ok:false}));
  return true;
 }
 if(sender.url!==chrome.runtime.getURL('popup.html')||req.type!=='capture'||!Number.isInteger(req.tabId))return;
 if(busy.has(req.tabId)){reply({ok:false,message:'当前页面正在捕获'});return;}
 busy.add(req.tabId);reply({ok:true});run(req).finally(()=>busy.delete(req.tabId));
});
async function run({tabId:id}){
 const badge=(text,title)=>Promise.all([chrome.action.setBadgeText({tabId:id,text}),chrome.action.setTitle({tabId:id,title})]);
 try{
  const tab=await chrome.tabs.get(id);if(!/^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(tab.url||''))throw Error('请打开 ChatGPT 对话');
  await badge('…','ThoughtGraph：正在扫描当前会话');
  const [r]=await chrome.scripting.executeScript({target:{tabId:id},files:['capture.js']});
  if(!r?.result?.ok)throw Error(r?.result?.message||'未捕获消息');
  const key='job-'+crypto.randomUUID();
  const existing=await chrome.storage.local.get(null);const expired=Object.keys(existing).filter(k=>k.startsWith('job-')&&Date.now()-(existing[k]?.time||0)>86400000);if(expired.length)await chrome.storage.local.remove(expired);
  await chrome.storage.local.set({[key]:{time:Date.now(),data:r.result.data}});
  try{await chrome.tabs.create({url:chrome.runtime.getURL('editor.html')+'#'+key});}catch(e){await chrome.storage.local.remove(key);throw e;}
  await badge('OK','ThoughtGraph：'+r.result.message);
 }catch(e){await badge('ERR',String(e)).catch(()=>{});}
}
