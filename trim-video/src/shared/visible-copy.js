/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{demux}from'./mp4-reader.js?v=ade4a2ec0d';
import{Mp4Writer}from'./mp4-writer.js?v=ade4a2ec0d';
import{audioDecoderConfig}from'./aac.js?v=ade4a2ec0d';
import{reencodeVideo,VIDEO_TIMESCALE}from'./reencode-video.js?v=ade4a2ec0d';
import{outputFrame,pictureBitrate}from'./picture-budget.js?v=ade4a2ec0d';
import{averageFps,decoderConfig,micros}from'./webcodecs.js?v=ade4a2ec0d';
import{canDecode,hasEncoder,hasWebCodecs,pickH264Codec}from'./video-support.js?v=ade4a2ec0d';
const SECOND_GENERATION=1.5;
const CLOSABLE=0.025;
const SILENCE={
1:new Uint8Array([0x00,0xc8,0x00,0x80,0x23,0x80]),
2:new Uint8Array([0x21,0x00,0x49,0x90,0x02,0x19,0x00,0x23,0x80]),
};
export function shownPictures(video){
const{samples,shown,timescale}=video;
const order=samples.map((sample,index)=>({index,pts:sample.pts}))
.sort((a,b)=>a.pts-b.pts);
const last=samples[samples.length-1];
const tail=Math.max(1,video.duration-last.dts);
const seen=new Set();
const frames=[];
let end=0;
for(const{from,to,at,tick}of shown){
order.forEach(({index,pts},i)=>{
const until=Math.min(to,order[i+1]?.pts??pts+tail);
const start=Math.max(from,pts);
if(until<=start||(Number.isFinite(to)&&to-start<tick))return;
end=at+(until-from)/timescale;
if(seen.has(index))return;
seen.add(index);
frames.push({index,time:at+(start-from)/timescale});
});
}
if(frames.length)frames[0].time=0;
return{frames,end};
}
export function copyableRun(video,frames){
if(!frames.length)return null;
let first=Infinity;
let last=-Infinity;
for(const{index}of frames){
first=Math.min(first,index);
last=Math.max(last,index);
}
const{samples,timescale}=video;
if(last-first+1!==frames.length||!samples[first].isKey)return null;
const zero=samples[frames[0].index].pts;
const kept=frames.every(({index,time})=>(
Math.abs((samples[index].pts-zero)/timescale-time)*timescale<0.5));
return kept?{first,last}:null;
}
function copiedPicture(file,video,{first,last},{frames,end}){
const zero=video.samples[frames[0].index].pts;
const start=video.samples[first].dts;
const run=video.samples.slice(first,last+1);
const samples=run.map((sample,i)=>({
data:{file,offset:sample.offset,size:sample.size},
isKey:sample.isKey,
dts:sample.dts-start,
pts:sample.pts-zero,
duration:i+1<run.length?run[i+1].dts-sample.dts:0,
}));
const tail=samples[samples.length-1];
tail.duration=Math.max(1,Math.round(end*video.timescale)-tail.dts);
return{
timescale:video.timescale,
sampleEntry:video.sampleEntry,
matrix:video.matrix,
width:video.trackWidth,
height:video.trackHeight,
samples,
};
}
function decodeRun(video,frames){
const{samples}=video;
const earliest=samples[frames[0].index].pts;
let lowest=Infinity;
let last=0;
for(const{index}of frames){
lowest=Math.min(lowest,index);
last=Math.max(last,index);
}
let first=0;
for(let i=lowest;i>0;i-=1){
if(samples[i].isKey&&samples[i].pts<=earliest){first=i;break;}
}
return samples.slice(first,last+1);
}
function encodeSettings(video,{frames,end}){
const frame=outputFrame(video);
const bytes=frames.reduce((sum,{index})=>sum+video.samples[index].size,0);
const fps=averageFps(video);
return{
frame,
fps,
bitrate:pictureBitrate({
...frame,fps,codec:video.codec,
sourceBitrate:bytes*8/Math.max(0.1,end)*SECOND_GENERATION,
}),
};
}
export function shownPackets(audio,silence){
const{samples,shown,timescale}=audio;
const lengths=samples.map((sample,i)=>(samples[i+1]?.dts??audio.duration)-sample.dts);
if(lengths.length>1&&!(lengths[lengths.length-1]>0)){
lengths[lengths.length-1]=lengths[lengths.length-2];
}
const typical=lengths[0];
if(!(typical>0))return null;
const out=[];
let clock=0;
for(const{from,to,at,tick}of shown){
let i=samples.findIndex((sample)=>sample.dts>=from);
if(i<0)continue;
const wanted=at*timescale+samples[i].dts-from;
const missing=Math.round((wanted-clock)/typical);
if(missing>0&&silence){
for(let n=0;n<missing;n+=1){
out.push({sample:null,dts:clock,duration:typical});
clock+=typical;
}
}else if(missing>0&&wanted-clock>Math.max(typical,CLOSABLE*timescale)){
return null;
}else if(missing<0){
i-=missing;
}
for(;i<samples.length&&samples[i].dts+lengths[i]<to+tick;i+=1){
if(!(lengths[i]>0))return null;
out.push({sample:samples[i],dts:clock,duration:lengths[i]});
clock+=lengths[i];
}
}
return out;
}
function silenceFor(audio){
const config=audioDecoderConfig(audio);
return config?.codec==='mp4a.40.2'?SILENCE[config.numberOfChannels]??null:null;
}
export async function planVisibleCopy(file,{audio:wantAudio=true}={}){
const{video,audio}=await demux(file,{timeline:'edited',audio:wantAudio});
const pictures=shownPictures(video);
if(!pictures.frames.length)return null;
let packets=[];
if(audio){
packets=shownPackets(audio,silenceFor(audio));
if(!packets)return null;
}
const plan={video,audio,pictures,packets,run:copyableRun(video,pictures.frames)};
if(plan.run)return plan;
if(!hasWebCodecs()||!hasEncoder()||!await canDecode(decoderConfig(video)))return null;
plan.settings=encodeSettings(video,pictures);
const{frame,fps,bitrate}=plan.settings;
const codec=await pickH264Codec({
...frame,bitrate,framerate:Math.max(1,Math.round(fps)),
});
return codec?plan:null;
}
export async function makeVisibleCopy(file,plan,{onProgress,signal}={}){
const{video,audio,pictures,packets,run}=plan;
let picture;
if(run){
picture=copiedPicture(file,video,run,pictures);
}else{
const times=new Map(pictures.frames.map(({index,time})=>(
[micros(video.samples[index].pts,video.timescale),Math.round(time*1_000_000)])));
const{frame,bitrate,fps}=plan.settings;
const encoded=await reencodeVideo({
file,
video:{...video,samples:decodeRun(video,pictures.frames)},
frame,
bitrate,
fps,
placeAt:(timestamp)=>times.get(timestamp)??null,
onProgress:({done,total})=>onProgress?.(total?Math.min(1,done/total):0),
signal,
});
const tail=encoded.samples[encoded.samples.length-1];
tail.duration=Math.max(1,Math.round(pictures.end*VIDEO_TIMESCALE)-tail.dts);
picture={
timescale:VIDEO_TIMESCALE,
sampleEntry:encoded.sampleEntry,
matrix:null,
width:frame.width<<16,
height:frame.height<<16,
samples:encoded.samples,
};
}
const writer=new Mp4Writer();
const{samples,...spec}=picture;
const videoTrack=writer.addTrack({kind:'vide',...spec});
for(const sample of samples)videoTrack.addSample(sample);
if(packets.length){
const silence=silenceFor(audio);
const audioTrack=writer.addTrack({
kind:'soun',timescale:audio.timescale,sampleEntry:audio.sampleEntry,
});
for(const{sample,dts,duration}of packets){
audioTrack.addSample({
data:sample?{file,offset:sample.offset,size:sample.size}:silence,
isKey:true,
dts,
pts:dts,
duration,
});
}
}
const copy=new File([writer.finalize()],`${file.name.replace(/\.[^.]*$/, '')}.mp4`,
{type:'video/mp4'});
await demux(copy,{audio:Boolean(audio)});
return copy;
}
