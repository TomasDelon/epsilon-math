// Reusable, accessible icon controls for the existing local writing surfaces.
// Static glyphs only; no user HTML or remote icon/font dependency.
const paths=Object.freeze({
 plus:'<path d="M12 5v14M5 12h14"/>',
 trash:'<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>',
 help:'<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.8 2.8 0 0 1 5.5.7c0 1.8-2.8 2.2-2.8 4M12 17h.01"/>',
 keyboard:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 9h.01M10.3 9h.01m3.4 0h.01M17 9h.01M7 13h.01m3.3 0h.01m3.4 0h.01M17 13h.01M8 16h8"/>',
 paragraph:'<path d="M5 5h14M5 10h14M5 15h9M5 20h6"/>',
 math:'<path d="M4 5h16M4 5l7 7-7 7h16"/>'
});
export function editorIcon(name){
 const path=paths[name];if(!path)throw Error('Unknown editor icon.');
 return '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+path+'</svg>';
}
export function iconControl(el,name,label){
 if(!el)return;
 el.innerHTML=editorIcon(name);
 el.classList.add('editor-icon');
 el.setAttribute('aria-label',label);el.title=label;
 return el;
}
export function moveKeyboard(root,toolbar,selector){
 const keyboard=root?.querySelector(selector);
 if(!keyboard)return;
 iconControl(keyboard,'keyboard','Keyboard');
 if(toolbar){keyboard.classList.add('editor-keyboard');toolbar.append(keyboard);}
 return keyboard;
}
export function bindWritingHelp(details){
 details.addEventListener('focusout',event=>{
  if(event.relatedTarget&&!details.contains(event.relatedTarget))details.open=false;
 });
 details.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&details.open){
   event.preventDefault();event.stopPropagation();details.open=false;details.querySelector('summary')?.focus();
  }
 });
}
export function writingHelp(){
 const details=document.createElement('details');details.className='writing-help compact-help';
 details.innerHTML='<summary title="Writing tips" aria-label="Writing tips">'+editorIcon('help')+'</summary><div class="writing-help-content"><p><strong>Words and mathematics.</strong> Add calculations with the mathematical tool. In a calculation, use Text or <kbd>"</kbd> to switch.</p><p><strong>New line.</strong> Press <kbd>Enter</kbd>.</p><p><strong>Symbols.</strong> Open Keyboard, or type <kbd>/</kbd> for a fraction and <kbd>^</kbd> for a power.</p></div>';
 bindWritingHelp(details);return details;
}
