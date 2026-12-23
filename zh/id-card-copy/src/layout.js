/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export const CARDS={
id1:{width:85.6,height:53.98},
id2:{width:105,height:74},
id3:{width:125,height:88},
};
export const CORNER_RADIUS=3.18;
export const PAPERS={
a4:{width:210,height:297},
letter:{width:215.9,height:279.4},
};
export const GAP=12;
export const MIN_MARGIN=8;
export const TOP_MARGIN=20;
export const CARD_BORDER=4;
export const MM_PER_INCH=25.4;
export function cardSize(card,portrait=false){
const{width,height}=CARDS[card]??CARDS.id1;
return portrait?{width:height,height:width}:{width,height};
}
export function layoutSheet(cards,{paper='a4',arrange='stack',place='middle'}={}){
if(!cards.length)return{width:0,height:0,landscape:false,rects:[]};
const block=arrangeBlock(cards,arrange);
if(paper==='cards'){
return{
width:block.width+CARD_BORDER*2,
height:block.height+CARD_BORDER*2,
landscape:block.width>block.height,
rects:block.rects.map((rect)=>shift(rect,CARD_BORDER,CARD_BORDER)),
};
}
const sheet=PAPERS[paper]??PAPERS.a4;
const fits=(width,height)=>block.width+MIN_MARGIN*2<=width
&&block.height+MIN_MARGIN*2<=height;
const landscape=!fits(sheet.width,sheet.height)&&fits(sheet.height,sheet.width);
const width=landscape?sheet.height:sheet.width;
const height=landscape?sheet.width:sheet.height;
const x=(width-block.width)/2;
const middle=(height-block.height)/2;
const y=place==='top'?Math.min(middle,TOP_MARGIN):middle;
return{width,height,landscape,rects:block.rects.map((rect)=>shift(rect,x,y))};
}
function arrangeBlock(cards,arrange){
if(arrange==='side'){
const height=Math.max(...cards.map((card)=>card.height));
let x=0;
const rects=cards.map((card)=>{
const rect={x,y:(height-card.height)/2,width:card.width,height:card.height};
x+=card.width+GAP;
return rect;
});
return{width:x-GAP,height,rects};
}
const width=Math.max(...cards.map((card)=>card.width));
let y=0;
const rects=cards.map((card)=>{
const rect={x:(width-card.width)/2,y,width:card.width,height:card.height};
y+=card.height+GAP;
return rect;
});
return{width,height:y-GAP,rects};
}
const shift=(rect,x,y)=>({...rect,x:rect.x+x,y:rect.y+y});
export const toPixels=(mm,dpi)=>Math.max(1,Math.round((mm/MM_PER_INCH)*dpi));
export const MAX_CANVAS_PIXELS=16_000_000;
export function sheetDpi(sheet,dpi,ceiling=MAX_CANVAS_PIXELS){
const inches=(sheet.width/MM_PER_INCH)*(sheet.height/MM_PER_INCH);
if(!(inches>0))return dpi;
const most=Math.floor(Math.sqrt(ceiling/inches));
return Math.min(dpi,most);
}
export function captureDpi(quad,size){
const length=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const across=Math.max(length(quad[0],quad[1]),length(quad[3],quad[2]));
const down=Math.max(length(quad[0],quad[3]),length(quad[1],quad[2]));
const dpi=Math.round(Math.min(
across/(size.width/MM_PER_INCH),
down/(size.height/MM_PER_INCH),
));
let key='quality.good';
if(dpi<150)key='quality.low';
else if(dpi<250)key='quality.fair';
return{dpi,key};
}
export function looksUpright(quad){
const length=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const across=length(quad[0],quad[1])+length(quad[3],quad[2]);
const down=length(quad[0],quad[3])+length(quad[1],quad[2]);
return down>across;
}
