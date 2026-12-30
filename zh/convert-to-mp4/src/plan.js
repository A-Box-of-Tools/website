/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export{describeSound,soundJob}from'./shared/reencode-sound.js?v=e8ea02a814';
export{MAX_BITRATE,outputFrame,pictureBitrate}from'./shared/picture-budget.js?v=e8ea02a814';
export{closeGaps,compositionShift,rescale}from'./shared/copy-tracks.js?v=e8ea02a814';
export function isH264(codec){
return/^avc[13]\./.test(codec??'');
}
export function pictureJob(video){
return isH264(video.codec)?'copy':'encode';
}
export function containerOf(name,matroska){
const ext=(name.match(/\.([a-z0-9]+)$/i)?.[1]??'').toLowerCase();
if(matroska)return ext==='webm'?'webm':'mkv';
if(ext==='mov'||ext==='qt')return'mov';
if(ext==='m4v')return'm4v';
return'mp4';
}
