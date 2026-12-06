import { COURSE_SKILLS } from './course-items.js';
import { courseSummary, courseObservations, planQueue, reservedItems, savedSession, SESSION_LIMIT } from './course-model.js';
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
const browserState={query:'',selected:null};
const topicOrder=['Foundations','Sequences','Quadratics','Reference functions','Differentiation','Tangents','Function study','Two variables'];
function skills(c,bridge,s,fixtures,now){
  const obs=courseObservations(c,bridge),reserved=reservedItems(c);
  const card=k=>{
    const evidence=s.skills.find(x=>x.skill===k.id),saved=savedSession(c,'skill',k.id);
    const canStart=!!saved||planQueue(obs,'skill',k.id,now,SESSION_LIMIT,reserved).length>0;
    const status=saved?(saved===c.session?'Resume':'Resume saved practice'):skillStatus[evidence.status]||evidence.status;
    return '<button type="button" class="category-card course-skill" data-action="category" data-cat="course-'+k.id+'" aria-label="Train '+esc(k.name)+'"'+(canStart?'':' disabled')+'><div class="cat-top"><span class="cat-icon" aria-hidden="true">'+esc(k.icon)+'</span><span class="cat-title">'+esc(k.name)+'</span></div><div class="course-skill-evidence">'+esc(status)+'</div><div class="cat-foot"><span>'+esc(recallText(evidence.recall))+'</span></div></button>';
  };
  const groups=topicOrder.map((name,i)=>({id:'topic-'+i,name,items:COURSE_SKILLS.filter(k=>k.family===name)}));
  const all=[...groups,{id:'topic-examples',name:'Practice examples',body:fixtures,count:7}];
  const n=g=>g.count??g.items.length;
  const buttonFor=g=>'<button type="button" class="topic-choice" id="'+g.id+'-button" data-topic-select="'+esc(g.name)+'" aria-pressed="false" aria-controls="'+g.id+'-panel"><span>'+esc(g.name)+'</span><small>'+n(g)+(g.body?' exercises':' skills')+'</small></button>';
  const panelFor=g=>'<section class="skill-group" id="'+g.id+'-panel" data-topic="'+esc(g.name)+'" aria-labelledby="'+g.id+'-button" hidden><div class="skill-group-head"><h3>'+esc(g.name)+'</h3><span data-topic-count>'+n(g)+(g.body?' exercises':' skills')+'</span></div><div class="category-grid">'+(g.body??g.items.map(card).join(''))+'</div></section>';
  return '<section class="skill-browser" aria-label="Choose a skill"><div class="section-head"><h2>Choose a topic</h2><p>'+COURSE_SKILLS.length+' skills</p></div><div class="skill-search"><label for="skill-search" class="visually-hidden">Find a skill or topic</label><input id="skill-search" type="search" value="'+esc(browserState.query)+'" placeholder="Find a skill or topic" autocomplete="off" spellcheck="false"><button type="button" class="btn ghost" data-action="clear-skill-search"'+(browserState.query?'':' hidden')+'>Clear</button></div><div class="topic-choices" role="group" aria-label="Mathematical topics">'+all.map(buttonFor).join('')+'</div><div class="skill-results" aria-label="Skills in selected topics">'+all.map(panelFor).join('')+'</div><p class="course-notice" id="skill-empty" role="status" hidden>No matching skills. Try a topic name or a shorter search.</p></section>';
}
export function bindSkillBrowser(root){
  const browser=root.querySelector('.skill-browser');if(!browser)return;
  const search=browser.querySelector('#skill-search'), groups=[...browser.querySelectorAll('.skill-group')],buttons=[...browser.querySelectorAll('.topic-choice')];
  const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  function apply(){
    const tokens=norm(search.value).split(/\s+/).filter(Boolean);let visible=0;
    browserState.query=search.value;
    for(const group of groups){
      const selected=group.dataset.topic===browserState.selected;
      const button=buttons.find(b=>b.dataset.topicSelect===group.dataset.topic);
      let count=0;
      for(const item of group.querySelectorAll('.category-card')){
        const haystack=norm(group.dataset.topic+' '+item.querySelector('.cat-title').textContent);
        const match=tokens.every(t=>haystack.includes(t));item.hidden=!match;if(match)count++;
      }
      group.hidden=tokens.length?count===0:!selected;
      button.setAttribute('aria-pressed',String(!tokens.length&&selected));
      group.querySelector('[data-topic-count]').textContent=count+(group.dataset.topic==='Practice examples'?' exercises':' skills');
      if(!group.hidden)visible+=count;
    }
    browser.querySelector('#skill-empty').hidden=!(tokens.length&&visible===0);
    browser.querySelector('[data-action="clear-skill-search"]').hidden=!tokens.length;
  }
  for(const button of buttons)button.addEventListener('click',()=>{
    const same=!search.value.trim()&&browserState.selected===button.dataset.topicSelect;
    search.value='';browserState.selected=same?null:button.dataset.topicSelect;apply();
  });
  search.addEventListener('input',apply);
  browser.querySelector('[data-action="clear-skill-search"]').addEventListener('click',()=>{search.value='';apply();search.focus();});
  apply();
}
export function renderCourseHome(c,bridge,fixtures,now=Date.now()){
  const s=courseSummary(c,bridge,now);
  return coursePicker(c)+'<div class="dashboard-grid"><section class="panel startpanel"><div class="hero-heading"><h1>Train</h1></div><p class="course-subtitle">Mathematical methods for social sciences</p><div class="duecounts">'+count(s.due,'To review')+count(s.unassessed,'Not checked')+count(s.repair,'Practise again')+'</div><div class="start-actions">'+activity(s.active||s.paused?'Resume':s.unassessed===COURSE_SKILLS.length&&s.diagnostic>0?'Start here':'Start practice','recommended','primary',!s.hasPractice)+button('Choose','setup')+button('Exam practice','exam-open','ghost')+'</div></section><section class="panel levelpanel course-progress"><div><div class="eyebrow">Your practice</div><h2>Course progress</h2></div><dl class="lesson-summary"><div><dt>Rules recalled</dt><dd>'+s.recall+' / '+COURSE_SKILLS.length+' skills</dd></div><div><dt>Solved without help</dt><dd>'+s.independent+' / '+COURSE_SKILLS.length+'</dd></div><div><dt>Solved again later</dt><dd>'+s.retained+' / '+COURSE_SKILLS.length+'</dd></div><div><dt>Choosing a method</dt><dd>'+s.method+' / 1</dd></div></dl><p class="muted">'+esc(nextText(s,now))+'</p></section></div>'+skills(c,bridge,s,fixtures,now);
}
export function renderCourseSetup(c,bridge,fixtures,now=Date.now()){
  const s=courseSummary(c,bridge,now);
  const row=(name,detail,control)=>'<div class="summary-line"><div><h3>'+esc(name)+'</h3><small>'+esc(detail)+'</small></div>'+control+'</div>';
  const current=savedSession(c,'recommended');
  const resume=current?row('Current practice',(current.skill?COURSE_SKILLS.find(k=>k.id===current.skill)?.name:current.kind==='diagnostic'?'Starting check':'Practice')+' · '+current.index+' / '+current.queue.length+' completed',activity('Resume','recommended','primary')+(s.active?button('End session','course-end','ghost'):'')):'';
  const starting=savedSession(c,'diagnostic'), review=savedSession(c,'review');
  return '<div class="page-title"><div><h1>Practice</h1></div></div>'+coursePicker(c)+'<div class="train-wrap"><section class="panel course-setup">'+resume+
    row('Recommended',s.hasPractice?'A short session chosen for you':'No new practice questions available',activity('Start','recommended','primary',!!current||!s.hasPractice))+
    row('Starting check',s.diagnostic?s.diagnostic+' skills left to try without hints':'No starting questions left',activity(starting?'Resume':'Start','diagnostic','secondary',!starting&&!s.diagnostic))+
    row('Review',s.due?s.due+' questions ready':nextText(s,now),activity(review?'Resume':'Start','review','secondary',!review&&!s.due))+
    row('Exam practice','Write complete answers. See corrections after submitting the paper',button('Choose a paper','exam-open'))+
    '</section>'+skills(c,bridge,s,fixtures,now)+'</div>';
}
