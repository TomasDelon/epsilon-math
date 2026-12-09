import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,mkdirSync,writeFileSync,readFileSync,copyFileSync,symlinkSync,linkSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {readBoundedText,assertJsonExportPath,writeAtomicJson} from '../src/main/local-files.ts';
import {ProgressStore} from '../src/main/storage.ts';
import {migrateWebProgress} from '../src/main/web-migration.ts';
import {createPracticeClock} from '../src/renderer/practice-activity.js';
import {checkAnswer,equivalent} from '../src/renderer/math.js';
import {gradeRealSet} from '../src/renderer/real-set.js';
const empty=()=>({version:1,records:{},attempts:0,independent:0,xp:0,wins:0});
function directory(t:any){const path=mkdtempSync(join(tmpdir(),'epsilon-audit-'));t.after(()=>rmSync(path,{recursive:true,force:true}));return path;}
test('native imports reject directories, FIFOs, invalid UTF-8 and excessive actual bytes',t=>{
 const dir=directory(t),file=join(dir,'input.json');
 writeFileSync(file,Buffer.from([0xc3,0x28]));assert.throws(()=>readBoundedText(file,20));
 writeFileSync(file,'é'.repeat(10));assert.equal(readBoundedText(file,20),'é'.repeat(10));assert.throws(()=>readBoundedText(file,19));
 assert.throws(()=>readBoundedText(dir,20));
 const fifo=join(dir,'pipe.json');execFileSync('mkfifo',[fifo]);assert.throws(()=>readBoundedText(fifo,20),/regular file/);
 writeFileSync(file,'\\ufeff{}'.replace('\\ufeff','\ufeff'));assert.equal(readBoundedText(file,20),'{}');
});
test('native exports cannot replace a live database, config, linked target or backup',t=>{
 const dir=directory(t),profile=join(dir,'profile');mkdirSync(profile);const config=join(profile,'config.json');writeFileSync(config,'old');
 const outside=join(dir,'export.json');const alias=join(dir,'alias');symlinkSync(profile,alias);
 const linked=join(dir,'linked.json');linkSync(config,linked);
 const link=join(dir,'symlink.json');symlinkSync(config,link);
 for(const path of [config,join(alias,'config.json'),linked,link,join(profile,'new.json'),join(dir,'progress.sqlite')])assert.throws(()=>assertJsonExportPath(path,[config],[profile]));
 assertJsonExportPath(outside,[config],[profile]);writeAtomicJson(outside,{ok:true});assert.deepEqual(JSON.parse(readFileSync(outside,'utf8')),{ok:true});
 const occupied=join(dir,'directory.json');mkdirSync(occupied);assert.throws(()=>writeAtomicJson(occupied,{ok:true}));assert.ok(!readdirSync(dir).some(name=>name.endsWith('.tmp')));
 assert.equal(readFileSync(config,'utf8'),'old');
});
test('web export identity is canonical and repeated property ordering does not duplicate progress',()=>{
 const original=JSON.parse(readFileSync(new URL('./fixtures/web-export-synthetic.json',import.meta.url),'utf8'));
 const imported=migrateWebProgress(empty(),original);
 const reverse=(v:any):any=>Array.isArray(v)?v.map(reverse):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).reverse().map(k=>[k,reverse(v[k])])):v;
 assert.equal(migrateWebProgress(imported.state,reverse(original)).alreadyImported,true);
});
test('restore consumes abandoned timing and preserves later self-review instead of rewriting history',t=>{
 const dir=directory(t),store=new ProgressStore(dir,true);t.after(()=>store.close());
 const paper={paperId:'paper',mode:'practice',startedAt:100,checkedAt:[200],support:[0],results:[{partId:'q',raw:{answer:'work'},status:'manual',assessment:null,fields:{}}],selfReviews:{}};
 const first={...empty(),previewTopicPractice:{records:{paper}}};
 store.save(first,0);assert.equal(store.history().total,1);
 const changed={...first,previewTopicPractice:{records:{paper:{...paper,selfReviews:{q:'needs-practice'}}}}};
 store.save(changed,1);const recorded=store.history();
 assert.equal(recorded.items[0].assessment.selfReview,'needs-practice');
 store.saveTiming([{key:'adaptive:new',segment:'old-segment',ms:7000}]);
 store.replace(first,2);assert.deepEqual(store.history(),recorded);
 store.saveTiming([{key:'adaptive:new',segment:'old-segment',ms:8000}]);
 const next={...first,previewAdaptive:{observations:[{itemId:'new',at:300,outcome:'wrong',grading:'automatic',maxSupport:1,raw:'2'}]}};
 store.save(next,3,{timings:[{key:'adaptive:new',segment:'fresh',ms:1234}]});
 assert.equal(store.history().items[0].durationMs,1234);
});
test('web migration preserves pending desktop time but retires abandoned algebra time',t=>{
 const dir=directory(t),store=new ProgressStore(dir,true);t.after(()=>store.close());
 store.save(empty(),0);store.saveTiming([{key:'adaptive:q',segment:'desk',ms:2000},{key:'algebra:x:1',segment:'web',ms:9000}]);
 store.replace(migrateWebProgress(store.load().state,JSON.parse(readFileSync(new URL('./fixtures/web-export-synthetic.json',import.meta.url),'utf8'))).state,1,'web-migration');
 const before=store.load().state!;
 const next={...before,records:{...(before.records as object),x:{attempts:1,correct:1,lastAt:300,last:'correct'}},previewAdaptive:{observations:[{itemId:'q',at:200,outcome:'correct',grading:'automatic',maxSupport:0,raw:'2'}]}};
 store.save(next,2,{algebra:{questionId:'x',raw:'3'},timings:[{key:'algebra:x:1',segment:'fresh',ms:100}]});
 assert.equal(store.history().items.find(x=>x.questionId==='q').durationMs,2000);
 assert.equal(store.history().items.find(x=>x.questionId==='x').durationMs,100);
});
test('clock reset drops prior profile segments',()=>{
 let tick=0;const c=createPracticeClock({now:()=>tick,uuid:()=>String(tick)});
 c.select('before');tick=1000;assert.equal(c.snapshot()[0].ms,1000);c.reset();assert.deepEqual(c.snapshot(),[]);
 c.select('after');tick=1100;assert.equal(c.snapshot()[0].ms,100);
});
// Independent integer coefficients, not expected values produced by the grader.
test('deterministic polynomial stress: expansions, equivalent fractions and single-coefficient errors',()=>{
 let seed=914213;const draw=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%19-9;};
 for(let i=0;i<500;i++){
  const a=draw()||1,b=draw(),c=draw()||1,d=draw();
  const expression='('+a+'x+('+b+'))('+c+'x+('+d+'))';
  const expanded=String(a*c)+'x^2+('+String(a*d+b*c)+')x+('+String(b*d)+')';
  assert.equal(equivalent(expression,expanded),true,expression);
  assert.equal(equivalent(expression,expanded+'+1'),false,expression);
  const fraction='('+expanded+')/3';assert.equal(equivalent(fraction,'('+expression+')/3'),true);
 }
 for(const s of ['1/0','0/0','sqrt(-1)','x^999999999','(x+1)^100000','\\frac{}{2}','x^','x+']){
  assert.equal(checkAnswer(s,{answer:'1'}).valid,false,s);
 }
});
test('exact interval endpoint and union stress: boundary inclusion, overlap, punctures and empty sets',()=>{
 for(let a=-10;a<10;a++)for(let b=a+2;b<a+5;b++){
  assert.equal(gradeRealSet('['+a+','+b+']','['+a+','+(a+1)+']U('+(a+1)+','+b+']').correct,true);
  assert.equal(gradeRealSet('['+a+','+b+']','['+a+','+b+')').correct,false);
  assert.equal(gradeRealSet('R\\\\{'+a+'}','(-inf,'+a+')U('+a+',inf)').correct,true);
  assert.equal(gradeRealSet('['+a+','+a+')','empty').correct,true);
 }
});

test('a standalone SQLite backup can be reopened in a fresh directory with history and comments',t=>{
 const dir=directory(t),store=new ProgressStore(join(dir,'original'),true);
 try{
  store.save({...empty(),previewAdaptive:{observations:[{itemId:'q',at:10,outcome:'wrong',grading:'automatic',maxSupport:1,raw:'9'}]}},0,{timings:[{key:'adaptive:q',segment:'s',ms:200}]});
  store.addFeedback({questionId:'q',paperId:null,comment:'Synthetic backup comment'},'test');
  const copy=join(dir,'copy');mkdirSync(copy);copyFileSync(store.backup(),join(copy,'progress.sqlite'));
  const restored=new ProgressStore(copy,true);
  try{assert.deepEqual(restored.load(),store.load());assert.deepEqual(restored.history(),store.history());assert.deepEqual(restored.feedback(),store.feedback());}
  finally{restored.close();}
 }finally{store.close();}
});
