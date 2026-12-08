import {SKILL_MAP} from './course-items.js';
import {examCourseSummary,savedExamSession} from './course-model.js';
import {SCIENCES_PO_TOPICS,SCIENCES_PO_TOPIC_PAPERS} from './sciences-po-papers.js';
import {topicPracticeSummary,recommendedQuestion} from './topic-practice.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,action,style='secondary',attrs='')=>'<button type="button" class="btn '+style+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';
const activity=(label,kind,style='secondary',disabled=false)=>button(label,'course-start',style,'data-kind="'+kind+'"'+(disabled?' disabled':''));
export function coursePicker(c){
 if(!c)return '<p class="course-notice" role="status">Saved course progress is incompatible. Its original data is preserved.</p>';
 return '<div class="course-picker" role="group" aria-label="Course"><span class="course-picker-label">Course</span>'+[['algebra','Algebra'],['sciences-po','Sciences Po']].map(([id,name])=>'<button type="button" class="course-choice" data-action="course-select" data-course="'+id+'" aria-pressed="'+(c.selection===id)+'">'+name+'</button>').join('')+'</div>';
}
const descriptions={
 sequences:'Recurrences, sums and convergence',quadratics:'Discriminant, roots and signs',
 'reference-functions':'Domains, equations and affine functions',differentiation:'Derivatives and compositions',
 tangents:'Equations of tangents','function-study':'Signs, variation and interpretation',
};
function topicCards(topics){
 return '<section class="skill-browser" aria-label="Choose an examination topic"><div class="section-head"><h2>Choose a topic</h2></div><div class="topic-choices exam-topic-choices">'+topics.map(t=>'<button type="button" class="topic-choice category-card" data-action="topic-open" data-topic="'+t.id+'" aria-label="Practise '+esc(t.title)+'"><div class="cat-top"><span class="cat-icon" aria-hidden="true">'+esc(t.icon)+'</span><span class="cat-title">'+esc(t.title)+'</span></div><span class="topic-description">'+esc(descriptions[t.id])+'</span><span class="cat-foot">'+(t.covered?esc(t.covered+' / '+t.questionCount+' question types attempted'):'Start a complete question')+'</span></button>').join('')+'</div></section>';
}
function support(c,bridge,now){
 const s=examCourseSummary(c,bridge,now),active=savedExamSession(c,'recommended');
 const targets=s.skills.filter(k=>k.needsPractice&&SKILL_MAP[k.skill]).slice(0,3);
 if(!active&&!s.due&&!targets.length)return '';
 return '<section class="panel targeted-practice"><h2>Practise a difficulty</h2><p class="mp-note">A short focused exercise. Stop once you can solve a fresh question without help.</p><div class="mp-actions practice-actions">'+(active?activity('Resume focused practice','recommended','primary'):s.hasPractice?activity('Start focused practice','recommended','primary'):'')+(s.due?activity('Review a previous skill','review'):'')+targets.map(t=>button(SKILL_MAP[t.skill].name,'category','secondary','data-cat="course-'+esc(t.skill)+'"')).join('')+'</div></section>';
}
export function renderCourseHome(c,bridge,topicRecord,now=Date.now()){
 const s=topicPracticeSummary(topicRecord),next=recommendedQuestion(topicRecord);
 return coursePicker(c)+'<div class="dashboard-grid"><section class="panel startpanel"><div class="hero-heading"><h1>Prepare for your exam</h1></div><p class="course-subtitle">Six topics. Complete questions. Short practice.</p><div class="start-actions">'+(next?button(s.checked?'Continue practice':'Start practice','topic-continue','primary')+button('Choose','setup')+button('Exam practice','exam-open','ghost'):button('Exam practice','exam-open','primary')+button('Choose','setup'))+'</div><p class="mp-note">Write the answer the question asks for. Review the correction, then try with less help.</p></section><section class="panel levelpanel course-progress"><div><div class="eyebrow">Your practice</div><h2>What you have worked on</h2></div><dl class="lesson-summary"><div><dt>Question types attempted</dt><dd>'+s.covered+' / 33</dd></div><div><dt>Answers checked without help</dt><dd>'+s.independent+'</dd></div><div><dt>Answers reviewed by you</dt><dd>'+s.reviewed+'</dd></div></dl><p class="muted">This records your practice, not an estimated exam grade.</p></section></div>'+topicCards(s.topics)+support(c,bridge,now);
}
const browserState={query:''};
export function bindSkillBrowser(root){
 const search=root.querySelector('#skill-search');if(!search)return;
 const groups=[...root.querySelectorAll('[data-question-group]')];
 const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function apply(){
  browserState.query=search.value;const terms=normalize(search.value).split(/\s+/).filter(Boolean);let visible=0;
  for(const group of groups){let count=0;for(const row of group.querySelectorAll('[data-question-link]')){row.hidden=!terms.every(t=>normalize(group.dataset.questionGroup+' '+row.textContent).includes(t));if(!row.hidden)count++;}group.hidden=count===0;visible+=count;}
  root.querySelector('#skill-empty').hidden=visible>0;
  root.querySelector('[data-action=clear-skill-search]').hidden=!search.value;
 }
 search.value=browserState.query;search.addEventListener('input',apply);
 root.querySelector('[data-action=clear-skill-search]').addEventListener('click',()=>{search.value='';apply();search.focus();});apply();
}
export function renderCourseSetup(c,bridge,topicRecord,now=Date.now()){
 const s=topicPracticeSummary(topicRecord);
 const questions=SCIENCES_PO_TOPICS.map(t=>{
  const paper=SCIENCES_PO_TOPIC_PAPERS.find(p=>p.topicId===t.id&&p.form==='A');
  return '<section class="exam-question-group" data-question-group="'+esc(t.title)+'"><h3>'+esc(t.title)+'</h3><div class="question-choice-list">'+paper.parts.map((p,i)=>{
   const a=topicRecord?.records?.[paper.id],b=topicRecord?.records?.[SCIENCES_PO_TOPIC_PAPERS.find(x=>x.topicId===t.id&&x.form==='B').id];
   const form=a?.results[i]&&!b?.results[i]?'B':'A';
   return '<button type="button" class="question-choice" data-question-link data-action="topic-open" data-topic="'+t.id+'" data-form="'+form+'" data-question="'+i+'"><span>'+esc(p.title)+'</span><span aria-hidden="true">→</span></button>';
  }).join('')+'</div></section>';
 }).join('');
 return '<div class="page-title"><div><h1>Choose your practice</h1></div></div>'+coursePicker(c)+'<div class="train-wrap"><section class="panel course-setup"><div class="mp-actions practice-actions">'+(recommendedQuestion(topicRecord)?button('Exam practice','exam-open')+button(s.checked?'Continue practice':'Start practice','topic-continue','primary'):button('Exam practice','exam-open','primary'))+'</div><p class="mp-note">Choose one question below. Practice A and B use different values; the exam uses a separate version.</p></section><section class="skill-browser question-browser" aria-label="Choose a complete question"><div class="skill-search"><label for="skill-search" class="visually-hidden">Find a question or topic</label><input id="skill-search" type="search" placeholder="Find a question or topic" autocomplete="off" spellcheck="false"><button type="button" class="btn ghost" data-action="clear-skill-search" hidden>Clear</button></div><div class="exam-question-groups">'+questions+'</div><p id="skill-empty" class="course-notice" role="status" hidden>No matching questions. Try a topic name.</p></section>'+support(c,bridge,now)+'</div>';
}
