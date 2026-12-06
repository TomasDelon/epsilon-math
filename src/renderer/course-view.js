import { COURSE_SKILLS } from './course-items.js';
import { courseSummary, courseObservations, planQueue } from './course-model.js';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,action,style='secondary',attrs='')=>'<button type="button" class="btn '+style+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';
const activity=(label,kind,style='secondary',disabled=false)=>button(label,'course-start',style,'data-kind="'+kind+'"'+(disabled?' disabled':''));
export function coursePicker(c){
  if(!c)return '<p class="course-notice" role="status">Saved course progress is incompatible. Algebra is still available. Restore a compatible export before opening the course.</p>';
  return '<div class="course-picker" role="group" aria-label="Course"><span class="course-picker-label">Course</span>'+[['algebra','Algebra'],['sciences-po','Sciences Po']].map(([id,name])=>'<button type="button" class="course-choice" data-action="course-select" data-course="'+id+'" aria-pressed="'+(c.selection===id)+'">'+name+'</button>').join('')+'</div>';
}
const count=(n,label)=>'<div><strong>'+n+'</strong><span>'+label+'</span></div>';
const nextText=(s,now)=>s.due?'Review questions are ready':s.nextDue!==null?'Next review in '+Math.max(1,Math.ceil((s.nextDue-now)/60000))+' min':'No review scheduled';
// Display wording only: saved observations and the course model keep their
// established meanings and identifiers.
const skillStatus={
  'Not yet assessed':'Not checked yet',
  'Needs practice':'Needs practice',
  'Rechecked later':'Solved again later',
  'Independent example passed':'Solved without help',
  'Practised with help':'Practised with help',
  'Self-checked':'Reviewed by you',
  'Diagnostic passed':'Starting check passed',
};
const recallText=value=>value==='Recall not assessed'?'Rules not checked':value.replace(/^Recall passed (\d+\/\d+)$/,'Rules recalled $1').replace(/^Recall (\d+\/\d+) passed$/,'Rules recalled $1');
const browserState={query:'',open:new Set()};
const topicOrder=['Foundations','Sequences','Quadratics','Reference functions','Differentiation','Tangents','Function study','Two variables'];
function skills(c,bridge,s,fixtures,now){
  const obs=courseObservations(c,bridge);
  const card=k=>{
    const evidence=s.skills.find(x=>x.skill===k.id), canStart=planQueue(obs,'skill',k.id,now).length>0||c.session?.skill===k.id&&s.active;
    return '<button type="button" class="category-card course-skill" data-action="category" data-cat="course-'+k.id+'" aria-label="Train '+esc(k.name)+'"'+(canStart?'':' disabled')+'><div class="cat-top"><span class="cat-icon" aria-hidden="true">'+esc(k.icon)+'</span><span class="cat-title">'+esc(k.name)+'</span></div><div class="course-skill-evidence">'+esc(skillStatus[evidence.status]||evidence.status)+'</div><div class="cat-foot"><span>'+esc(recallText(evidence.recall))+'</span><span>'+esc(k.family)+'</span></div></button>';
  };
  const groups=topicOrder.map(family=>({name:family,items:COURSE_SKILLS.filter(k=>k.family===family)}));
  const section=(name,body,n)=>'<details class="skill-group" data-topic="'+esc(name)+'"'+(browserState.open.has(name)?' open':'')+'><summary><span>'+esc(name)+'</span><small>'+n+' skills</small></summary><div class="category-grid">'+body+'</div></details>';
  return '<section class="skill-browser" aria-label="Choose a skill"><div class="section-head"><h2>Choose a topic</h2><p>'+COURSE_SKILLS.length+' skills</p></div><div class="skill-search"><label for="skill-search" class="visually-hidden">Find a skill or topic</label><input id="skill-search" type="search" value="'+esc(browserState.query)+'" placeholder="Find a skill or topic" autocomplete="off" spellcheck="false"><button type="button" class="btn ghost" data-action="clear-skill-search"'+(browserState.query?'':' hidden')+'>Clear</button></div><div class="skill-groups">'+groups.map(g=>section(g.name,g.items.map(card).join(''),g.items.length)).join('')+'<details class="skill-group" data-topic="Practice examples"'+(browserState.open.has('Practice examples')?' open':'')+'><summary><span>Practice examples</span><small>7 exercises</small></summary><div class="category-grid">'+fixtures+'</div></details></div><p class="course-notice" id="skill-empty" role="status" hidden>No matching skills. Try a topic name or a shorter search.</p></section>';
}
export function bindSkillBrowser(root){
  const browser=root.querySelector('.skill-browser');if(!browser)return;
  const search=browser.querySelector('#skill-search'), groups=[...browser.querySelectorAll('.skill-group')];
  let filtering=false;
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function apply(){
    const query=norm(search.value),tokens=query.split(/\s+/).filter(Boolean);let visible=0;
    browserState.query=search.value;
    filtering=true;
    for(const group of groups){
      let count=0;
      for(const item of group.querySelectorAll('.category-card')){const haystack=norm(group.dataset.topic+' '+item.querySelector('.cat-title').textContent);const match=tokens.every(t=>haystack.includes(t));item.hidden=!match;if(match)count++;}
      group.hidden=count===0;group.open=query?count>0:browserState.open.has(group.dataset.topic);visible+=count;
    }
    browser.querySelector('#skill-empty').hidden=visible!==0;
    browser.querySelector('[data-action="clear-skill-search"]').hidden=!query;
    filtering=false;
  }
  for(const group of groups)group.querySelector('summary').addEventListener('click',()=>{if(!filtering&&!search.value.trim()){if(group.open)browserState.open.delete(group.dataset.topic);else browserState.open.add(group.dataset.topic);}});
  search.addEventListener('input',apply);
  browser.querySelector('[data-action="clear-skill-search"]').addEventListener('click',()=>{search.value='';apply();search.focus();});
  apply();
}
export function renderCourseHome(c,bridge,fixtures,now=Date.now()){
  const s=courseSummary(c,bridge,now);
  return coursePicker(c)+'<div class="dashboard-grid"><section class="panel startpanel"><div class="hero-heading"><h1>Train</h1></div><p class="course-subtitle">Mathematical methods for social sciences</p><div class="duecounts">'+count(s.due,'To review')+count(s.unassessed,'Not checked')+count(s.repair,'Practise again')+'</div><div class="start-actions">'+activity(s.active?'Resume':s.unassessed===COURSE_SKILLS.length&&s.diagnostic>0?'Start here':'Start practice','recommended','primary',!s.hasPractice)+button('Choose','setup')+button('Exam practice','exam-open','ghost')+'</div></section><section class="panel levelpanel course-progress"><div><div class="eyebrow">Your practice</div><h2>Course progress</h2></div><dl class="lesson-summary"><div><dt>Rules recalled</dt><dd>'+s.recall+' / '+COURSE_SKILLS.length+' skills</dd></div><div><dt>Solved without help</dt><dd>'+s.independent+' / '+COURSE_SKILLS.length+'</dd></div><div><dt>Solved again later</dt><dd>'+s.retained+' / '+COURSE_SKILLS.length+'</dd></div><div><dt>Choosing a method</dt><dd>'+s.method+' / 1</dd></div></dl><p class="muted">'+esc(nextText(s,now))+'</p></section></div>'+skills(c,bridge,s,fixtures,now);
}
export function renderCourseSetup(c,bridge,fixtures,now=Date.now()){
  const s=courseSummary(c,bridge,now);
  const row=(name,detail,control)=>'<div class="summary-line"><div><h3>'+esc(name)+'</h3><small>'+esc(detail)+'</small></div>'+control+'</div>';
  const resume=s.active?row('Current session',c.session.index+' / '+c.session.queue.length+' completed',activity('Resume','recommended','primary')+button('End session','course-end','ghost')):'';
  return '<div class="page-title"><div><h1>Practice</h1></div></div>'+coursePicker(c)+'<div class="train-wrap"><section class="panel course-setup">'+resume+
    row('Recommended',s.hasPractice?'A short session chosen for you':'No new practice questions available',activity('Start','recommended','primary',s.active||!s.hasPractice))+
    row('Starting check',s.diagnostic?s.diagnostic+' skills left to try without hints':'No starting questions left',activity('Start','diagnostic','secondary',s.active||!s.diagnostic))+
    row('Review',s.due?s.due+' questions ready':nextText(s,now),activity('Start','review','secondary',s.active||!s.due))+
    row('Exam practice','Write complete answers. See corrections after submitting the paper',button('Choose a paper','exam-open'))+
    '</section>'+skills(c,bridge,s,fixtures,now)+'</div>';
}
