/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export function wireMuteButton({button,video}){
const label=()=>{
button.textContent=video.muted?button.dataset.unmute:button.dataset.mute;
};
const toggle=()=>{
if(button.disabled)return;
video.muted=!video.muted;
label();
};
button.addEventListener('click',toggle);
video.addEventListener('volumechange',label);
label();
return{toggle};
}
