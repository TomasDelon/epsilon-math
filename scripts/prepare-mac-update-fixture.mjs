// CI-only fixture key. Its private half never leaves the runner's temp directory.
import {generateKeyPairSync} from 'node:crypto';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
const root=process.argv[2];
if(!root||process.platform!=='darwin'||process.env.CI!=='true')throw new Error('Use on an isolated macOS CI runner.');
mkdirSync(root,{recursive:true,mode:0o700});
const {privateKey,publicKey}=generateKeyPairSync('ed25519');
writeFileSync(join(root,'fixture-key.pem'),privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'});
const config={publicKey:publicKey.export({format:'der',type:'spki'}).toString('base64'),manifestURL:'http://127.0.0.1:18765/manifest.json',assetBaseURL:'http://127.0.0.1:18765/assets/',loopbackFixture:true};
writeFileSync('src/main/mac-channel.ts','export const MAC_CHANNEL = '+JSON.stringify(config,null,2)+';\n');
