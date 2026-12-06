import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import ts from 'typescript';
import {loadPhoneReviewAssets,phoneReviewBase} from '../dev/phone/review-base.mjs';

const git=(root,...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
function fixture(t){
  const directory=mkdtempSync(join(tmpdir(),'gamen-phone-review-base-')),candidate=join(directory,'candidate'),art=join(directory,'art');
  mkdirSync(candidate);
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  git(candidate,'init','-q','-b','main');
  git(candidate,'config','user.name','Review fixture');
  git(candidate,'config','user.email','review-fixture@example.invalid');
  const files={
    'apps/game/hosted/comic-assets.mjs':"export const comicAssetsPlugin = () => ({name:'comic'});\n",
    'apps/game/hosted/build/planet-library-art.mjs':"export const planetLibraryAssetsPlugin = () => ({name:'library'});\n",
    'scripts/crew-drawing-art.mjs':"export const crewDrawingAssetsPlugin = () => ({name:'crew'});\n",
    'scripts/pregame-art-release.mjs':"import {name} from './shared-verifier.mjs';\nexport const pregameAssetsPlugin = root => ({name,root});\n",
    'scripts/shared-verifier.mjs':"import ts from 'typescript';\nimport capabilities from './capabilities.json' with {type:'json'};\nexport const name = capabilities.source + ':' + ts.version;\n",
    'scripts/capabilities.json':'{"source":"approved"}\n',
  };
  for(const [path,content] of Object.entries(files)){
    const file=join(candidate,path);
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,content);
  }
  git(candidate,'add','.');
  git(candidate,'commit','-qm','Reviewed baseline');
  const head=git(candidate,'rev-parse','HEAD');
  git(candidate,'update-ref','refs/remotes/origin/main',head);
  git(candidate,'worktree','add','--detach',art,head);
  return {candidate,art,head};
}

test('phone review records the exact transitive verifier inputs from clean main',t=>{
  const f=fixture(t);
  writeFileSync(join(f.candidate,'native-under-review.mjs'),'candidate UI change');
  const base=phoneReviewBase(f.candidate,f.art);
  assert.equal(base.head,f.head);
  assert.equal(base.mainHead,f.head);
  assert.equal(base.sourceTreeClean,true);
  assert.ok(base.tooling.some(x=>x.path==='scripts/shared-verifier.mjs'));
  assert.ok(base.tooling.some(x=>x.path==='scripts/capabilities.json'));
  assert.ok(base.tooling.every(x=>x.sha256.length===64&&x.bytes>0));
});

test('phone review runs the baseline plugins and JSON despite candidate registration changes',async t=>{
  const f=fixture(t);
  for(const path of ['scripts/pregame-art-release.mjs','scripts/shared-verifier.mjs']){
    writeFileSync(join(f.candidate,path),"throw new Error('Candidate verifier executed');\n");
  }
  writeFileSync(join(f.candidate,'scripts/capabilities.json'),'{"source":"candidate"}\n');
  const {artwork,plugins}=await loadPhoneReviewAssets(f.candidate,f.art);
  assert.deepEqual(plugins.map(plugin=>plugin.name),['comic','library','crew','approved:'+ts.version]);
  assert.equal(plugins.at(-1).root,artwork.root);
  assert.ok(artwork.tooling.some(entry=>entry.path==='scripts/capabilities.json'));
});

test('a dirty artwork snapshot cannot become review authority',t=>{
  const f=fixture(t);
  writeFileSync(join(f.art,'scripts/shared-verifier.mjs'),'uncommitted');
  assert.throws(()=>phoneReviewBase(f.candidate,f.art),/baseline must be clean/);
});

test('a clean unmerged branch cannot supply the artwork baseline',t=>{
  const f=fixture(t);
  git(f.candidate,'switch','-qc','unreviewed');
  writeFileSync(join(f.candidate,'unreviewed-source.mjs'),'unreviewed');
  git(f.candidate,'add','.');
  git(f.candidate,'commit','-qm','Unmerged source');
  git(f.art,'checkout','--detach',git(f.candidate,'rev-parse','HEAD'));
  assert.throws(()=>phoneReviewBase(f.candidate,f.art),/must belong to fetched origin\/main history/);
});

for(const [path,replacement] of [
  ['scripts/shared-verifier.mjs','throw new Error("Unverified JavaScript");\n'],
  ['scripts/capabilities.json','{"source":"hidden change"}\n'],
]){
  test('hidden artwork verifier edits fail commit verification for '+path,t=>{
    const f=fixture(t);
    git(f.art,'update-index','--assume-unchanged',path);
    writeFileSync(join(f.art,path),replacement);
    assert.equal(git(f.art,'status','--porcelain'),'');
    assert.throws(()=>phoneReviewBase(f.candidate,f.art),error=>
      error.message==='Asset review tooling differs from baseline commit: '+path);
  });
}

test('an ignored relative import cannot become a baseline verifier input',t=>{
  const f=fixture(t),path='scripts/local-only.mjs';
  writeFileSync(join(f.candidate,'.gitignore'),'/'+path+'\n');
  writeFileSync(join(f.candidate,'scripts/shared-verifier.mjs'),"export {name} from './local-only.mjs';\n");
  git(f.candidate,'add','.');
  git(f.candidate,'commit','-qm','Baseline with untracked dependency');
  const head=git(f.candidate,'rev-parse','HEAD');
  git(f.candidate,'update-ref','refs/remotes/origin/main',head);
  git(f.art,'checkout','--detach',head);
  writeFileSync(join(f.art,path),"export const name = 'local';\n");
  assert.equal(git(f.art,'status','--porcelain'),'');
  assert.throws(()=>phoneReviewBase(f.candidate,f.art), /absent from the baseline commit: scripts\/local-only.mjs/);
});
