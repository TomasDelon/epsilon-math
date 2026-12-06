// Small offline drawing contract. Coordinates are normalized to the authored
// plotting window; a valid drawing is never a claim of mathematical correctness.
export const SKETCH_LIMITS=Object.freeze({version:1,characters:12000,strokes:32,points:500});
const EMPTY='{"version":1,"strokes":[]}';
function dataObject(value,keys){
 if(!value||typeof value!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(value)))return false;
 const own=Reflect.ownKeys(value);
 return own.length===keys.length&&own.every(key=>typeof key==='string'&&keys.includes(key))&&keys.every(key=>{const d=Object.getOwnPropertyDescriptor(value,key);return d&&d.enumerable&&Object.hasOwn(d,'value');});
}
function denseArray(value,max){
 if(!Array.isArray(value)||Object.getPrototypeOf(value)!==Array.prototype)return false;
 const length=Object.getOwnPropertyDescriptor(value,'length')?.value;
 if(!Number.isInteger(length)||length>max||Reflect.ownKeys(value).length!==length+1)return false;
 for(let i=0;i<length;i++){const d=Object.getOwnPropertyDescriptor(value,String(i));if(!d||!d.enumerable||!Object.hasOwn(d,'value'))return false;}
 return true;
}
export function validSketchData(value){
 try{
  if(!dataObject(value,['version','strokes'])||value.version!==SKETCH_LIMITS.version||!denseArray(value.strokes,SKETCH_LIMITS.strokes))return false;
  let count=0;
  for(const stroke of value.strokes){
   if(!denseArray(stroke,SKETCH_LIMITS.points)||stroke.length===0||(count+=stroke.length)>SKETCH_LIMITS.points)return false;
   for(const point of stroke){
    if(!denseArray(point,2)||point.length!==2||point.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>1))return false;
   }
  }
  return true;
 }catch{return false;}
}
export const emptySketch=()=>EMPTY;
export function decodeSketch(raw){
 if(typeof raw!=='string'||raw.length>SKETCH_LIMITS.characters)return null;
 if(!raw.trim())return {version:SKETCH_LIMITS.version,strokes:[]};
 try{const parsed=JSON.parse(raw);return validSketchData(parsed)?parsed:null;}catch{return null;}
}
export const validSketch=raw=>decodeSketch(raw)!==null;
export const hasSketchContent=raw=>Boolean(decodeSketch(raw)?.strokes.length);
export function encodeSketch(value){
 if(!validSketchData(value))throw Error('The sketch has an unsupported format or exceeds its drawing limit.');
 const encoded=JSON.stringify(value);
 if(encoded.length>SKETCH_LIMITS.characters)throw Error('The sketch exceeds its saved-size limit.');
 return encoded;
}
