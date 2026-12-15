import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const config=JSON.parse(await fs.readFile(path.join(root,'apps/app/tauri.conf.json'),'utf8'));
config.identifier='CaconModrinthLauncher.SignPathReview';
config.productName='Yuno Launcher Review';
config.app.windows[0].title='Yuno Launcher Review (unsigned)';
config.bundle.resources={'resources/yuno-client-support-1.0.0.jar':'resources/yuno-client-support-1.0.0.jar'};
config.bundle.licenseFile='../../docs/signing/INSTALL-NOTICE.txt';
config.bundle.targets=process.platform==='linux'?['deb','appimage']:['nsis'];
config.bundle.createUpdaterArtifacts=false;
if(process.platform==='linux')await fs.writeFile(path.join(root,'apps/app/tauri.linux.conf.json'),JSON.stringify({mainBinaryName:'YunoLauncher'},null,2)+'\n');
config.bundle.windows.nsis.compression='zlib';
await fs.writeFile(path.join(root,'apps/app/tauri.conf.json'),JSON.stringify(config,null,2)+'\n');
if(process.argv.includes('--after-frontend')){
 const credits=path.join(root,'apps/app-frontend/dist/credits');
 if(!credits.startsWith(path.join(root,'apps/app-frontend/dist')+path.sep))throw Error('Invalid output path');
 await fs.rm(credits,{recursive:true,force:true});
}
console.log('Prepared separate unsigned review build; bundled mod collection is excluded.');