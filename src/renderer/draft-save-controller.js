// A preview-only debounce around the existing revision-guarded progress store.
// This coordinator owns no database and never renders, blurs or changes editors.
export function changedProgressKeys(base,intent){
 const keys=new Set([...Object.keys(base),...Object.keys(intent)]);
 return new Set([...keys].filter(key=>Object.hasOwn(base,key)!==Object.hasOwn(intent,key)||JSON.stringify(base[key])!==JSON.stringify(intent[key])));
}
export function rebaseProgress(base,intent,latest){
 const next=structuredClone(latest);
 for(const key of changedProgressKeys(base,intent)){
  if(Object.hasOwn(intent,key))next[key]=structuredClone(intent[key]);else delete next[key];
 }
 return next;
}
/**
 * @template Draft,Receipt
 * @param {{capture:()=>Draft|null,write:(draft:Draft)=>Promise<Receipt>|Receipt,
 * onSaved?:(draft:Draft|null,receipt:Receipt|null)=>void,onError?:(error:Error)=>void,
 * enabled?:()=>boolean,delay?:number,schedule?:(callback:()=>void,delay:number)=>any,
 * cancel?:(handle:any)=>void}} options
 */
export function createDraftSaveController({capture,write,onSaved=()=>{},onError=()=>{},enabled=()=>true,delay=600,schedule=setTimeout,cancel=clearTimeout}){
 let timer=null,inFlight=null,dirty=false,paused=0,failure=null,disposed=false;
 function clearTimer(){if(timer!==null){cancel(timer);timer=null;}}
 function scheduleIfNeeded(){
  clearTimer();
  if(disposed||!dirty||paused||failure||inFlight||!enabled())return;
  timer=schedule(()=>{timer=null;void run(false);},delay);
 }
 function run(force){
  if(disposed)return Promise.resolve(false);
  if(inFlight)return inFlight;
  clearTimer();
  if(!force&&(paused||!enabled()))return Promise.resolve(false);
  dirty=false;
  const operation=Promise.resolve().then(async()=>{
   const draft=capture();
   if(!draft){failure=null;onSaved(null,null);return true;}
   const receipt=await write(draft);
   failure=null;onSaved(draft,receipt);return true;
  }).catch(error=>{failure=error;dirty=true;onError(error);return false;});
  inFlight=operation.finally(()=>{inFlight=null;scheduleIfNeeded();});
  return inFlight;
 }
 return {
  signal(){if(disposed)return;dirty=true;scheduleIfNeeded();},
  async settle(){return inFlight?await inFlight:true;},
  async flush(){clearTimer();if(inFlight)await inFlight;return run(true);},
  pause(){
   paused++;clearTimer();let released=false;
   return ()=>{if(released)return;released=true;paused--;scheduleIfNeeded();};
  },
  reset(){clearTimer();dirty=false;failure=null;},
  dispose(){disposed=true;clearTimer();},
  get error(){return failure;},
  get busy(){return Boolean(inFlight);},
  get pending(){return dirty||Boolean(inFlight);},
 };
}
