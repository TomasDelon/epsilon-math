// Developer-only offline utility. Never commit decrypted learner comments.
import {readFileSync,statSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {createPublicKey,createHash,privateDecrypt,createDecipheriv,constants} from 'node:crypto';
const file=process.argv[2],keyPath=process.argv[3]??join(homedir(),'.config/epsilon-math-developer/feedback-rsa-v1.pem');
if(!file||process.argv.length>4)throw Error('Usage: node scripts/decrypt-feedback.mjs <encrypted-json> [private-key-path]');
if(statSync(file).size>32*1024*1024)throw Error('Report file is too large.');
const envelope=JSON.parse(readFileSync(file,'utf8'));
if(envelope.format!=='epsilon-math-feedback-encrypted-v1'||envelope.algorithm!=='RSA-OAEP-SHA256+AES-256-GCM')throw Error('Unsupported encrypted feedback format.');
const privateKey=readFileSync(keyPath),pub=createPublicKey(privateKey).export({type:'spki',format:'pem'});
const id=createHash('sha256').update(pub).digest('hex').slice(0,16);
if(envelope.keyId!==id)throw Error('This feedback was encrypted for a different developer key.');
const key=privateDecrypt({key:privateKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},Buffer.from(envelope.wrappedKey,'base64'));
try{
 const decipher=createDecipheriv('aes-256-gcm',key,Buffer.from(envelope.nonce,'base64'));
 decipher.setAAD(Buffer.from('epsilon-math-feedback-v1:'+id));
 decipher.setAuthTag(Buffer.from(envelope.tag,'base64'));
 const clear=Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext,'base64')),decipher.final()]);
 const decoded=JSON.parse(clear.toString('utf8'));
 if(decoded.format!=='epsilon-math-feedback-v1'||!Array.isArray(decoded.reports))throw Error('Unsupported report payload.');
 process.stdout.write(JSON.stringify(decoded,null,2)+'\n');
}finally{key.fill(0);privateKey.fill(0);}
