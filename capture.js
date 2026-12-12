(async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const roleValues=['user','assistant'];
 const families=[
  {name:'search-unit',selector:'[data-content-search-unit-key$=":user"],[data-content-search-unit-key$=":assistant"],[data-chatgpt-search-unit-key$=":user"],[data-chatgpt-search-unit-key$=":assistant"]',role:n=>(n.getAttribute('data-content-search-unit-key')||n.getAttribute('data-chatgpt-search-unit-key')||'').split(':').pop()},
  {name:'transcript',selector:'[data-message-role="user"],[data-message-role="assistant"]',role:n=>n.getAttribute('data-message-role')},
  {name:'legacy',selector:'[data-message-author-role="user"],[data-message-author-role="assistant"]',role:n=>n.getAttribute('data-message-author-role')},
  {name:'turn-wrapper',selector:'[data-turn="user"],[data-turn="assistant"]',role:n=>n.getAttribute('data-turn')}
 ];
 const ui='[data-message-attribution],[data-message-actions],[data-message-content-controls],[data-conversation-role],.sr-only,[popover],[role="menu"],[data-testid$="turn-action-button"]';
 const counts=()=>Object.fromEntries(families.map(f=>[f.name,document.querySelectorAll(f.selector).length]));
 const candidates=f=>[...document.querySelectorAll(f.selector)].filter(n=>!n.parentElement?.closest(f.selector)&&!n.closest('nav,aside,[hidden],[aria-hidden="true"]')&&n.getClientRects().length&&getComputedStyle(n).visibility!=='hidden');
 const choose=()=>{const all=families.map(f=>({f,nodes:candidates(f)}));return all.find(x=>new Set(x.nodes.map(x.f.role)).size===2)||all.find(x=>x.nodes.length)};
 const allowed=new Set('p div span h1 h2 h3 h4 h5 h6 ul ol li pre code blockquote table thead tbody tfoot tr th td strong b em i s del u hr br a img details summary sup sub kbd mark dl dt dd math mrow mi mn mo mtext mfrac msup msub msubsup msqrt mroot mtable mtr mtd mover munder munderover mspace mfenced semantics annotation menclose mstyle mpadded mphantom mmultiscripts mprescripts none'.split(' '));
 const ignored=new Set('script style button input textarea select object embed video audio'.split(' '));
 
 const svgTags=new Set('svg g path rect circle ellipse line polyline polygon text tspan defs marker clipPath mask pattern linearGradient radialGradient stop use symbol title desc filter feGaussianBlur feOffset feColorMatrix feBlend feComposite feFlood feMerge feMergeNode feDropShadow'.split(' '));
 const svgAttrs=new Set('id viewBox preserveAspectRatio x y x1 y1 x2 y2 cx cy r rx ry width height d points transform dx dy rotate textLength lengthAdjust gradientUnits gradientTransform offset spreadMethod markerWidth markerHeight markerUnits orient refX refY patternUnits patternContentUnits patternTransform clipPathUnits maskUnits maskContentUnits filterUnits primitiveUnits in in2 result stdDeviation values type operator k1 k2 k3 k4'.split(' '));
 const svgStyles='fill stroke stroke-width stroke-linecap stroke-linejoin stroke-dasharray stroke-dashoffset stroke-opacity fill-opacity fill-rule clip-rule opacity color font-family font-size font-weight font-style text-anchor dominant-baseline alignment-baseline letter-spacing paint-order vector-effect visibility display stop-color stop-opacity flood-color flood-opacity marker-start marker-mid marker-end clip-path mask filter'.split(' ');
 function validPaint(v){return !/url\s*\(/i.test(v)||/^url\(["']?#[\w:.-]+["']?\)$/.test(v)}
 function snapshotSvg(n){
   const rect=n.getBoundingClientRect();if(rect.width<48||rect.height<25)return null;
   const ns='http://www.w3.org/2000/svg';
   function cloneSvg(src){if(src.nodeType===3)return document.createTextNode(src.nodeValue);if(src.nodeType!==1||src.namespaceURI!==ns||!svgTags.has(src.localName))return null;const x=document.createElementNS(ns,src.localName);for(const a of src.attributes){if(svgAttrs.has(a.name))x.setAttribute(a.name,a.value);else if(['href','xlink:href'].includes(a.name)&&/^#[\w:.-]+$/.test(a.value))x.setAttribute('href',a.value);}
     const css=getComputedStyle(src);for(const prop of svgStyles){let v=css.getPropertyValue(prop);if(!v)continue;v=v.replace(/url\(["']?[^)#]*#([\w:.-]+)["']?\)/g,'url(#$1)');if(validPaint(v))x.style.setProperty(prop,v);}
     for(const ch of src.childNodes){const y=cloneSvg(ch);if(y)x.append(y);}return x;}
   const x=cloneSvg(n);if(!x)return null;x.setAttribute('xmlns',ns);x.setAttribute('width',String(Math.ceil(rect.width)));x.setAttribute('height',String(Math.ceil(rect.height)));if(!x.hasAttribute('viewBox'))x.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
   // Preserve contrast for diagrams whose text inherits the ChatGPT page theme.
   const bg=document.createElementNS(ns,'rect');const vb=x.getAttribute('viewBox').split(/[ ,]+/).map(Number);if(vb.length===4&&vb.every(Number.isFinite)){for(const [i,a] of ['x','y','width','height'].entries())bg.setAttribute(a,String(vb[i]));let parent=n;let color='';while(parent){const c=getComputedStyle(parent).backgroundColor;if(c&&c!=='transparent'&&!/rgba\([^)]*,\s*0\s*\)$/.test(c)){color=c;break;}parent=parent.parentElement;}bg.setAttribute('fill',color||((getComputedStyle(n).colorScheme||'').includes('dark')?'#202123':'#fff'));x.prepend(bg);}
   return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(x));
 }
 function embedVisual(out,src,alt){const fig=document.createElement('figure');fig.className='tg-visual';const x=document.createElement('img');x.src=src;x.alt=alt;fig.append(x);const cap=document.createElement('figcaption');cap.textContent=alt+' · 静态快照 · ';const a=document.createElement('a');a.href=location.href;a.rel='noreferrer';a.textContent='在原对话中查看';cap.append(a);fig.append(cap);out.append(fig);}
 function interactiveFrame(n){try{const d=n.contentDocument;if(!d||!d.documentElement)return null;const html='<!doctype html>'+d.documentElement.outerHTML;if(html.length<200||html.length>1500000)return null;return html;}catch{return null}}
 function embedInteractive(out,html,label,height){const fig=document.createElement('figure');fig.className='tg-visual tg-interactive';const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.setAttribute('loading','lazy');frame.setAttribute('title',label);frame.setAttribute('srcdoc',html);frame.style.height=Math.max(240,Math.min(680,Math.ceil(height||420)))+'px';fig.append(frame);const cap=document.createElement('figcaption');cap.textContent=label+' · 交互副本（仅自包含内容可离线运行）';fig.append(cap);out.append(fig);}
 function raster(n){try{if(n.localName==='canvas'){if(!n.width||!n.height)return null;return n.toDataURL('image/png')}if(!n.complete||!n.naturalWidth)return null;const c=document.createElement('canvas'),scale=Math.min(1,8192/Math.max(n.naturalWidth,n.naturalHeight));c.width=Math.max(1,Math.round(n.naturalWidth*scale));c.height=Math.max(1,Math.round(n.naturalHeight*scale));c.getContext('2d').drawImage(n,0,0,c.width,c.height);return c.toDataURL('image/png')}catch{return null;}}
 // Images are almost always cross-origin in ChatGPT. Drawing them into a canvas taints it, so toDataURL throws and the picture degrades to a bare link. Fetch the original bytes instead: full resolution, original compression, no re-encode.
 const imageData=new WeakMap(),imageKey=new WeakMap(),imageByUrl=new Map();
 function imgCandidates(n){
   const items=[];const raws=[n.getAttribute('srcset'),n.getAttribute('data-srcset')];const picture=n.closest('picture');if(picture)for(const s of picture.querySelectorAll('source'))raws.push(s.getAttribute('srcset'),s.getAttribute('data-srcset'));
   for(const raw of raws){if(!raw)continue;for(const part of raw.split(',')){const m=part.trim().match(/^(\S+)(?:\s+([\d.]+)([wx]))?$/i);if(!m)continue;items.push({url:m[1],score:m[3]==='w'?+m[2]:m[3]==='x'?+m[2]*1e4:0});}}
   items.sort((a,b)=>b.score-a.score);
   const out=[];const add=v=>{if(!v||/^data:/i.test(v)||/^javascript:/i.test(v))return;try{const u=new URL(v,location.href).href;if(/^(https?|blob):/i.test(u)&&!out.includes(u))out.push(u)}catch{}};
   for(const x of items)add(x.url);
   add(n.currentSrc);add(n.getAttribute('src'));add(n.getAttribute('data-src'));
   return out;
 }
 function blobToDataUrl(b){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)})}
 async function fetchOnce(url,credentials){
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);
   try{
     const r=await fetch(url,{credentials,cache:'force-cache',signal:ctl.signal});
     if(!r.ok)return null;
     const type=(r.headers.get('content-type')||'').toLowerCase();
     if(type&&!/^image\//.test(type)&&!/octet-stream/.test(type))return null;
     const blob=await r.blob();if(!blob.size||blob.size>24*1024*1024)return null;
     return await blobToDataUrl(blob);
   }catch{return null}finally{clearTimeout(timer)}
 }
 function backgroundImage(url){
   return new Promise(res=>{
     try{
       if(!globalThis.chrome?.runtime?.sendMessage)return res(null);
       chrome.runtime.sendMessage({type:'tg-image',url},r=>{
         if(chrome.runtime.lastError||!r?.ok||typeof r.data!=='string')return res(null);
         res(r.data);
       });
     }catch{res(null)}
   });
 }
 function fetchImage(url){
   if(imageByUrl.has(url))return imageByUrl.get(url);
   const job=(async()=>{
     if(/^blob:/i.test(url))return fetchOnce(url,'same-origin');
     let out=await fetchOnce(url,'same-origin');if(!out)out=await fetchOnce(url,'include');
     if(!out&&/^https:/i.test(url)){let same=false;try{same=new URL(url).origin===location.origin}catch{}if(!same)out=await backgroundImage(url);}
     return out;
   })();
   imageByUrl.set(url,job);return job;
 }
 async function prepareImage(n){
   const src=n.getAttribute('src')||'',direct=/^data:image\//i.test(src)?src:null,cands=imgCandidates(n);
   const key=(n.currentSrc||'')+'\n'+src+'\n'+cands.join('\n');
   if(imageKey.get(n)===key)return imageData.get(n);
   let result=null;
   try{for(const u of cands){result=await fetchImage(u);if(result)break}if(!result&&direct&&(!cands.length||direct===n.currentSrc))result=direct;}catch{}
   if(!result)result=raster(n);
   imageKey.set(n,key);imageData.set(n,result);return result;
 }
 async function prepareImages(nodes){
   const set=new Set();for(const n of nodes)for(const img of n.querySelectorAll('img'))set.add(img);
   const list=[...set];let i=0;
   await Promise.all(Array.from({length:Math.min(6,list.length)},async()=>{while(i<list.length)await prepareImage(list[i++])}));
 }
 function visualFallback(out,label){const el=document.createElement('p');el.className='tg-visual';el.textContent='[未能离线捕获：'+label+']';out.append(el);}
 
 function safeUrl(v){if(!v)return null;try{const u=new URL(v,location.href);return ['http:','https:'].includes(u.protocol)?u.href:null}catch{return null}}
 const mathNS='http://www.w3.org/1998/Math/MathML';
 // Preserve authoritative MathML instead of duplicated KaTeX glyphs.
 function copyMath(n){
   if(n.nodeType===3)return document.createTextNode(n.nodeValue);
   if(n.nodeType!==1||n.namespaceURI!==mathNS||!allowed.has(n.localName.toLowerCase()))return null;
   const x=document.createElementNS(mathNS,n.localName);
   for(const attr of ['display','mathvariant','stretchy','fence','separator','accent','accentunder','linethickness','width','height','depth','encoding','displaystyle','scriptlevel','open','close','rowalign','columnalign','rowspacing','columnspacing','rowspan','columnspan','lspace','rspace','minsize','maxsize','largeop','movablelimits','form','notation','voffset','mathsize','align','bevelled','equalrows','equalcolumns','frame','framespacing','rowlines','columnlines'])if(n.hasAttribute(attr))x.setAttribute(attr,n.getAttribute(attr));
   for(const c of n.childNodes){const y=copyMath(c);if(y)x.append(y);}return x;
 }
 function emitMath(n,out,display){const m=copyMath(n);if(!m)return;const block=display||n.getAttribute('display')==='block';if(block){m.setAttribute('display','block');m.setAttribute('displaystyle','true');const wrap=document.createElement('span');wrap.className='tg-math-display';wrap.append(m);out.append(wrap);}else{m.setAttribute('display','inline');out.append(m);}}
 function clean(n,out){
   if(n.nodeType===3){out.append(document.createTextNode(n.nodeValue));return}
   if(n.nodeType!==1)return;
   const tag=n.localName.toLowerCase();
   if(n.matches('.katex-display,.katex,mjx-container,[data-math-display="true"],[data-math-display="block"]')){const m=n.querySelector('math');if(m){emitMath(m,out,!!n.closest('.katex-display,mjx-container[display="true"],[data-math-display="true"],[data-math-display="block"]'));return}}
   if(tag==='math'&&n.namespaceURI===mathNS){emitMath(n,out,!!n.closest('.katex-display,[data-math-display="true"],[data-math-display="block"]'));return;}
   if(n.matches(ui)||n.hidden)return;
   if(tag==='svg'){const src=snapshotSvg(n);if(src){embedVisual(out,src,n.getAttribute('aria-label')||n.querySelector('title')?.textContent||'SVG 图表');}return;}
   if(tag==='canvas'){const rect=n.getBoundingClientRect();if(rect.width>=48&&rect.height>=25){const src=raster(n);if(src){embedVisual(out,src,n.getAttribute('aria-label')||'Canvas 图表');}else{visualFallback(out,'Canvas 图表');}}return;}
   if(tag==='iframe'){const r=n.getBoundingClientRect();if(r.width>=48&&r.height>=25){const doc=interactiveFrame(n);if(doc)embedInteractive(out,doc,n.title||'嵌入式交互组件',r.height);else visualFallback(out,n.title||'嵌入式交互组件');}return;}
   if(n.getAttribute('aria-hidden')==='true')return;
   if(tag==='button'){
     if(n.hasAttribute('data-assistant-sources-payload')){try{const sources=JSON.parse(n.getAttribute('data-assistant-sources-payload'));if(Array.isArray(sources))for(const item of sources){const u=safeUrl(item.url);if(u){const a=document.createElement('a');a.href=u;a.rel='noreferrer';a.textContent='['+(item.title||item.attribution||u)+']';out.append(a)}}}catch{}return}
     if(n.hasAttribute('data-user-message-bubble')||n.querySelector('p,pre,table,math,img,[data-user-message-copy]')){for(const c of n.childNodes)clean(c,out)}return;
   }
   if(ignored.has(tag))return;
   if(tag==='img'){const embedded=imageData.get(n)||'';const alt=n.getAttribute('alt')||n.getAttribute('aria-label')||'图片';if(embedded){const x=document.createElement('img');x.src=embedded;x.alt=alt;out.append(x);}else{const a=document.createElement('a'),u=safeUrl(n.currentSrc||n.getAttribute('src'));if(u){a.href=u;a.rel='noreferrer';a.textContent='[图片链接：'+alt+']';out.append(a)}else out.append(document.createTextNode('[未嵌入图片：'+alt+']'))}return}
   if(!allowed.has(tag)){for(const c of n.childNodes)clean(c,out);return}
   const isMath=n.namespaceURI==='http://www.w3.org/1998/Math/MathML';
   const x=isMath?document.createElementNS(n.namespaceURI,tag):document.createElement(tag);
   if(tag==='a'){const u=safeUrl(n.getAttribute('href'));if(u){x.href=u;x.rel='noreferrer'}}
   for(const attr of ['colspan','rowspan','start','display','mathvariant','stretchy','fence','separator','accent','accentunder','linethickness','width','height','depth','encoding','displaystyle','scriptlevel','open','close'])if(n.hasAttribute(attr))x.setAttribute(attr,n.getAttribute(attr));
   if(tag==='pre'){const c=n.querySelector('code');const lang=((n.className||'')+' '+(c?.className||'')).match(/language-([a-z0-9_+-]+)/i);if(lang)x.className='language-'+lang[1];x.textContent=c?.textContent||n.innerText||n.textContent;out.append(x);return}
   for(const c of n.childNodes)clean(c,x);out.append(x);
 }
 let selected=choose();for(let i=0;!selected&&i<12;i++){await sleep(250);selected=choose()}
 const diagnostic=()=>JSON.stringify({selectors:counts(),markers:Object.fromEntries(['data-turn-key','data-thread-find-target','data-thread-user-message-navigation-content','data-chatgpt-conversation-selection-target','data-chatgpt-search-message-ids','data-app-action-timeline-scroll','data-conversation-transcript','data-user-message-bubble','data-markdown-text-style','data-assistant-markdown'].map(a=>[a,document.querySelectorAll('['+a+']').length])),main:!!document.querySelector('main')});
 if(!selected){const d=diagnostic();prompt('ThoughtGraph v0.3：未识别消息。请复制下方诊断信息（不含对话内容）并反馈。',d);return {ok:false,message:'No supported message elements: '+d}}
 const family=selected.f;
 let first=selected.nodes[0];let sc=first.parentElement;while(sc&&sc!==document.body){const style=getComputedStyle(sc);if(/auto|scroll/.test(style.overflowY)&&sc.scrollHeight>sc.clientHeight+10)break;sc=sc.parentElement}if(!sc||sc===document.body)sc=document.scrollingElement;
 const original=sc.scrollTop, reverse=getComputedStyle(sc).flexDirection==='column-reverse',items=new Map(),edges=new Map();let steps=0,complete=false,oldest=false;
 const max=()=>Math.max(0,sc.scrollHeight-sc.clientHeight),top=()=>reverse?-max():0,bottom=()=>reverse?0:max();
 const startUrl=location.href;const memo=new WeakMap();
 const weight=r=>[r.imgs||0,r.maths||0,r.text.length];
 async function collect(){const nodes=candidates(family).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top);await prepareImages(nodes);const order=[];for(const n of nodes){const role=family.role(n);if(!roleValues.includes(role))continue;
   const signature=n.innerHTML;const cached=memo.get(n);let rec;
   if(cached&&cached.signature===signature&&cached.ready&&!n.querySelector('canvas,iframe')){rec=cached.rec;}else{
   const holder=document.createElement('div');for(const child of n.childNodes)clean(child,holder);
   if(!holder.textContent.trim()&&!holder.querySelector('img,math'))continue;
   const textHolder=holder.cloneNode(true);for(const x of textHolder.querySelectorAll('math annotation'))x.remove();
   // Use the sanitized HTML for raw text; retain block boundaries via a detached rendering container.
   for(const x of textHolder.querySelectorAll('p,div,li,pre,h1,h2,h3,h4,h5,h6,tr,blockquote,br'))x.append(document.createTextNode('\n'));
   const text=textHolder.textContent.trim();rec={role,text,html:holder.innerHTML,imgs:holder.querySelectorAll('img').length,maths:holder.querySelectorAll('math').length};memo.set(n,{signature,rec,ready:!Array.from(n.querySelectorAll('img')).some(i=>!i.complete||!i.naturalWidth)&&!Array.from(n.querySelectorAll('svg')).some(i=>i.getBoundingClientRect().width===0)});}
   const text=rec.text;const turn=n.closest('[data-turn-id],[data-testid^="conversation-turn-"]');
   const id=n.getAttribute('data-message-id')||n.getAttribute('data-content-search-unit-key')||n.getAttribute('data-chatgpt-search-unit-key')||n.getAttribute('data-chatgpt-search-message-ids')||n.id||turn?.getAttribute('data-turn-id')||turn?.getAttribute('data-testid')||role+'|'+text.replace(/\[(?:图片链接|未嵌入图片|未能离线捕获)[^\]]*\]/g,'').trim();
   const prev=items.get(id);const better=!prev||(()=>{const a=weight(rec),b=weight(prev);for(let k=0;k<a.length;k++)if(a[k]!==b[k])return a[k]>b[k];return true})();if(better)items.set(id,rec);order.push(id);
 }
 for(let i=1;i<order.length;i++){if(order[i-1]===order[i])continue;if(!edges.has(order[i-1]))edges.set(order[i-1],new Set());edges.get(order[i-1]).add(order[i])}
 return order;
 }
 function ordered(){const indegree=new Map([...items.keys()].map(k=>[k,0]));for(const [,tos] of edges)for(const t of tos)indegree.set(t,(indegree.get(t)||0)+1);const queue=[...indegree].filter(x=>x[1]===0).map(x=>x[0]);const out=[];for(let i=0;i<queue.length;i++){const k=queue[i];out.push(k);for(const t of edges.get(k)||[]){indegree.set(t,indegree.get(t)-1);if(indegree.get(t)===0)queue.push(t)}}return out.length===items.size?out.map(k=>items.get(k)):[...items.values()]}
 try{
   await collect();
   // Reach the oldest loaded history, including reverse flex scrollers with lazy prepend.
   for(let i=0;i<(reverse?16:5);i++){
     const prevMax=max();sc.scrollTop=top();await sleep(reverse?1700:300);await collect();
     if(location.href!==startUrl)throw new Error('Conversation changed during capture');
     if(Math.abs(max()-prevMax)<3&&Math.abs(sc.scrollTop-top())<4){if(reverse){await sleep(4800);await collect();if(Math.abs(max()-prevMax)>=3)continue}oldest=true;break}
   }
   sc.scrollTop=top();await sleep(180);
   for(;steps<500;steps++){
     if(location.href!==startUrl)throw new Error('Conversation changed during capture');
     await collect();const before=sc.scrollTop;
     if(Math.abs(before-bottom())<4){await sleep(300);await collect();if(Math.abs(sc.scrollTop-bottom())<4){complete=true;break}}
     sc.scrollTop=Math.min(bottom(),before+Math.max(160,sc.clientHeight*.8));await sleep(100);
     if(Math.abs(sc.scrollTop-before)<1&&Math.abs(sc.scrollTop-bottom())>=4)break;
   }
 }finally{sc.scrollTop=original}
 const messages=ordered();if(!messages.length){prompt('ThoughtGraph: 找到消息容器但未提取到内容。请复制诊断信息：',diagnostic());return {ok:false,message:'No captured messages'}}
 const title=document.title.replace(/\s*[-–|]\s*ChatGPT\s*$/i,'').trim()||'ChatGPT conversation';
 const notice='捕获当前网页可见分支。'+(complete&&oldest?'滚动扫描已到达已加载历史两端，但不能独立证明消息完整。':'滚动扫描未确认完成，可能遗漏消息。')+' 识别模式：'+family.name+'；捕获 '+messages.length+' 条消息。'+' 公式尽量保留为 MathML，独立公式居中；图片按可取得的最大原始分辨率内嵌，SVG / Canvas 图表保存为静态快照；受访问限制的图片可能仅保留链接，嵌入式交互组件、附件、隐藏分支和部分引用可能无法完整导出。';
 const data={title,date:new Date().toLocaleString(),url:location.origin+location.pathname,messages,notice};
 return {ok:true,message:'Captured '+messages.length+' messages',data};
})()
