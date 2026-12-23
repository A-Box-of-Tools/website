/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{markCanvas}from'./shared/example-mark.js?v=45e5b63e5a';
import{canvasFile}from'./shared/example-photo.js?v=45e5b63e5a';
export function makeExample(){
return canvasFile(markCanvas(512),'example-mark.png','image/png');
}
