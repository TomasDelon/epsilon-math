// User-selected JSON is untrusted. Open a descriptor once, bound the actual
// bytes read, reject non-regular files (including FIFOs), and never follow a
// renderer-supplied path. Keep application-owned storage out of export targets.
import {constants,openSync,fstatSync,readSync,closeSync,realpathSync,existsSync,mkdirSync,writeFileSync,fsyncSync,renameSync,rmSync,lstatSync} from 'node:fs';
import {dirname,basename,resolve,join,sep} from 'node:path';
import {randomUUID} from 'node:crypto';
export function readBoundedText(path:string,max:number):string{
 if(!Number.isSafeInteger(max)||max<1||max>32*1024*1024)throw Error('Invalid file size limit.');
 const fd=openSync(path,constants.O_RDONLY|constants.O_NONBLOCK);
 try{
  const stat=fstatSync(fd);
  if(!stat.isFile()||stat.size>max)throw Error('Choose a regular file within the size limit.');
  const bytes=Buffer.alloc(max+1);let length=0;
  while(length<=max){
   const count=readSync(fd,bytes,length,bytes.length-length,null);
   if(!count)break;length+=count;
  }
  if(length>max)throw Error('The selected file exceeds the size limit.');
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length));
 }finally{closeSync(fd);}
}
function canonical(path:string):string{
 // Resolve the existing ancestor, including symlinked parents. A missing
 // final component is allowed for a new file.
 if(existsSync(path))return realpathSync(path);
 const parent=dirname(path);
 if(parent===path)throw Error('Could not resolve the export destination.');
 return join(canonical(parent),basename(path));
}
export function assertJsonExportPath(path:string,files:string[],directories:string[]):void{
 if(!path.toLowerCase().endsWith('.json'))throw Error('Choose a JSON filename for this export.');
 const resolved=resolve(path),actual=canonical(resolved);
 const inside=(a:string,b:string)=>a===b||a.startsWith(b+sep);
 for(const dir of directories.filter(Boolean))if(inside(actual,canonical(resolve(dir)))||inside(resolved,resolve(dir)))throw Error('Choose a folder outside the application data directory.');
 for(const file of files.filter(Boolean))if(actual===canonical(resolve(file))||resolved===resolve(file))throw Error('The application data file cannot be used as an export destination.');
 // Refuse to replace a symlink or a hardlinked file, even if its canonical
 // target is not one of our protected paths.
 try{const info=lstatSync(resolved);if(!info.isFile()||info.isSymbolicLink()||info.nlink>1)throw Error('Choose a regular, unlinked export file.');}
 catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;}
}
export function writeAtomicJson(path:string,value:unknown):void{
 mkdirSync(dirname(path),{recursive:true,mode:0o700});
 const temporary=path+'.'+randomUUID()+'.tmp';
 let fd:number|undefined;
 try{
  fd=openSync(temporary,'wx',0o600);writeFileSync(fd,JSON.stringify(value));fsyncSync(fd);
  closeSync(fd);fd=undefined;renameSync(temporary,path);
 }finally{if(fd!==undefined)closeSync(fd);rmSync(temporary,{force:true});}
}
