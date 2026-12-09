// Migration from the actual standalone version-1 JSON export. No inferred
// combination of overlapping counters, and no replacement of desktop fields.
import { createHash } from 'node:crypto';
import { type ProgressSnapshot, validateProgressSnapshot } from './storage.ts';
function canonical(value:any):any{if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
const keys=['records','xp','wins','attempts','independent','reviews','recoveries','answerStreak','bestAnswerStreak','daily','followUps','days','earned'];
export function migrateWebProgress(current:ProgressSnapshot|null,raw:unknown){
 const incoming=validateProgressSnapshot(raw);
 if(Object.keys(incoming).some(k=>!['version','settings',...keys].includes(k)))throw Error('Use Import progress for a desktop backup.');
 const records=incoming.records as Record<string,any>;
 if(!Number.isSafeInteger(incoming.attempts)||!Number.isSafeInteger(incoming.xp)||!Number.isSafeInteger(incoming.independent))throw Error('This is not a complete web progress export.');
 if(Object.values(records).some(v=>!Number.isSafeInteger(v.attempts)||!Number.isSafeInteger(v.correct)||v.correct>v.attempts))throw Error('The web exercise counters are invalid.');
 const total=Object.values(records).reduce((n,v)=>n+v.attempts,0);
 const correct=Object.values(records).reduce((n,v)=>n+v.correct,0);
 if(total!==incoming.attempts||correct!==incoming.independent)throw Error('The web totals do not match its exercise records.');
 if(Number(incoming.wins??0)>correct||Number(incoming.reviews??0)>correct||Number(incoming.recoveries??0)>Number(incoming.reviews??0))throw Error('The web review counters are inconsistent.');
 const hash=createHash('sha256').update(JSON.stringify(canonical(incoming))).digest('hex');
 const legacyHash=createHash('sha256').update(JSON.stringify(incoming)).digest('hex');
 if(current?.webMigration===hash||current?.webMigration===legacyHash)return {state:current,alreadyImported:true};
 if(current&&(Object.keys(current.records as object).length||Object.keys(current.earned as object??{}).length||(Array.isArray(current.days)&&current.days.length)||(Array.isArray(current.followUps)&&current.followUps.length)||keys.filter(k=>k!=='records'&&k!=='daily'&&k!=='followUps'&&k!=='days'&&k!=='earned').some(k=>Number(current[k]??0)>0)))throw Error('Algebra progress already exists. Export a backup first; automatic migration cannot safely combine overlapping counters.');
 const next:ProgressSnapshot={...structuredClone(current??{version:1,records:{}})};
 for(const key of keys)if(Object.hasOwn(incoming,key))next[key]=structuredClone(incoming[key]);
 // An old file without wins must retain the existing reconstruction behavior.
 if(!Object.hasOwn(incoming,'wins'))delete next.wins;
 next.settings={...(incoming.settings as object??{}),...(current?.settings as object??{})};
 next.webMigration=hash;
 return {state:validateProgressSnapshot(next),alreadyImported:false};
}
