import { EventEmitter } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, constants } from 'node:fs';
import { access, chmod, copyFile, lstat, mkdir, open, readFile, realpath, rm, rmdir, writeFile } from 'node:fs/promises';
import { dirname, basename, join } from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { MAC_CHANNEL } from './mac-channel.ts';
import { compareVersions, macAssetURL, trustedURL, verifyManifest, MAX_MANIFEST_BYTES, type MacManifest, type MacChannel } from './mac-manifest.ts';
import type { UpdateDriver } from './updates.ts';

const exec=promisify(execFile);
const STAGE_PREFIX='.epsilon-math-update-';
const TOKEN=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
interface Options {
  version:string;
  executable:string;
  resources:string;
  quit:()=>void;
  channel?:MacChannel;
}
interface Stage { root:string; candidate:string; image:string; token:string; target:string; manifest:MacManifest }
function appBundle(executable:string):string {
  const target=dirname(dirname(dirname(executable)));
  if(!target.endsWith('.app') || dirname(dirname(executable))!==join(target,'Contents')) throw new Error('Install ε-math in Applications before updating.');
  return target;
}
async function installedBundle(executable:string):Promise<string> {
  const target=appBundle(executable);
  if(target.startsWith('/Volumes/')||target.includes('/AppTranslocation/')) throw new Error('Move ε-math from the disk image to Applications and reopen it before updating.');
  const info=await lstat(target);
  if(!info.isDirectory()||info.isSymbolicLink()||info.uid!==process.getuid?.()||await realpath(target)!==target) throw new Error('Open the installed ε-math application directly.');
  try{await access(dirname(target),constants.W_OK);await access(target,constants.W_OK);}
  catch{throw new Error('ε-math cannot update this Applications folder. Install it in your own Applications folder and reopen it.');}
  return target;
}
async function hashFile(path:string):Promise<string>{
  const hash=createHash('sha256');for await(const chunk of createReadStream(path))hash.update(chunk);return hash.digest('hex');
}
async function fetchTrusted(initial:URL,channel:MacChannel,signal:AbortSignal):Promise<Response>{
  let url=trustedURL(initial,channel);
  for(let i=0;i<7;i++){
    const response=await fetch(url,{redirect:'manual',signal,headers:{'Accept-Encoding':'identity','User-Agent':'epsilon-math-mac-updater'}});
    if([301,302,303,307,308].includes(response.status)){
      const location=response.headers.get('location');await response.body?.cancel();
      if(!location)throw new Error('Update redirect has no destination.');
      url=trustedURL(new URL(location,url),channel);continue;
    }
    if(!response.ok){await response.body?.cancel();throw new Error(`The Mac update service returned HTTP ${response.status}. Try again later.`);}
    return response;
  }
  throw new Error('Too many update redirects.');
}
async function readManifest(response:Response):Promise<string>{
  if(!response.body)throw new Error('Missing update metadata.');
  const chunks:Buffer[]=[];let total=0;
  for await(const chunk of response.body as any){
    total+=chunk.length;if(total>MAX_MANIFEST_BYTES)throw new Error('Update metadata is too large.');
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}
async function plist(path:string,key:string):Promise<string>{
  return (await exec('/usr/libexec/PlistBuddy',['-c',`Print ${key}`,path],{timeout:10000})).stdout.trim();
}
async function validateBundle(path:string,m:MacManifest):Promise<void>{
  const st=await lstat(path);
  if(!st.isDirectory()||st.isSymbolicLink())throw new Error('The update contains an invalid application bundle.');
  const info=join(path,'Contents','Info.plist');
  if(await plist(info,'CFBundleIdentifier')!==m.bundleId||await plist(info,'CFBundleShortVersionString')!==m.version)throw new Error('The update bundle has the wrong identity or version.');
  const executable=await plist(info,'CFBundleExecutable');
  if(!executable||executable!==basename(executable)||executable==='.'||executable==='..')throw new Error('Invalid update executable.');
  const actual=join(path,'Contents','MacOS',executable);
  await access(actual,constants.X_OK);
  const arch=(await exec('/usr/bin/lipo',['-archs',actual],{timeout:10000})).stdout.trim().split(/\s+/);
  if(!arch.includes(m.arch))throw new Error('The update is not compatible with this Mac.');
  await exec('/usr/bin/codesign',['--verify','--deep','--strict',path],{timeout:120000});
}
async function extract(stage:Stage):Promise<void>{
  const mount=join(stage.root,'mounted');
  await mkdir(mount,{mode:0o700});
  let mounted=false;
  try{
    await exec('/usr/bin/hdiutil',['attach',stage.image,'-nobrowse','-readonly','-mountpoint',mount],{timeout:120000});mounted=true;
    const source=join(mount,'ε-math.app');
    const info=await lstat(source);
    if(!info.isDirectory()||info.isSymbolicLink())throw new Error('The disk image does not contain ε-math.');
    await exec('/usr/bin/ditto',[source,stage.candidate],{timeout:120000});
    await validateBundle(stage.candidate,stage.manifest);
  }finally{
    if(mounted)await exec('/usr/bin/hdiutil',['detach',mount],{timeout:60000});
    await rmdir(mount).catch(error=>{if(error.code!=='ENOENT')throw error;});
  }
}

export class MacUpdateDriver extends EventEmitter implements UpdateDriver{
  autoDownload=false;autoInstallOnAppQuit=false;autoRunAppAfterInstall=true;allowPrerelease=false;allowDowngrade=false;
  private channel:MacChannel;
  private manifest?:MacManifest;
  private stage?:Stage;
  private handoff=false;
  private disposed=false;
  private abort=new AbortController();
  constructor(private options:Options){super();this.channel=options.channel??MAC_CHANNEL;}
  async checkForUpdates(){
    await installedBundle(this.options.executable);
    this.manifest=undefined;
    this.emit('checking-for-update');
    const response=await fetchTrusted(new URL(this.channel.manifestURL),this.channel,AbortSignal.any([this.abort.signal,AbortSignal.timeout(30000)]));
    const m=verifyManifest(await readManifest(response),this.channel.publicKey);
    const available=compareVersions(m.version,this.options.version)>0;
    if(available)this.manifest=m;
    this.emit(available?'update-available':'update-not-available',{version:available?m.version:this.options.version});
    return {updateInfo:{version:m.version}};
  }
  async downloadUpdate():Promise<string[]>{
    const manifest=this.manifest;
    if(!manifest||compareVersions(manifest.version,this.options.version)<=0)throw new Error('Check for a newer signed update first.');
    const target=await installedBundle(this.options.executable), token=randomUUID();
    const root=join(dirname(target),STAGE_PREFIX+token);
    await mkdir(root,{mode:0o700});
    const stage:Stage={root,target,token,manifest,candidate:join(root,'candidate.app'),image:join(root,'update.dmg')};
    try{
      const response=await fetchTrusted(macAssetURL(manifest,this.channel),this.channel,AbortSignal.any([this.abort.signal,AbortSignal.timeout(600000)]));
      if(!response.body)throw new Error('The update download is empty.');
      const file=await open(stage.image,'wx',0o600);
      const hash=createHash('sha256');let received=0,last=-1;
      try{
        for await(const bytes of response.body as any){
          received+=bytes.length;
          if(received>manifest.bytes)throw new Error('The downloaded update is larger than its signed size.');
          await file.writeFile(bytes);hash.update(bytes);
          const percent=Math.floor(received*100/manifest.bytes);
          if(percent!==last){last=percent;this.emit('download-progress',{percent});}
        }
        await file.sync();
      }finally{await file.close();}
      if(received!==manifest.bytes||hash.digest('hex')!==manifest.sha256)throw new Error('The update file does not match the signed checksum.');
      if(this.disposed)throw new Error('Update cancelled.');
      await extract(stage);
      if(this.disposed)throw new Error('Update cancelled.');
      const helper=join(stage.root,'install-helper');
      await copyFile(join(this.options.resources,'mac-install-helper'),helper,constants.COPYFILE_EXCL);
      await chmod(helper,0o700);
      await writeFile(join(root,'handoff.json'),JSON.stringify({token,target,version:manifest.version}),{flag:'wx',mode:0o600});
      this.stage=stage;
      this.emit('update-downloaded',{version:manifest.version});
      return [stage.image];
    }catch(error){
      // Never recursively remove a still-mounted disk image.
      try{
        await rmdir(join(root,'mounted')).catch(error=>{if(error.code!=='ENOENT')throw error;});
        await rm(root,{recursive:true,force:true});
      }catch{/* Retain a private recovery directory if detach/cleanup failed. */}
      throw error;
    }
  }
  async quitAndInstall(){
    const stage=this.stage;
    if(!stage||this.handoff)throw new Error('No verified update is ready.');
    if(await installedBundle(this.options.executable)!==stage.target)throw new Error('The application moved after download.');
    await validateBundle(stage.candidate,stage.manifest);
    if(await hashFile(stage.image)!==stage.manifest.sha256)throw new Error('The staged update checksum changed.');
    const helper=join(stage.root,'install-helper');
    await new Promise<void>((resolve,reject)=>{
      const child=spawn(helper,[String(process.pid),stage.target,stage.candidate,stage.root,stage.token],{detached:true,stdio:['ignore','pipe','ignore']});
      let output='',settled=false;
      const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);if(error){child.kill();reject(error);}else{child.stdout?.destroy();child.unref();resolve();}};
      const timer=setTimeout(()=>finish(new Error('The Mac installation helper could not start.')),8000);
      child.on('error',finish);
      child.on('exit',()=>finish(new Error('The Mac installation helper stopped before installation.')));
      child.stdout?.on('data',data=>{output+=String(data);if(output.includes('READY\n'))finish();});
    });
    this.handoff=true;
    this.options.quit();
  }
  dispose(){
    this.disposed=true;this.abort.abort();
    if(this.stage&&!this.handoff)void rm(this.stage.root,{recursive:true,force:true}).catch(()=>{});
  }
}

// An installed new version may discard the old bundle only after its renderer
// has loaded the existing database and reached the normal learning screen.
export async function confirmMacUpdate(executable:string,version:string,args:string[]):Promise<void>{
  const arg=args.find(a=>a.startsWith('--epsilon-update-token='));
  if(!arg)return;
  const token=arg.slice('--epsilon-update-token='.length);
  if(!TOKEN.test(token))return;
  const target=appBundle(executable), root=join(dirname(target),STAGE_PREFIX+token);
  try{
    const info=await lstat(root);
    if(!info.isDirectory()||info.isSymbolicLink()||info.uid!==process.getuid?.()||(info.mode&0o077)!==0)return;
    const marker=JSON.parse(await readFile(join(root,'handoff.json'),'utf8'));
    if(marker.token!==token||marker.target!==target||marker.version!==version)return;
    // The helper writes this only after atomically exchanging both bundles.
    if((await readFile(join(root,'swapped'),'utf8')).trim()!==token)return;
    await writeFile(join(root,'boot-ok'),version,{flag:'wx',mode:0o600});
  }catch{/* Leave the rollback bundle untouched when confirmation is uncertain. */}
}
