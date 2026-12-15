import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const work=path.join(root,'mods/yuno-tab-badge/build/from-source'),deps=path.join(work,'deps');
const jdk=process.env.JAVA21_HOME||process.env.JAVA_HOME;
if(!jdk)throw Error('Set JAVA21_HOME to a JDK 21 installation');
const tool=name=>path.join(jdk,'bin',name+(process.platform==='win32'?'.exe':''));
function run(name,args,cwd=root){const r=spawnSync(tool(name),args,{cwd,stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)throw Error(name+' failed: '+r.status)}
async function download(url,file,hash,algorithm='sha256'){
 if(!url.startsWith('https://'))throw Error('Build inputs must use HTTPS');
 const valid=b=>createHash(algorithm).update(b).digest('hex')===hash;
 try{if(valid(await fs.readFile(file)))return file}catch{}
 const r=await fetch(url);if(!r.ok)throw Error('Download failed '+r.status+': '+url);
 const b=Buffer.from(await r.arrayBuffer());if(!valid(b))throw Error('Checksum mismatch: '+url);
 await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,b);return file;
}
const inputs=[
 ['tiny-remapper.jar','https://maven.fabricmc.net/net/fabricmc/tiny-remapper/0.11.2/tiny-remapper-0.11.2-fat.jar','0376b17b92f858956e018da672affb5485c18085db681f9547664996e82b6688'],
 ['intermediary.jar','https://maven.fabricmc.net/net/fabricmc/intermediary/1.21.4/intermediary-1.21.4-v2.jar','2ca8d753e5338f78a44379567b391978ec694c08f681880f81ce76999da8ef51'],
 ['fabric-loader.jar','https://maven.fabricmc.net/net/fabricmc/fabric-loader/0.20.1/fabric-loader-0.20.1.jar','d0c5a082e07410aaff9de7ab196aa6b4236002870f9ba3ad5c1260fcce5110ad'],
 ['sponge-mixin.jar','https://maven.fabricmc.net/net/fabricmc/sponge-mixin/0.17.5+mixin.0.8.7/sponge-mixin-0.17.5+mixin.0.8.7.jar','03f0065023bfc3045d71bfb99872451d9ad5a0800a5a0dac34ab8c7d5c134f5d']
];
await fs.mkdir(deps,{recursive:true});for(const [n,u,h]of inputs)await download(u,path.join(deps,n),h);
const manifestResponse=await fetch('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json');if(!manifestResponse.ok)throw Error('Minecraft metadata unavailable');
const manifest=await manifestResponse.json(),entry=manifest.versions.find(x=>x.id==='1.21.4');if(!entry)throw Error('Minecraft 1.21.4 metadata missing');
const version=JSON.parse(await fs.readFile(await download(entry.url,path.join(deps,'version.json'),entry.sha1,'sha1'),'utf8'));
const client=await download(version.downloads.client.url,path.join(deps,'client.jar'),version.downloads.client.sha1,'sha1');
const libraries=[];
for(const lib of version.libraries){const a=lib.downloads?.artifact;if(a&&!/natives-/.test(lib.name))libraries.push(await download(a.url,path.join(deps,'libraries',a.path),a.sha1,'sha1'))}
const mappingDir=path.join(work,'mapping');await fs.mkdir(mappingDir,{recursive:true});
run('jar',['--extract','--file',path.join(deps,'intermediary.jar'),'mappings/mappings.tiny'],mappingDir);
const mapped=path.join(work,'client-intermediary.jar');await fs.rm(mapped,{force:true});
run('java',['-Xmx2G','-jar',path.join(deps,'tiny-remapper.jar'),client,mapped,path.join(mappingDir,'mappings/mappings.tiny'),'official','intermediary','--ignoreConflicts',...libraries]);
const cp=[mapped,path.join(deps,'fabric-loader.jar'),path.join(deps,'sponge-mixin.jar'),...libraries].join(path.delimiter);
const classes=path.join(work,'classes');await fs.rm(classes,{recursive:true,force:true});await fs.mkdir(classes,{recursive:true});
async function javaFiles(dir){const result=[];for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())result.push(...await javaFiles(p));else if(p.endsWith('.java'))result.push(p)}return result.sort()}
run('javac',['-proc:none','--release','21','-encoding','UTF-8','-cp',cp,'-d',classes,...await javaFiles(path.join(root,'mods/yuno-tab-badge/src'))]);
const output=path.join(root,'apps/app/resources/yuno-client-support-1.0.0.jar');await fs.mkdir(path.dirname(output),{recursive:true});
run('jar',['--create','--file',output,'--date=2026-01-01T00:00:00Z','-C',classes,'online','-C',path.join(root,'mods/yuno-tab-badge/resources'),'.','-C',path.join(root,'mods/yuno-tab-badge'),'LICENSE']);
const checks=path.join(work,'tests');await fs.mkdir(checks,{recursive:true});
run('javac',['-proc:none','--release','21','-cp',output+path.delimiter+cp,'-d',checks,path.join(root,'mods/yuno-tab-badge/tests/MixinPackageRegression.java'),path.join(root,'mods/yuno-tab-badge/tests/BadgeHandoffRegression.java')]);
run('java',['-cp',checks+path.delimiter+output+path.delimiter+cp,'MixinPackageRegression',output]);
run('java',['-cp',checks+path.delimiter+output+path.delimiter+cp,'BadgeHandoffRegression']);
console.log('Built launcher-managed component from published Java source');