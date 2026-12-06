import { palette } from './models.mjs';
// Original graph-reading variants. Formula annotations are correction-only;
// the final two models are reserved for later checks in the curriculum.
export const readingModels=Object.freeze({
 'reading-affine-a':{formula:'f(x)=2x-5',viewport:{x:[-1,5],y:[-6,6]},domain:[-1,5],xTicks:[-1,0,1,2,3,4,5],yTicks:[-6,-5,-4,-2,2,4,6],evaluate:x=>2*x-5,probe:{kind:'value',x:0,value:-5}},
 'reading-quadratic-a':{formula:'f(x)=(x+2)^2-3',viewport:{x:[-5.5,1.5],y:[-4.5,6.5]},domain:[-5.5,1.5],xTicks:[-5,-4,-3,-2,-1,0,1],yTicks:[-4,-3,-2,2,4,6],evaluate:x=>(x+2)**2-3,probe:{kind:'vertex-x',x:-2,value:-3}},
 'reading-affine-b':{formula:'f(x)=-3x+7',viewport:{x:[-1,4],y:[-3,9]},domain:[-1,4],xTicks:[-1,0,1,2,3,4],yTicks:[-3,-1,1,3,5,7,9],points:[[0,7],[2,1]],evaluate:x=>-3*x+7,probe:{kind:'slope',value:-3}},
 'reading-reciprocal-a':{formula:'f(x)=\\frac1x',viewport:{x:[-0.5,5],y:[-0.25,2.25]},domain:[0.4,5],xTicks:[0,1,2,3,4,5],yTicks:[0.5,1,1.5,2],evaluate:x=>1/x,probe:{kind:'value',x:2,value:0.5}},
 'reading-root-a':{formula:'f(x)=\\sqrt{x+4}',viewport:{x:[-5,5],y:[-0.5,3.5]},domain:[-4,5],xTicks:[-4,-3,-2,0,2,4],yTicks:[1,2,3],points:[[-4,0]],evaluate:x=>Math.sqrt(x+4),probe:{kind:'value',x:-3,value:1}},
 'reading-log-a':{formula:'f(x)=\\ln x',viewport:{x:[-0.25,4.5],y:[-2.5,2]},domain:[0.08,4.5],xTicks:[0,1,2,3,4],yTicks:[-2,-1,1,2],evaluate:x=>Math.log(x),probe:{kind:'root',x:1,value:0}},
 'reading-quadratic-b':{formula:'f(x)=-2(x-3)^2+8',viewport:{x:[-0.5,6.5],y:[-2,10]},domain:[-0.5,6.5],xTicks:[0,1,2,3,4,5,6],yTicks:[-2,2,4,6,8,10],evaluate:x=>-2*(x-3)**2+8,probe:{kind:'maximum',x:3,value:8},reserved:true},
 'reading-exponential-a':{formula:'f(x)=e^{x-2}',viewport:{x:[-0.5,4],y:[-0.5,4.5]},domain:[-0.5,4],xTicks:[0,1,2,3,4],yTicks:[1,2,3,4],evaluate:x=>Math.exp(x-2),probe:{kind:'value',x:2,value:1},reserved:true},
 'sketch-affine-a':{formula:'f(x)=3x-4',viewport:{x:[-3,5],y:[-6,10]},domain:[-3,5],xTicks:[-3,-2,-1,0,1,2,3,4,5],yTicks:[-6,-4,-2,2,4,6,8,10],evaluate:x=>3*x-4,probe:{kind:'value',x:0,value:-4},sketch:true},
 'sketch-root-a':{formula:'f(x)=\\sqrt{x+2}',viewport:{x:[-3,7],y:[-1,4]},domain:[-2,7],xTicks:[-2,0,1,2,3,5,7],yTicks:[-1,1,2,3,4],points:[[-2,0]],evaluate:x=>Math.sqrt(x+2),probe:{kind:'value',x:-2,value:0},sketch:true},
 'sketch-log-a':{formula:'f(x)=\\ln(x-1)',viewport:{x:[-1,8],y:[-3,3]},domain:[1.05,8],xTicks:[-1,0,1,2,3,4,6,8],yTicks:[-3,-2,-1,1,2,3],evaluate:x=>Math.log(x-1),probe:{kind:'root',x:2,value:0},sketch:true},
 'sketch-quadratic-a':{formula:'f(x)=(x-2)^2-5',viewport:{x:[-2,6],y:[-6,12]},domain:[-2,6],xTicks:[-2,-1,0,1,2,3,4,5,6],yTicks:[-6,-5,-2,2,4,6,8,10,12],evaluate:x=>(x-2)**2-5,probe:{kind:'minimum',x:2,value:-5},sketch:true},
});
export function serializableReadingModels(){return JSON.parse(JSON.stringify(readingModels));}
export function createReadingScene(api,id,state,theme){
 const m=readingModels[id],colors=palette[theme];
 if(!m||!colors||!['question','correction'].includes(state))throw Error('Unknown graph-reading variant.');
 const {el,group,label,line,plane,plot,circle}=api;
 const [x0,x1]=m.viewport.x,[y0,y1]=m.viewport.y,b={left:48,right:392,top:24,bottom:208};
 const xu=(b.right-b.left)/(x1-x0),yu=(b.bottom-b.top)/(y1-y0),origin=[b.left-x0*xu,b.top+y1*yu],project=plane(origin,xu,yu);
 const clip='epsilon-'+id+'-'+state+'-'+theme+'-plot';
 const children=[el('defs',{},[el('clipPath',{id:clip},[el('rect',{x:b.left,y:b.top,width:b.right-b.left,height:b.bottom-b.top})])])],drawing=[];
 const grid={stroke:colors.line,'stroke-width':1,'vector-effect':'non-scaling-stroke'},axis={stroke:colors.muted,'stroke-width':1.15,'vector-effect':'non-scaling-stroke'};
 const labelStyle={fontSize:14,attrs:{color:colors.muted,fill:colors.muted,stroke:'none'}};
 const tick=v=>v===0.5?'\\frac12':v===1.5?'\\frac32':String(v);
 for(const x of m.xTicks){if(x!==0)drawing.push(line(...project([x,y0]),...project([x,y1]),grid));const [px,py]=project([x,0]);drawing.push(line(px,py-3,px,py+3,axis));children.push(label(tick(x),px+(x===0?-8:0),py+17,labelStyle));}
 for(const y of m.yTicks){drawing.push(line(...project([x0,y]),...project([x1,y]),grid));const [px,py]=project([0,y]);drawing.push(line(px-3,py,px+3,py,axis));children.push(label(tick(y),px-8,py+4,{...labelStyle,anchor:'end'}));}
 drawing.push(line(...project([x0,0]),...project([x1,0]),axis),line(...project([0,y0]),...project([0,y1]),axis));
 drawing.push(plot({fn:m.evaluate,domain:m.domain,segments:240,project,precision:3},{fill:'none',stroke:colors.text,'stroke-width':2.4,'stroke-linecap':'round','stroke-linejoin':'round','vector-effect':'non-scaling-stroke','data-role':'reading-curve'}));
 for(const [x,y] of m.points??[])drawing.push(circle(...project([x,y]),3.4,{fill:colors.accentFill,stroke:colors.text,'stroke-width':1.3,'data-role':'reading-point','data-math-x':x,'data-math-y':y}));
 children.push(label('x',b.right+10,origin[1]+4,labelStyle),label('y',origin[0],b.top-10,labelStyle));
 if(state==='correction')children.push(label(m.formula,220,235,{fontSize:15,attrs:{color:colors.text,fill:colors.text,stroke:'none'}}));
 children.splice(1,0,group(drawing,{'clip-path':'url(#'+clip+')'}));
 return {viewBox:[0,0,420,240],title:'Reading a function graph',description:'A function curve on labelled coordinate axes. Read the requested feature from the plotted curve.',attrs:{fill:'none',color:colors.text,'data-figure':id,'data-state':state,'data-theme':theme},children};
}
