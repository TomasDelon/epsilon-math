// Saved inside the existing bounded text-answer slot. Unknown versions stay text.
export const WRITTEN_ANSWER_PREFIX='epsilon-math-written:';
export const WRITTEN_ANSWER_LIMITS=Object.freeze({length:4000,rows:24,line:1000});
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const keys=(value,expected)=>plain(value)&&Object.keys(value).length===expected.length&&expected.every(key=>Object.hasOwn(value,key));
const validRows=rows=>Array.isArray(rows)&&rows.length<=WRITTEN_ANSWER_LIMITS.rows&&Array.from(rows).every(row=>
  keys(row,['kind','value'])&&['text','math'].includes(row.kind)&&typeof row.value==='string'&&row.value.length<=WRITTEN_ANSWER_LIMITS.line);
export const hasWrittenRows=rows=>rows.some(row=>row.value.replace(/\\text\{\s*\}/g,'').trim());
const limitError=()=>new RangeError('This answer is too long to save. Shorten the explanation or a calculation line. Your writing has been kept here.');

export function decodeWrittenAnswer(raw){
  if(typeof raw!=='string')throw new TypeError('A written answer must be a string.');
  const text={format:'text',text:raw};
  if(!raw.startsWith(WRITTEN_ANSWER_PREFIX)||raw.length>WRITTEN_ANSWER_LIMITS.length)return text;
  try{
    const value=JSON.parse(raw.slice(WRITTEN_ANSWER_PREFIX.length));
    if(!keys(value,['version','prose','rows'])||value.version!==1||typeof value.prose!=='string'||!validRows(value.rows))return text;
    return {format:'document',prose:value.prose,rows:value.rows.map(row=>({kind:row.kind,value:row.value}))};
  }catch{return text;}
}

/** @param {{prose?:string,rows?:Array<{kind:string,value:string}>}} [answer] */
export function encodeWrittenAnswer({prose='',rows=[]}={}){
  if(typeof prose!=='string'||!Array.isArray(rows))throw new TypeError('Keep the explanation as text and calculations as writing lines.');
  if(rows.length>WRITTEN_ANSWER_LIMITS.rows||rows.some(row=>typeof row?.value==='string'&&row.value.length>WRITTEN_ANSWER_LIMITS.line))throw limitError();
  if(!validRows(rows))throw new TypeError('A calculation line could not be saved. Keep your work and try again.');
  // A text-only answer retains the original representation. Do not normalize
  // whitespace, punctuation, Unicode or meaningful empty calculation lines.
  const collision=decodeWrittenAnswer(prose).format==='document';
  const raw=!hasWrittenRows(rows)&&!collision?prose:WRITTEN_ANSWER_PREFIX+JSON.stringify({
    version:1,prose,rows:rows.map(row=>({kind:row.kind,value:row.value}))
  });
  if(raw.length>WRITTEN_ANSWER_LIMITS.length)throw limitError();
  return raw;
}
