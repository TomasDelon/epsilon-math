import test from 'node:test';
import assert from 'node:assert/strict';
import {createDraftSaveController,changedProgressKeys,rebaseProgress} from '../src/renderer/draft-save-controller.js';
function deferred(){let resolve:any;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function clock(){let id=0;const jobs=new Map();return {schedule:(fn:any)=>{jobs.set(++id,fn);return id;},cancel:(key:any)=>jobs.delete(key),fire:()=>{const fn=jobs.values().next().value;jobs.clear();fn?.();},get size(){return jobs.size;}};}
const tick=async()=>{await Promise.resolve();await Promise.resolve();};

test('idle debounce coalesces typing and captures the latest raw draft only at save time',async()=>{
 const time=clock();let raw='',saved='',captures=0,writes=0,applied=0;
 const c=createDraftSaveController({...time,capture:()=>{captures++;return raw===saved?null:raw;},write:async draft=>{writes++;return draft;},onSaved:(_,receipt)=>{if(receipt!==null){saved=receipt;applied++;}}});
 for(const value of ['x','x+','x+1']){raw=value;c.signal();}
 assert.equal(time.size,1);assert.equal(captures,0);assert.equal(writes,0);
 time.fire();await c.settle();assert.equal(saved,'x+1');assert.equal(writes,1);assert.equal(applied,1);assert.equal(time.size,0);
 c.signal();time.fire();await c.settle();assert.equal(writes,1);assert.equal(applied,1);
});

test('continued typing during a native write schedules one later save without overlapping writes',async()=>{
 const time=clock(),gate=deferred();let raw='first',saved='',writing=0,maxWriting=0;const written:string[]=[];
 const c=createDraftSaveController({...time,capture:()=>raw===saved?null:raw,write:async draft=>{writing++;maxWriting=Math.max(maxWriting,writing);written.push(draft);if(written.length===1)await gate.promise;writing--;return draft;},onSaved:(_,receipt)=>{if(receipt!==null)saved=receipt;}});
 c.signal();time.fire();await tick();assert.equal(c.busy,true);raw='second';c.signal();raw='third';c.signal();assert.equal(time.size,0);
 gate.resolve();await c.settle();assert.equal(saved,'first');assert.equal(time.size,1);time.fire();await c.settle();
 assert.deepEqual(written,['first','third']);assert.equal(saved,'third');assert.equal(maxWriting,1);
});

test('background failure preserves editing and retry captures newer text without an automatic retry loop',async()=>{
 const time=clock();let raw='first',saved='',attempts=0;const errors:string[]=[];
 const c=createDraftSaveController({...time,capture:()=>raw===saved?null:raw,write:async draft=>{attempts++;if(attempts===1)throw Error('Disk unavailable');return draft;},onSaved:(_,receipt)=>{if(receipt!==null)saved=receipt;},onError:e=>errors.push(e.message)});
 c.signal();time.fire();assert.equal(await c.settle(),false);assert.equal(saved,'');assert.equal(raw,'first');assert.equal(c.pending,true);assert.equal(time.size,0);
 raw='edited after failure';c.signal();assert.equal(time.size,0);assert.deepEqual(errors,['Disk unavailable']);
 assert.equal(await c.flush(),true);assert.equal(saved,'edited after failure');assert.equal(c.error,null);assert.equal(attempts,2);
});

test('foreground pause waits for earlier durability then rebases settings and captures the newest raw answer',async()=>{
 const time=clock(),gate=deferred();let state={settings:{theme:'light'},previewReasoning:{phase:'question',draft:'old'},wins:7},raw='first';
 const c=createDraftSaveController({...time,capture:()=>raw===state.previewReasoning.draft?null:{...state.previewReasoning,draft:raw},write:async draft=>{const candidate={...state,previewReasoning:draft};await gate.promise;return candidate;},onSaved:(_,candidate)=>{if(candidate)state=candidate;}});
 c.signal();time.fire();await tick();const base=structuredClone(state),intent=structuredClone(state);intent.settings.theme='dark';
 const release=c.pause();raw='latest';c.signal();gate.resolve();await c.settle();
 const latest=structuredClone(state);latest.previewReasoning={...latest.previewReasoning,draft:raw};state=rebaseProgress(base,intent,latest);
 c.reset();release();assert.equal(state.settings.theme,'dark');assert.equal(state.previewReasoning.draft,'latest');assert.equal(state.wins,7);assert.equal(time.size,0);
});

test('a submitted foreground answer supersedes stale draft snapshots and reset intent preserves deletions',()=>{
 const base={settings:{theme:'light'},previewExam:{phase:'answering',raw:'old'},wins:3};
 const latest={...base,previewExam:{phase:'answering',raw:'new'}};
 const intent={...base,previewExam:{phase:'submitted',raw:'final'}};
 assert.deepEqual([...changedProgressKeys(base,intent)],['previewExam']);assert.equal(rebaseProgress(base,intent,latest).previewExam.phase,'submitted');
 const reset={settings:base.settings,wins:0};assert.deepEqual(rebaseProgress(base,reset,latest),reset);
 assert.equal(base.previewExam.raw,'old');assert.equal(latest.previewExam.raw,'new');
});

test('nested pause release is idempotent and disabled stable-channel activity performs no capture or save',async()=>{
 const time=clock();let enabled=false,captures=0;
 const c=createDraftSaveController({...time,enabled:()=>enabled,capture:()=>{captures++;return null;},write:async()=>{throw Error('Unexpected save');}});
 c.signal();assert.equal(time.size,0);assert.equal(captures,0);enabled=true;
 const first=c.pause(),second=c.pause();c.signal();first();first();assert.equal(time.size,0);second();assert.equal(time.size,1);
 time.fire();await c.settle();assert.equal(captures,1);c.dispose();c.signal();assert.equal(time.size,0);
});

test('invalid draft capture reports a recoverable error without invoking the native write',async()=>{
 const time=clock();let valid=false,writes=0,error='';
 const c=createDraftSaveController({...time,capture:()=>{if(!valid)throw Error('Draft too large');return null;},write:async()=>{writes++;},onError:e=>error=e.message});
 c.signal();time.fire();assert.equal(await c.settle(),false);assert.equal(error,'Draft too large');assert.equal(writes,0);
 valid=true;assert.equal(await c.flush(),true);assert.equal(c.error,null);assert.equal(writes,0);
});

test('concurrent explicit flushes preserve exactly-once writes and never replay an obsolete candidate',async()=>{
 const gate=deferred();let raw='current',saved='',writes=0;
 const c=createDraftSaveController({capture:()=>raw===saved?null:raw,write:async draft=>{writes++;await gate.promise;return draft;},onSaved:(_,receipt)=>{if(receipt!==null)saved=receipt;}});
 const a=c.flush();await tick();const b=c.flush();gate.resolve();await Promise.all([a,b]);assert.equal(writes,1);assert.equal(saved,'current');assert.equal(c.busy,false);c.dispose();
});
