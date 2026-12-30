/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
const CACHE_PREFIX='abox:/fr/couper-une-video/:';
const CACHE_VERSION='8360ee1779';
const CACHE_NAME=CACHE_PREFIX+CACHE_VERSION;
const ASSETS=[
'./',
'index.html',
'index.md',
'styles.css?v=6f37bbc6d6',
'manifest.json',
'src/shared/phrases.js?v=ade4a2ec0d',
'src/shared/trust.js?v=ade4a2ec0d',
'src/shared/file-picker.js?v=ade4a2ec0d',
'src/shared/text-import.js?v=ade4a2ec0d',
'src/shared/codec-support.js?v=ade4a2ec0d',
'src/shared/codec-support-worker.js?v=ade4a2ec0d',
'src/shared/mp4-reader.js?v=ade4a2ec0d',
'src/shared/mp4-writer.js?v=ade4a2ec0d',
'src/shared/video-support.js?v=ade4a2ec0d',
'src/shared/message-box.js?v=ade4a2ec0d',
'src/shared/media.js?v=ade4a2ec0d',
'src/shared/mute-button.js?v=ade4a2ec0d',
'src/shared/format.js?v=ade4a2ec0d',
'src/shared/errors.js?v=ade4a2ec0d',
'src/shared/webcodecs.js?v=ade4a2ec0d',
'src/shared/mp4-boxes.js?v=ade4a2ec0d',
'src/shared/segments.js?v=ade4a2ec0d',
'src/shared/timeline.js?v=ade4a2ec0d',
'src/shared/aac.js?v=ade4a2ec0d',
'src/shared/example-photo.js?v=ade4a2ec0d',
'src/shared/example-audio.js?v=ade4a2ec0d',
'src/shared/example-video.js?v=ade4a2ec0d',
'src/shared/example-video-sound.js?v=ade4a2ec0d',
'src/shared/mp4-muxer.js?v=ade4a2ec0d',
'src/shared/wav.js?v=ade4a2ec0d',
'src/shared/visible-copy.js?v=ade4a2ec0d',
'src/shared/visible-copy-ui.js?v=ade4a2ec0d',
'src/shared/picture-budget.js?v=ade4a2ec0d',
'src/shared/reencode-video.js?v=ade4a2ec0d',
'src/shared/frame-canvas.js?v=ade4a2ec0d',
'src/audio.js?v=ade4a2ec0d',
'src/clips.js?v=ade4a2ec0d',
'src/copy.js?v=ade4a2ec0d',
'src/draw.js?v=ade4a2ec0d',
'src/example.js?v=ade4a2ec0d',
'src/main.js?v=ade4a2ec0d',
'src/ranges.js?v=ade4a2ec0d',
'src/record.js?v=ade4a2ec0d',
'src/segments.js?v=ade4a2ec0d',
'src/timeline.js?v=ade4a2ec0d',
'src/transcode.js?v=ade4a2ec0d',
'/favorites.js?v=9daac70331',
'analytics.js',
];
function pageVersion(text){
return/\bdata-offline-version=["']([0-9a-f]{10})["']/.exec(text)?.[1];
}
async function completeCache(cache){
const saved=await Promise.all(ASSETS.map((asset)=>cache.match(asset)));
if(saved.some((response)=>!response?.ok))return false;
const pages=await Promise.all([saved[0].clone().text(),saved[1].clone().text()]);
return pages.every((text)=>pageVersion(text)===CACHE_VERSION);
}
self.addEventListener('install',(event)=>{
event.waitUntil((async()=>{
const cache=await caches.open(CACHE_NAME);
await cache.addAll(ASSETS.map((asset)=>(
new Request(new URL(asset,self.location.href),{cache:'reload'})
)));
if(!await completeCache(cache)){
throw new Error('The offline page and worker belong to different builds.');
}
await self.skipWaiting();
})());
});
self.addEventListener('message',(event)=>{
if(event.data?.type!=='abox-offline-ready'||!event.ports?.[0])return;
event.waitUntil((async()=>{
let ready=false;
try{
ready=event.data.version===CACHE_VERSION
&&await completeCache(await caches.open(CACHE_NAME));
}catch{}
event.ports[0].postMessage({version:CACHE_VERSION,ready});
})());
});
self.addEventListener('activate',(event)=>{
const ours=(name)=>name.startsWith(CACHE_PREFIX);
const orphaned=(name)=>!name.startsWith('abox:');
event.waitUntil(
caches.keys()
.then((names)=>Promise.all(
names.filter((name)=>name!==CACHE_NAME&&(ours(name)||orphaned(name)))
.map((name)=>caches.delete(name)),
))
.then(()=>self.clients.claim()),
);
});
self.addEventListener('fetch',(event)=>{
const{request}=event;
if(request.method!=='GET')return;
const url=new URL(request.url);
if(url.origin!==self.location.origin)return;
const immutable=request.mode!=='navigate'
&&/^[0-9a-f]{10}$/.test(url.searchParams.get('v')||'');
const cached=(key)=>caches.match(key,{cacheName:CACHE_NAME})
.catch(()=>undefined);
event.respondWith((async()=>{
if(immutable){
const hit=await cached(request);
if(hit)return hit;
}
try{
const response=await fetch(request,{
cache:immutable?'default':'no-cache',
});
if(response.ok&&response.type==='basic'){
const copy=response.clone();
event.waitUntil((async()=>{
if(request.mode==='navigate'){
const version=pageVersion(await copy.clone().text());
const shell=url.pathname===new URL('./',self.location.href).pathname
||url.pathname===new URL('index.html',self.location.href).pathname;
if((shell||version)&&version!==CACHE_VERSION)return;
}
await(await caches.open(CACHE_NAME)).put(request,copy);
})().catch(()=>{}));
}
return response;
}catch(error){
const hit=await cached(request);
if(hit)return hit;
if(request.mode==='navigate'){
const shell=await cached('index.html');
if(shell)return shell;
}
throw error;
}
})());
});
