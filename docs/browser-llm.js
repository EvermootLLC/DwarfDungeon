"use strict";
// Loaded only by the hosted edition. Game prompts stay inside this browser.
const webQwen=(()=>{
 const modelURL='https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf';
 const digest='74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db';
 const bytes=491400032,cacheName='dwarf-qwen-v1',setting='dd.qwen-web',asset='/llm/'+digest;
 let engine=null,load=null,pending=Promise.resolve(),cached=false,message='AMP active · Qwen optional',progress=0;
 function preference(value){try{if(value)localStorage.setItem(setting,value);return localStorage.getItem(setting)}catch{return 'off'}}
 function show(text,percent=0){
  message=text;progress=percent;
  for(const el of document.querySelectorAll('[data-qwen-state]'))el.textContent=message;
  const dialog=document.getElementById('qwenSetup');if(!dialog)return;
  dialog.querySelector('progress').hidden=!load;
  dialog.querySelector('progress').value=progress;
  const start=dialog.querySelector('#qwenStart');
  start.textContent=load?'Cancel':engine?'Turn off':cached?'Start Qwen':'Download & enable';
  dialog.querySelector('#qwenRemove').hidden=!cached||!!load||!!engine;
  dialog.querySelector('#qwenFile').disabled=!!load||!!engine
 }
 function control(){
  return '<div style="margin-top:16px;padding:12px 0;border-top:1px solid #685036;display:flex;align-items:center;gap:12px;flex-wrap:wrap"><button onclick="webQwen.open()" type="button">Local AI</button><span style="font-size:14px" data-qwen-state>'+message+'</span></div>'
 }
 function open(){
  let d=document.getElementById('qwenSetup');
  if(!d){
   d=document.createElement('dialog');d.id='qwenSetup';
   d.style.cssText='width:min(470px,92vw);height:auto;max-height:90vh;padding:24px;background:#152229;color:#f8efd6;border:1px solid #987443;border-radius:12px;line-height:1.5';
   d.innerHTML='<small>DWARF DUNGEON &nbsp; ◆ &nbsp; LOCAL AI</small><h2>Qwen on this device</h2><p>Give your residents locally generated dialogue, thoughts and civic decisions. The game stays playable with AMP alone.</p><p><b>491 MB download</b> from Hugging Face. Generation uses this device’s processor and memory. Game prompts stay in this browser. If storage permits, the model is saved here and starts automatically on your next visit.</p><p data-qwen-state role="status"></p><progress style="width:100%" max="100"></progress><div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0"><button id="qwenStart"></button><button id="qwenRemove">Delete cached model</button><button id="qwenClose">Close</button></div><details><summary>Model file and credits</summary><p>Qwen2.5 0.5B Instruct · Q4_K_M. If the download fails, save the <a style="color:#edc579" href="'+modelURL+'" target="_blank" rel="noopener noreferrer">exact GGUF file</a> and select it here.</p><input type="file" id="qwenFile" accept=".gguf" style="max-width:100%"><p><a style="color:#edc579" href="https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF" target="_blank" rel="noopener">Model card</a> · <a style="color:#edc579" href="/llm/wllama-license.txt" target="_blank">wllama</a> · <a style="color:#edc579" href="/llm/hashes-license.txt" target="_blank">noble-hashes</a></p></details>';
   document.body.append(d);
   d.querySelector('#qwenClose').onclick=()=>d.close();
   d.querySelector('#qwenStart').onclick=()=>load||engine?off():start();
   d.querySelector('#qwenFile').onchange=e=>{const file=e.target.files[0];e.target.value='';if(file)start(file)};
   d.querySelector('#qwenRemove').onclick=async()=>{
    try{await caches.delete(cacheName);cached=false;show('Model removed · AMP active')}catch{show('Unable to clear storage. Check site settings.')}
   }
  }
  show(message,progress);d.showModal()
 }
 async function verified(response,signal,local){
  const {sha256}=await import('./llm/sha.js');
  const hash=sha256.create();let total=0,last=-1;
  const stream=response.body.pipeThrough(new TransformStream({transform(chunk,ctl){
   signal.throwIfAborted();total+=chunk.length;
   if(total>bytes)throw Error('size');
   hash.update(chunk);ctl.enqueue(chunk);
   const pc=Math.floor(100*total/bytes);
   if(pc!==last){last=pc;show((local?'Checking model':'Downloading model')+' · '+pc+'%',pc*.9)}
  }}),{signal});
  const blob=await new Response(stream).blob();
  if(total!==bytes||Array.from(hash.digest(),b=>b.toString(16).padStart(2,'0')).join('')!==digest)throw Error('invalid');
  return blob
 }
 async function off(){
  preference('off');load?.abort();councilAI.key=null;councilAI.busy?.abort();councilAI.retry=0;councilAI.error='';
  const previous=engine;engine=null;
  show(load?'Stopping…':'AMP active · Qwen off');
  if(previous){await pending;await previous.exit().catch(()=>{})}
 }
 async function start(file=null,automatic=false){
  if(engine||load)return;
  const ctl=load=new AbortController(),signal=ctl.signal;
  let instance,stage='storage',fromCache=false;
  try{
   show('Checking browser storage…');
   let cache;try{cache=await caches.open(cacheName)}catch{}
   let response=file?new Response(file):await cache?.match(asset);
   fromCache=!!response&&!file;
   if(!response){
    cached=false;
    if(automatic){preference('off');show('Model no longer cached · AMP active');return}
    stage='download';show('Connecting to Hugging Face…');
    response=await fetch(modelURL,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    if(!response.ok)throw Error('download')
   }
   stage='verify';
   const blob=await verified(response,signal,!!file||fromCache);
   signal.throwIfAborted();
   if(fromCache)cached=true;
   if(!fromCache&&cache){
    show('Saving verified model…',92);
    try{await cache.put(asset,new Response(blob));cached=true}catch{cached=false}
   }
   stage='startup';signal.throwIfAborted();show('Starting local inference…',96);
   const {Wllama}=await import('./llm/wllama.js');
   instance=new Wllama({default:new URL('./llm/wllama.wasm',location.href).href},{suppressNativeLog:true});
   await instance.loadModel([blob],{n_threads:1,n_ctx:4096,n_batch:256});
   signal.throwIfAborted();
   engine=instance;councilAI.key='browser';councilAI.retry=0;councilAI.error='';
   preference(cached?'on':'off');
   show(cached?'Qwen ready · cached on this device':'Qwen ready · this session only')
  }catch(err){
   if(instance)await instance.exit().catch(()=>{});
   preference('off');
   if(signal.aborted)show('AMP active · Qwen off');
   else{
    if(stage==='verify'&&fromCache){await caches.delete(cacheName).catch(()=>{});cached=false}
    show(stage==='startup'?'Qwen could not start. Free memory or try another browser. AMP is active.':stage==='verify'?'The file was incomplete or did not match. Try again.':'Download unavailable. Retry or select the GGUF file below.');
    console.warn('Local Qwen',stage,err.message)
   }
  }finally{load=null;show(message)}
 }
 function complete(body,signal){
  const model=engine;
  const run=async()=>{
   signal?.throwIfAborted();
   if(!engine||engine!==model)throw Error('Qwen is off');
   const response=await model.createCompletion({prompt:body.prompt,max_tokens:body.n_predict,
    grammar:body.grammar,stop:body.stop,temperature:body.temperature,seed:body.seed??42,
    abortSignal:signal,cache_prompt:true,stream:false});
   signal?.throwIfAborted();
   if(engine!==model)throw Error('Qwen is off');
   const choice=response.choices[0];
   return {content:choice.text,stop_type:choice.finish_reason==='length'?'limit':'stop'}
  };
  const task=pending.then(run);pending=task.catch(()=>{});return task
 }
 window.addEventListener('load',async()=>{
  try{cached=!!(await (await caches.open(cacheName)).match(asset))}catch{}
  if(preference()==='on')start(null,true);
  else if(cached)show('Qwen cached · currently off')
 });
 return {control,open,complete,get active(){return !!engine}}
})();
