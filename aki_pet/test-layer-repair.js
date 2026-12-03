'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto');
const {install}=require('./src/aki/layer-repair'),root=path.resolve('work/layer-review/migration-tests'),old=path.resolve('work/layer-review/original-assets');
const manifest=require('./assets/layer-repair.json');
function fixture(name,custom){
 const dir=path.join(root,name),active=path.join(dir,'characters/Cyber-Aki');fs.mkdirSync(active,{recursive:true});
 const c=JSON.parse(fs.readFileSync(path.join(old,'short/character.json'),'utf8'));c.lines=['保留我的台词'];c.volume=.21;
 for(const key of Object.keys(manifest.styles.short.images))if(c[key])fs.copyFileSync(path.join(old,'short',c[key]),path.join(active,c[key]));
 fs.writeFileSync(path.join(active,'character.json'),JSON.stringify(c));
 if(custom)fs.appendFileSync(path.join(active,c.head1),'user-edit');
 const chars={dir:path.dirname(active),dirOf:()=>active,refresh:()=>{}};
 const store={data:{aki:{hairstyle:'short',speed:86},prefs:{userChoice:true}},save:()=>{}};
 return{store,chars,active,c};
}
const normal=fixture('known-original',false),original=fs.readFileSync(path.join(normal.active,'character.json'),'utf8');
const report=install(normal);assert(report.backupRoot);assert(fs.existsSync(path.join(report.backupRoot,'character.json')));
assert.equal(fs.readFileSync(path.join(normal.active,'character.json'),'utf8'),original);assert.equal(normal.store.data.aki.speed,86);
assert.equal(normal.store.data.aki.layerVersion,manifest.version);
for(const slot of ['body','head1','head2','head3','head4']){const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(normal.active,normal.c[slot]))).digest('hex');assert.equal(digest,manifest.styles.short.hashes[slot]);}
assert.equal(install(normal).backupRoot,null);
const custom=fixture('custom-art',true),customImage=fs.readFileSync(path.join(custom.active,custom.c.head1));const customReport=install(custom);
assert.equal(customReport.backupRoot,null);assert(fs.readFileSync(path.join(custom.active,custom.c.head1)).equals(customImage));assert.equal(custom.store.data.aki.layerVersion,undefined);
console.log('PASS known layers migrate with backup; settings and text preserved; migration is idempotent; custom artwork preserved');
