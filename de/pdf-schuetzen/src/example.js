/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
import{examplePdfFile}from'./shared/example-pdf.js?v=017b35f14b';
export function makeExample(name='statement.pdf'){
return examplePdfFile(name,{pages:2});
}
