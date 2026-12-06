import {SKETCH_LIMITS,decodeSketch,emptySketch,encodeSketch} from './sketch-model.mjs';
const NS='http://www.w3.org/2000/svg';
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
const svgNode=(tag,attrs={},text)=>{const el=document.createElementNS(NS,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));if(text!==undefined)el.textContent=text;return el;};
const clamp=n=>Math.max(0,Math.min(1,n));
const number=n=>Number(n.toPrecision(4)).toString().replace('-', '−');
let instance=0;

// A drawing surface only: no reference curve, symbolic evaluator or correctness
// inference is available here. The owner provides the separate manual review.
export function createSketchSurface(container,{initial='',viewport,readOnly=false,onChange=()=>{}}={}){
 if(!container)throw Error('A sketch container is required.');
 if(!viewport||!['x','y'].every(axis=>Array.isArray(viewport[axis])&&viewport[axis].length===2&&viewport[axis].every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e6)&&viewport[axis][0]<viewport[axis][1]))throw Error('A finite authored plotting window is required.');
 viewport={x:[...viewport.x],y:[...viewport.y]};
 let state=decodeSketch(initial);
 if(!state)throw Error('The saved sketch has an unsupported format. Its original data was not replaced.');
 let serialized=initial.trim()?initial:emptySketch(),disposed=false,activePointer=null,activeStroke=null,penDown=false;
 let cursor=[.5,.5],keyboardCursor=false,undoStack=[],box={width:360,height:240,left:42,top:18,plotWidth:300,plotHeight:184};
 const host=make('div','sketch-surface'),svg=svgNode('svg',{'class':'sketch-canvas',role:readOnly?'img':'application',tabindex:readOnly?'-1':'0','aria-label':readOnly?'Your original graph sketch':'Graph drawing area'});
 const grid=svgNode('g',{'class':'sketch-grid','aria-hidden':'true'}),drawing=svgNode('g',{'class':'sketch-strokes','aria-hidden':'true'}),cursorLayer=svgNode('g',{'class':'sketch-cursor','aria-hidden':'true'});
 const toolbar=make('div','sketch-toolbar'),undo=make('button','sketch-button','Undo'),clear=make('button','sketch-button','Clear'),position=make('span','sketch-position');
 const help=make('p','sketch-help','Draw with a mouse or touch. Keyboard: arrow keys move; Space raises or lowers the pen; Enter ends a stroke. Shift moves farther.');
 const status=make('p','sketch-status');status.setAttribute('role','status');status.hidden=true;
 help.id='sketch-help-'+(++instance);svg.setAttribute('aria-describedby',help.id);
 svg.setAttribute('aria-readonly',String(Boolean(readOnly)));
 if(!readOnly)svg.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown Space Enter Escape');
 undo.type=clear.type='button';undo.dataset.sketchAction='undo';clear.dataset.sketchAction='clear';
 toolbar.append(undo,clear,position);svg.append(grid,drawing,cursorLayer);host.append(svg,toolbar,help,status);container.append(host);
 host.dataset.readOnly=String(Boolean(readOnly));toolbar.hidden=help.hidden=Boolean(readOnly);
 const count=()=>state.strokes.reduce((total,stroke)=>total+stroke.length,0);
 const plot=point=>[box.left+point[0]*box.plotWidth,box.top+(1-point[1])*box.plotHeight];
 const world=point=>[viewport.x[0]+point[0]*(viewport.x[1]-viewport.x[0]),viewport.y[0]+point[1]*(viewport.y[1]-viewport.y[0])];
 function notice(text=''){status.textContent=text;status.hidden=!text;}
 function capacity(){notice('This sketch is full. Undo a stroke or clear it to keep drawing.');}
 function controls(){undo.disabled=readOnly||!undoStack.length;clear.disabled=readOnly||!state.strokes.length;}
 function paintCursor(){
  cursorLayer.replaceChildren();position.textContent='';
  if(readOnly||!keyboardCursor)return;
  const [x,y]=plot(cursor),[wx,wy]=world(cursor);
  cursorLayer.append(svgNode('path',{d:'M '+(x-7)+' '+y+' H '+(x+7)+' M '+x+' '+(y-7)+' V '+(y+7),'class':penDown?'sketch-pen-down':''}));
  position.textContent='x: '+number(wx)+', y: '+number(wy)+(penDown?' · Pen down':' · Pen up');
 }
 function paintStrokes(){
  drawing.replaceChildren();
  for(const stroke of state.strokes){
   if(stroke.length===1){const [cx,cy]=plot(stroke[0]);drawing.append(svgNode('circle',{cx,cy,r:1.8}));}
   else drawing.append(svgNode('polyline',{points:stroke.map(point=>plot(point).join(',')).join(' ')}));
  }
  paintCursor();controls();
 }
 function render(){
  if(disposed)return;
  const bounds=svg.getBoundingClientRect(),width=Math.max(220,bounds.width||360),height=Math.max(180,bounds.height||240);
  box={width,height,left:42,top:18,plotWidth:width-60,plotHeight:height-54};
  svg.setAttribute('viewBox','0 0 '+width+' '+height);grid.replaceChildren();
  for(let i=0;i<=4;i++){
   const t=i/4,[x,y]=plot([t,t]);
   grid.append(svgNode('line',{x1:x,y1:box.top,x2:x,y2:box.top+box.plotHeight}),svgNode('line',{x1:box.left,y1:y,x2:box.left+box.plotWidth,y2:y}));
   grid.append(svgNode('text',{x,y:height-15,'text-anchor':'middle'},number(viewport.x[0]+t*(viewport.x[1]-viewport.x[0]))));
   grid.append(svgNode('text',{x:box.left-8,y:y+4,'text-anchor':'end'},number(viewport.y[0]+t*(viewport.y[1]-viewport.y[0]))));
  }
  const origin=[clamp(-viewport.x[0]/(viewport.x[1]-viewport.x[0])),clamp(-viewport.y[0]/(viewport.y[1]-viewport.y[0]))],[ox,oy]=plot(origin);
  grid.append(svgNode('path',{d:'M '+box.left+' '+oy+' H '+(box.left+box.plotWidth)+' M '+ox+' '+box.top+' V '+(box.top+box.plotHeight),'class':'sketch-axes'}));
  grid.append(svgNode('text',{x:width-6,y:Math.max(14,Math.min(height-35,oy-7)),'text-anchor':'end','class':'sketch-axis-name'},'x'));
  grid.append(svgNode('text',{x:Math.min(width-20,ox+8),y:12,'class':'sketch-axis-name'},'y'));
  paintStrokes();
 }
 function commit(next){
  let encoded;try{encoded=encodeSketch(next);}catch{capacity();return false;}
  state=next;serialized=encoded;notice();paintStrokes();onChange(serialized);return true;
 }
 function remember(previous){undoStack.push(previous);if(undoStack.length>64)undoStack.shift();controls();}
 function startStroke(point){
  if(readOnly||disposed)return false;
  if(state.strokes.length>=SKETCH_LIMITS.strokes||count()>=SKETCH_LIMITS.points){capacity();return false;}
  const previous=serialized;
  if(!commit({version:1,strokes:[...state.strokes,[[...point]]]}))return false;
  remember(previous);activeStroke=state.strokes.length-1;return true;
 }
 function appendPoint(point,force=false){
  if(readOnly||disposed||activeStroke===null)return false;
  const previous=state.strokes[activeStroke].at(-1);
  if(point[0]===previous[0]&&point[1]===previous[1])return true;
  if(!force&&Math.hypot(point[0]-previous[0],point[1]-previous[1])<.003)return true;
  if(count()>=SKETCH_LIMITS.points){capacity();return false;}
  const strokes=state.strokes.slice();strokes[activeStroke]=[...strokes[activeStroke],[...point]];
  return commit({version:1,strokes});
 }
 function endStroke(){
  const pointer=activePointer;activePointer=null;activeStroke=null;penDown=false;
  if(pointer!==null)try{svg.releasePointerCapture(pointer);}catch{}
  paintCursor();
 }
 function undoStroke(){
  if(readOnly||disposed||!undoStack.length)return;
  endStroke();const previous=undoStack.pop();state=decodeSketch(previous);serialized=previous;notice('Last drawing action undone.');paintStrokes();onChange(serialized);
 }
 function clearSketch(){
  if(readOnly||disposed||!state.strokes.length)return;
  endStroke();const previous=serialized;
  if(commit({version:1,strokes:[]})){remember(previous);notice('Sketch cleared. Undo restores it.');}
 }
 function pointerPoint(event,inside=false){
  const rect=svg.getBoundingClientRect();if(!rect.width||!rect.height)return null;
  const x=((event.clientX-rect.left)*box.width/rect.width-box.left)/box.plotWidth;
  const y=1-((event.clientY-rect.top)*box.height/rect.height-box.top)/box.plotHeight;
  if(!Number.isFinite(x)||!Number.isFinite(y)||inside&&(x<0||x>1||y<0||y>1))return null;
  return [x,y].map(n=>Math.round(clamp(n)*10000)/10000);
 }
 function pointerDown(event){
  if(readOnly||disposed||event.isPrimary===false||event.button!==0||activePointer!==null)return;
  const point=pointerPoint(event,true);if(!point)return;
  event.preventDefault();endStroke();keyboardCursor=false;cursor=point;svg.focus({preventScroll:true});
  if(startStroke(point)){activePointer=event.pointerId;try{svg.setPointerCapture(event.pointerId);}catch{}}
 }
 function pointerMove(event){if(activePointer!==event.pointerId||disposed)return;event.preventDefault();const point=pointerPoint(event);if(point){cursor=point;appendPoint(point);}}
 function pointerEnd(event){if(activePointer!==event.pointerId)return;const point=event.type==='pointerup'?pointerPoint(event):null;if(point)appendPoint(point,true);endStroke();}
 function keyDown(event){
  if(readOnly||disposed)return;
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();event.stopPropagation();undoStroke();return;}
  if(event.ctrlKey||event.metaKey||event.altKey)return;
  const movements={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]};
  if(movements[event.key]){
   event.preventDefault();event.stopPropagation();keyboardCursor=true;
   const step=event.shiftKey ? 0.08 : 0.02,movement=movements[event.key];
   cursor=cursor.map((n,i)=>Math.round(clamp(n+movement[i]*step)*10000)/10000);
   if(penDown)appendPoint(cursor,true);paintCursor();return;
  }
  if(event.key===' '){
   event.preventDefault();event.stopPropagation();if(event.repeat)return;keyboardCursor=true;
   if(penDown)endStroke();else {endStroke();penDown=startStroke(cursor);paintCursor();}return;
  }
  if(event.key==='Enter'||event.key==='Escape'){event.preventDefault();event.stopPropagation();endStroke();return;}
  if(event.key==='Backspace'){event.preventDefault();event.stopPropagation();undoStroke();}
 }
 undo.addEventListener('click',undoStroke);clear.addEventListener('click',clearSketch);
 svg.addEventListener('pointerdown',pointerDown);svg.addEventListener('pointermove',pointerMove);svg.addEventListener('pointerup',pointerEnd);svg.addEventListener('pointercancel',pointerEnd);svg.addEventListener('lostpointercapture',pointerEnd);svg.addEventListener('keydown',keyDown);
 svg.addEventListener('blur',()=>{keyboardCursor=false;endStroke();paintCursor();});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(render):null;render();observer?.observe(svg);
 return {
  getValue(){return serialized;},
  focus(){if(!disposed&&!readOnly){keyboardCursor=true;svg.focus();paintCursor();}},
  dispose(){if(disposed)return;endStroke();disposed=true;observer?.disconnect();host.remove();}
 };
}
