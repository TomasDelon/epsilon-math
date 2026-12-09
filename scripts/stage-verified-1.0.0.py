from pathlib import Path
import hashlib,json,re,shutil
root=Path('verified')
source='33993adf7088565f92dc3794ec930dec2c5aba8f'
version='1.0.0'
out=root/'publish'
out.mkdir()
def digest(p,algorithm='sha256'):
    with p.open('rb') as f: return hashlib.file_digest(f,algorithm).hexdigest()
for platform,arch,directory in [('linux','x64','linux'),('darwin','arm64','mac')]:
    folder=root/directory
    recordfile=folder/('production-record-'+platform+'.json')
    r=json.loads(recordfile.read_text())
    assert r['version']==version and r['channel']=='stable' and r['sourceCommit']==source
    assert r['platform']==platform and r['arch']==arch and r['previousProfileMigration'] is True and r['suitesPassed']==8
    for a in r['artifacts']:
        name=a['name']
        assert re.fullmatch(r'[a-zA-Z0-9._-]+',name)
        p=folder/name
        assert p.is_file() and p.stat().st_size==a['bytes'] and digest(p)==a['sha256']
        # Mac uses the separately authenticated native DMG feed, not latest-mac.yml.
        if name.endswith(('.AppImage','.dmg','.zip')) or name=='latest-linux.yml':
            assert not (out/name).exists()
            shutil.copyfile(p,out/name)
    shutil.copyfile(recordfile,out/recordfile.name)
    if platform=='darwin':
        assert r['appleNotarized'] is False
        print('Recorded Gatekeeper:',r['gatekeeper'])
        (out/'gatekeeper-assessment.txt').write_text(r['gatekeeper'])
linux=out/'epsilon-math-1.0.0-linux-x86_64.AppImage'
mac=out/'epsilon-math-1.0.0-mac-arm64.dmg'
assert linux.is_file() and mac.is_file() and (out/'epsilon-math-1.0.0-mac-arm64.zip').is_file()
mfile=root/'mac/mac-release-record.json'
m=json.loads(mfile.read_text())
assert m['version']==version and m['asset']==mac.name and m['bundleId']=='com.tomasdelon.epsilonmath' and m['platform']=='darwin' and m['arch']=='arm64'
assert m['bytes']==mac.stat().st_size and m['sha256']==digest(mac)
shutil.copyfile(mfile,out/mfile.name)
import base64
feed=(out/'latest-linux.yml').read_text()
assert re.search(r'^version: 1\.0\.0$',feed,re.M)
assert re.search(r'^path: '+re.escape(linux.name)+r'$',feed,re.M)
sha512=base64.b64encode(bytes.fromhex(digest(linux,'sha512'))).decode()
assert re.search(r'^sha512: '+re.escape(sha512)+r'$',feed,re.M)
assert re.search(r'^\s+size: '+str(linux.stat().st_size)+r'$',feed,re.M)
(out/'SHA256SUMS').write_text(''.join(digest(p)+'  '+p.name+'\n' for p in sorted(out.iterdir()) if p.is_file()))
print('Verified',[(p.name,p.stat().st_size) for p in sorted(out.iterdir())])
