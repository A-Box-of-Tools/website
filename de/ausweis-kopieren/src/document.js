/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{PdfWriter,PT_PER_MM,num,textString}from'./shared/pdf-page-writer.js?v=4d4b218ccc';
const PRODUCER='abox.tools ID card copy';
export function buildPdf(plan,images){
if(!images.length||images.length!==plan.rects.length)throw new Error('build.nocards');
const pdf=new PdfWriter();
const catalog=pdf.reserve();
const tree=pdf.reserve();
const imageIds=images.map(()=>pdf.reserve());
const contents=pdf.reserve();
const page=pdf.reserve();
images.forEach((image,index)=>{
pdf.stream(imageIds[index],' /Type /XObject /Subtype /Image'
+` /Width ${image.width} /Height ${image.height}`
+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',image.data);
});
const width=plan.width*PT_PER_MM;
const height=plan.height*PT_PER_MM;
pdf.stream(contents,'',contentStream(plan,width,height));
const names=imageIds.map((id,index)=>`/Im${index} ${id} 0 R`).join(' ');
pdf.object(page,`<< /Type /Page /Parent ${tree} 0 R`
+` /MediaBox [0 0 ${num(width)} ${num(height)}]`
+` /Resources << /XObject << ${names} >> >>`
+` /Contents ${contents} 0 R >>`);
pdf.object(catalog,`<< /Type /Catalog /Pages ${tree} 0 R >>`);
pdf.object(tree,`<< /Type /Pages /Count 1 /Kids [${page} 0 R] >>`);
const info=pdf.reserve();
pdf.object(info,`<< /Producer ${textString(PRODUCER)} >>`);
return pdf.finish({root:catalog,info});
}
export function contentStream(plan,width,height){
const lines=['q','1 1 1 rg',`0 0 ${num(width)} ${num(height)} re f`,'Q'];
plan.rects.forEach((rect,index)=>{
const w=rect.width*PT_PER_MM;
const h=rect.height*PT_PER_MM;
const x=rect.x*PT_PER_MM;
const y=height-(rect.y+rect.height)*PT_PER_MM;
lines.push('q',`${num(w)} 0 0 ${num(h)} ${num(x)} ${num(y)} cm`,`/Im${index} Do`,'Q');
});
lines.push('');
return new TextEncoder().encode(lines.join('\n'));
}
