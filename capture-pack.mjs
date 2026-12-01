import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const source=process.env.GAMEN_QA_SOURCE;if(!source)throw Error('Set GAMEN_QA_SOURCE to the approved GameN phone pack. Run from the directory containing the two native captures.');
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const {connect,launchBrowser,openPage}=await import(pathToFileURL(resolve(source,'design/tools/lib/chrome.mjs')));
const {PARTS}=await import(pathToFileURL(resolve(source,'design/tools/lib/phone-ui-native-parts.mjs')));
const {designAddress}=await import(pathToFileURL(resolve(source,'design/tools/phone-ui-native-compare.mjs')));
const {startServer}=await import(pathToFileURL(resolve(source,'design/tools/phone-ui-render.mjs')));
const catalog=new Map(PARTS.map(p=>[p.id,p]));
const sources=['header-match','header-pregame-final'];
const ids=new Set();
for(const source of sources)for(const {id} of JSON.parse(await readFile(source+'/captures.json','utf8')).captures)if(catalog.has(id))ids.add(id);
await mkdir('header-design-pairs',{recursive:true});
const server=await startServer(),chrome=await launchBrowser(),browser=await connect(chrome.endpoint);
const results=[];
try{
 for(const [w,h] of [[390,844],[430,932]]){
  const page=await openPage(browser,{width:w,height:h,mobile:true});
  try {
   for(const id of ids){
    const part=catalog.get(id),address=designAddress({...part,view:{size:w+'x'+h,text:1}});
    await page.goto(server.origin+address,'window.__phoneReady === true');
    await page.evaluate('document.fonts.ready.then(()=>new Promise(r=>setTimeout(r,450)))');
    const {data}=await page.send('Page.captureScreenshot',{format:'jpeg',quality:86,clip:{x:0,y:0,width:w,height:h,scale:1}});
    const file=id+'-'+w+'.jpg';await writeFile(join('header-design-pairs',file),Buffer.from(data,'base64'));
    results.push({id,width:w,height:h,file,sheet:part.sheet,address});
   }
  }finally{await page.close();}
 }
 await writeFile('header-design-pairs/design.json',JSON.stringify(results,null,2));console.log('Pack frames '+results.length);
}finally{browser.close();await chrome.close();await server.close();}
