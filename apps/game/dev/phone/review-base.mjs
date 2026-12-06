// mothership:dev-only
globalThis[Symbol.for('mothership:dev-only')]=true;
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,realpathSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {dirname,relative,resolve,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

const ASSET_PLUGINS=[
  ['apps/game/hosted/comic-assets.mjs','comicAssetsPlugin'],
  ['apps/game/hosted/build/planet-library-art.mjs','planetLibraryAssetsPlugin'],
  ['scripts/crew-drawing-art.mjs','crewDrawingAssetsPlugin'],
  ['scripts/pregame-art-release.mjs','pregameAssetsPlugin'],
];
const git=(root,...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();

function verifyTooling(root,head){
  const files=new Map(),pending=ASSET_PLUGINS.map(([path])=>path);
  while(pending.length){
    const path=pending.pop();
    if(files.has(path))continue;
    const file=resolve(root,path),bytes=readFileSync(file);
    let committed;
    try{
      committed=execFileSync('git',['-C',root,'show',head+':'+path],{stdio:['ignore','pipe','pipe']});
    }catch(error){
      throw new Error('Asset review tooling is absent from the baseline commit: '+path,{cause:error});
    }
    if(realpathSync(file)!==file||!bytes.equals(committed)){
      throw new Error('Asset review tooling differs from baseline commit: '+path);
    }
    files.set(path,{path,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length});
    if(path.endsWith('.json'))continue;
    const source=ts.createSourceFile(path,bytes.toString('utf8'),ts.ScriptTarget.Latest,true);
    const add=specifier=>{
      if(!specifier.startsWith('.'))return;
      const target=relative(root,resolve(root,dirname(path),specifier)).split(sep).join('/');
      if(target.startsWith('../')||!/[.](?:mjs|js|cjs|json)$/.test(target)){
        throw new Error('Unsupported asset-tooling import: '+path+' → '+specifier);
      }
      pending.push(target);
    };
    const visit=node=>{
      if((ts.isImportDeclaration(node)||ts.isExportDeclaration(node))&&node.moduleSpecifier&&ts.isStringLiteral(node.moduleSpecifier)){
        add(node.moduleSpecifier.text);
      }
      if(ts.isCallExpression(node)&&node.expression.kind===ts.SyntaxKind.ImportKeyword&&ts.isStringLiteral(node.arguments[0])){
        add(node.arguments[0].text);
      }
      ts.forEachChild(node,visit);
    };
    visit(source);
  }
  return [...files.values()].sort((a,b)=>a.path.localeCompare(b.path));
}

/** Pin the approved artwork worktree and its verifier's relative import graph. */
export function phoneReviewBase(candidateDirectory,artDirectory){
  if(!artDirectory)throw new Error('Set GAMEN_PHONE_ART_BASE to a separate clean worktree from fetched origin/main.');
  const candidateRoot=realpathSync(candidateDirectory),artRoot=realpathSync(artDirectory);
  if(realpathSync(git(artRoot,'rev-parse','--show-toplevel'))!==artRoot)throw new Error('Phone artwork baseline must be a worktree root');
  if(git(artRoot,'status','--porcelain','--untracked-files=all'))throw new Error('Phone artwork baseline must be clean');
  const head=git(artRoot,'rev-parse','HEAD');
  let mainHead;
  try{
    mainHead=git(candidateRoot,'rev-parse','--verify','refs/remotes/origin/main^{commit}');
    git(candidateRoot,'merge-base','--is-ancestor',head,mainHead);
  }catch{
    throw new Error('Phone artwork baseline must belong to fetched origin/main history; fetch main and create a clean worktree from it.');
  }
  return {root:artRoot,head,mainHead,sourceTreeClean:true,tooling:verifyTooling(artRoot,head)};
}

/** Load production asset plugins from the verified worktree using their native relative imports. */
export async function loadPhoneReviewAssets(candidateDirectory,artDirectory){
  const artwork=phoneReviewBase(candidateDirectory,artDirectory);
  const url=path=>pathToFileURL(resolve(artwork.root,path)).href;
  const approvedModules=new Set(artwork.tooling.map(({path})=>url(path)));
  const compiler=import.meta.resolve('typescript');
  // The candidate already installs the workspace compiler. The artwork worktree can be a plain checkout.
  const hook=registerHooks({
    resolve(specifier,context,nextResolve){
      if(!approvedModules.has(context.parentURL))return nextResolve(specifier,context);
      if(specifier==='typescript')return nextResolve(compiler,context);
      const result=nextResolve(specifier,context);
      if(result.url.startsWith('node:')||approvedModules.has(result.url))return result;
      throw new Error('Unverified import in phone artwork tooling: '+specifier);
    },
  });
  try{
    const plugins=[];
    for(const [path,factory] of ASSET_PLUGINS){
      const plugin=await import(url(path));
      plugins.push(plugin[factory](artwork.root));
    }
    return {artwork,plugins};
  }finally{
    hook.deregister();
  }
}
