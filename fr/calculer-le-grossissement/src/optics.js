/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export const ARCMIN_PER_RADIAN=10800/Math.PI;
export const ARCSEC_PER_RADIAN=648000/Math.PI;
export const NEAR_POINT_MM=250;
export const WAVELENGTH_MM=0.00055;
export const BLUR_ARCMIN_AT_1MM=1.22*WAVELENGTH_MM*ARCMIN_PER_RADIAN;
export const RAYLEIGH_ARCSEC_MM=1.22*WAVELENGTH_MM*ARCSEC_PER_RADIAN;
export const RAYLEIGH_UM_NA=0.61*WAVELENGTH_MM*1000;
export const KEEN_EYE_ARCMIN=1;
export const FULL_PUPIL_MM=1;
export const EMPTY_PUPIL_MM=0.5;
export const SEEING_CEILING=300;
export const WIDEST_SHOWN_FIELD=82;
export const TYPICAL_BINOCULAR_FIELD=60;
export const TYPICAL_FIELD_NUMBER_AT_1X=180;
export const WIDEST_TYPICAL_FIELD_NUMBER=20;
export const TYPICAL_LENS_PER_FOCAL=0.85;
export const WIDEST_TYPICAL_LENS=100;
export const WEAKEST_RELAXED_FOCAL=250/1.1;
const SLACK=1e-9;
const rad=degrees=>degrees*Math.PI/180;
const deg=radians=>radians*180/Math.PI;
export const clamp=(value,low=0,high=1)=>Math.min(high,Math.max(low,value));
export function regimeFor(exitPupil,eyePupil=Infinity){
if(exitPupil>eyePupil*(1+SLACK))return'wasted';
if(exitPupil>BLUR_ARCMIN_AT_1MM/KEEN_EYE_ARCMIN*(1+SLACK))return'spare';
if(exitPupil>=FULL_PUPIL_MM*(1-SLACK))return'sharp';
if(exitPupil>=EMPTY_PUPIL_MM*(1-SLACK))return'full';
return'empty';
}
function detailPower(magnification,exitPupil){
return Math.min(magnification,magnification*exitPupil*KEEN_EYE_ARCMIN/BLUR_ARCMIN_AT_1MM);
}
export function telescope({aperture,focal,eyepiece,barlow=1,apparentField=52,eyePupil=7,barrel=27}){
const reach=focal*barlow;
const magnification=reach/eyepiece;
const exitPupil=aperture/magnification;
const wanted=eyepiece*rad(apparentField);
const stop=Math.min(wanted,barrel);
const shownField=Math.min(deg(stop/eyepiece),WIDEST_SHOWN_FIELD);
const limitArcsec=RAYLEIGH_ARCSEC_MM/aperture;
const working=Math.min(aperture,magnification*eyePupil);
const regime=regimeFor(exitPupil,eyePupil);
return{
magnification,
focalRatio:focal/aperture,
exitPupil,
shownField,
trueField:shownField/magnification,
stopped:wanted>barrel*(1+SLACK),
limitArcsec,
blurArcmin:BLUR_ARCMIN_AT_1MM/exitPupil,
detailArcsec:Math.max(limitArcsec,60*KEEN_EYE_ARCMIN/magnification),
detailPower:detailPower(magnification,exitPupil),
lowest:aperture/eyePupil,
sharpFrom:aperture/BLUR_ARCMIN_AT_1MM,
fullFrom:aperture/FULL_PUPIL_MM,
highest:aperture/EMPTY_PUPIL_MM,
lightGrasp:(working/eyePupil)**2,
brightness:Math.min(1,(exitPupil/eyePupil)**2),
regime,
seeing:magnification>SEEING_CEILING*(1+SLACK)&&regime!=='empty'
};
}
export const eyepieceFor=(magnification,focal,barlow=1)=>focal*barlow/magnification;
export const fieldFromMetres=metres=>deg(2*Math.atan(metres/2000));
export const fieldFromFeet=feet=>deg(2*Math.atan(feet/6000));
export const metresAt1000=field=>2000*Math.tan(rad(field/2));
export const feetAt1000Yards=field=>6000*Math.tan(rad(field/2));
export function binoculars({magnification,objective,field=null,eyePupil=5}){
const exitPupil=objective/magnification;
const trueField=field??TYPICAL_BINOCULAR_FIELD/magnification;
const brightness=Math.min(1,(exitPupil/eyePupil)**2);
const limitArcsec=RAYLEIGH_ARCSEC_MM/objective;
const working=Math.min(objective,magnification*eyePupil);
return{
magnification,
exitPupil,
trueField,
shownField:Math.min(trueField*magnification,WIDEST_SHOWN_FIELD),
metres:metresAt1000(trueField),
feet:feetAt1000Yards(trueField),
twilight:Math.sqrt(magnification*objective),
limitArcsec,
blurArcmin:BLUR_ARCMIN_AT_1MM/exitPupil,
detailArcsec:Math.max(limitArcsec,60*KEEN_EYE_ARCMIN/magnification),
detailPower:detailPower(magnification,exitPupil),
lightGrasp:(working/eyePupil)**2,
brightness,
regime:regimeFor(exitPupil),
light:brightness>=1-SLACK?'full':brightness>=0.5?'less':'dim',
hand:magnification<=8?'steady':magnification<=12?'care':'tripod'
};
}
export function microscope({objective,na,eyepiece,fieldNumber=null}){
const magnification=objective*eyepiece;
const number=fieldNumber??Math.min(TYPICAL_FIELD_NUMBER_AT_1X/eyepiece,WIDEST_TYPICAL_FIELD_NUMBER);
const exitPupil=2*NEAR_POINT_MM*na/magnification;
const limitUm=RAYLEIGH_UM_NA/na;
return{
magnification,
fieldNumber:number,
fieldMm:number/objective,
shownField:Math.min(deg(number*eyepiece/NEAR_POINT_MM),WIDEST_SHOWN_FIELD),
exitPupil,
limitUm,
blurArcmin:BLUR_ARCMIN_AT_1MM/exitPupil,
detailUm:Math.max(limitUm,1000*NEAR_POINT_MM*KEEN_EYE_ARCMIN/ARCMIN_PER_RADIAN/magnification),
detailPower:detailPower(magnification,exitPupil),
sharpFrom:2*NEAR_POINT_MM*na/BLUR_ARCMIN_AT_1MM,
fullFrom:2*NEAR_POINT_MM*na/FULL_PUPIL_MM,
highest:2*NEAR_POINT_MM*na/EMPTY_PUPIL_MM,
brightness:1,
regime:regimeFor(exitPupil)
};
}
export function magnifierFocal(value,unit,close=false){
if(unit==='focal')return value;
if(unit==='dioptre')return 1000/value;
return NEAR_POINT_MM/(close?value-1:value);
}
export function magnifier({value,unit='power',close=false,lens=null,eyePupil=3}){
const focal=magnifierFocal(value,unit,close);
const magnification=NEAR_POINT_MM/focal+(close?1:0);
const width=lens??Math.min(focal*TYPICAL_LENS_PER_FOCAL,WIDEST_TYPICAL_LENS);
const detailUm=1000*NEAR_POINT_MM*KEEN_EYE_ARCMIN/ARCMIN_PER_RADIAN/magnification;
return{
magnification,
focal,
dioptres:1000/focal,
lens:width,
fieldMm:width*NEAR_POINT_MM/focal/magnification,
shownField:Math.min(deg(width/focal),WIDEST_SHOWN_FIELD),
exitPupil:eyePupil,
blurArcmin:BLUR_ARCMIN_AT_1MM/eyePupil,
detailUm,
detailPower:magnification,
brightness:1,
regime:'spare',
band:magnification<3?'reading':magnification<8?'inspect':magnification<=20?'loupe':'beyond'
};
}
export function magnifierValue(magnification,unit,close=false){
const focal=NEAR_POINT_MM/(close?magnification-1:magnification);
if(unit==='focal')return focal;
if(unit==='dioptre')return 1000/focal;
return magnification;
}
export function dialSpan(world,{aperture=70,objective=10}={}){
if(world==='telescope')return[aperture/8,aperture*12];
if(world==='binoculars')return[4,40];
if(world==='microscope')return[objective*5,objective*30];
return[1.5,40];
}
export const dialPosition=(magnification,[low,high])=>clamp(Math.log(magnification/low)/Math.log(high/low));
export const dialPower=(position,[low,high])=>low*(high/low)**clamp(position);
export function zoneEdges(world,numbers){
if(world==='telescope')return[numbers.lowest,numbers.sharpFrom,numbers.fullFrom,numbers.highest];
if(world==='microscope')return[numbers.sharpFrom,numbers.fullFrom,numbers.highest];
if(world==='binoculars')return[8,12];
return[3,8,20];
}
export function tidy(value,digits=3){
return Number(value.toPrecision(digits));
}
export const LIMITS={
telescope:{aperture:[20,2000],focal:[100,30000],eyepiece:[2,60]},
binoculars:{magnification:[2,100],objective:[10,250],field:[0.3,30]},
microscope:{objective:[1,250],na:[0.02,1.6],eyepiece:[2,40],fieldNumber:[4,30]},
magnifier:{power:[1.1,60],dioptre:[2,240],focal:[4,500],lens:[4,250]}
};
export const OPTIONAL={field:true,fieldNumber:true,lens:true};
export function limitsFor(world,values){
const limits={...LIMITS[world]};
const widest=rad(WIDEST_SHOWN_FIELD);
const capped=(name,ceiling)=>{limits[name]=[limits[name][0],Math.max(limits[name][0],Math.min(limits[name][1],ceiling))];};
if(world==='binoculars'&&values.magnification>0)capped('field',WIDEST_SHOWN_FIELD/values.magnification);
if(world==='microscope'&&values.eyepiece>0)capped('fieldNumber',widest*NEAR_POINT_MM/values.eyepiece);
if(world==='magnifier'&&values.focalLength>0)capped('lens',widest*values.focalLength);
if(world==='magnifier'&&!values.close){
limits.dioptre=[1000/WEAKEST_RELAXED_FOCAL,limits.dioptre[1]];
limits.focal=[limits.focal[0],WEAKEST_RELAXED_FOCAL];
}
return limits;
}
export function firstFault(world,values){
for(const[name,[low,high]]of Object.entries(limitsFor(world,values))){
if(!(name in values))continue;
const value=values[name];
if(value===null||value===undefined||value===''){
if(OPTIONAL[name])continue;
return{name,low,high,missing:true};
}
if(!Number.isFinite(value)||value<low||value>high)return{name,low,high,missing:false};
}
return null;
}
