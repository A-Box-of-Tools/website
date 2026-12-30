/* Built from https://github.com/A-Box-of-Tools/website by build.py. Verify with: python build.py --check */
export function luhn(digits){
if(digits.length<13||digits.length>19)return false;
let sum=0;
let double=false;
for(let at=digits.length-1;at>=0;at-=1){
let value=digits.charCodeAt(at)-48;
if(value<0||value>9)return false;
if(double){
value*=2;
if(value>9)value-=9;
}
sum+=value;
double=!double;
}
return sum%10===0;
}
export function mod97(account){
if(account.length<15||account.length>34)return false;
if(!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(account))return false;
const moved=account.slice(4)+account.slice(0,4);
let remainder=0;
for(const character of moved){
const value=/\d/.test(character)
?character
:String(character.charCodeAt(0)-55);
for(const digit of value){
remainder=(remainder*10+Number(digit))%97;
}
}
return remainder===1;
}
const CN_WEIGHTS=[7,9,10,5,8,4,2,1,6,3,7,9,10,5,8,4,2];
const CN_CHECKS='10X98765432';
export function chinaId(number){
if(!/^\d{17}[\dXx]$/.test(number))return false;
const month=Number(number.slice(10,12));
const day=Number(number.slice(12,14));
if(month<1||month>12||day<1||day>31)return false;
const sum=CN_WEIGHTS.reduce((total,weight,at)=>total+weight*Number(number[at]),0);
return CN_CHECKS[sum%11]===number[17].toUpperCase();
}
