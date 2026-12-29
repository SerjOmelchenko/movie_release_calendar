const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync,spawnSync}=require('node:child_process');
const {loadMovies,saveMovies}=require('../scripts/movie-store.js');
const temp=t=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'radar-store-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;};

test('movie store returns every movie and field unchanged, in ID order',t=>{
  const dir=temp(t);
  const movies=Array.from({length:200},(_,i)=>({id:i*7+1,title:'Zoë "'+i+'"\n\u2028',runtime:null,cast:[],countryReleases:{NL:'2026-10-01'}}));
  assert.deepEqual(loadMovies(dir),[]);
  saveMovies(dir,[...movies].reverse());
  assert.equal(fs.readdirSync(path.join(dir,'movies')).length,16);
  assert.equal(JSON.stringify(loadMovies(dir)),JSON.stringify(movies));
  saveMovies(dir,movies.slice(0,1));
  assert.deepEqual(loadMovies(dir),movies.slice(0,1));
});

test('a missing or damaged part stops the run instead of dropping its movies',t=>{
  const dir=temp(t);
  saveMovies(dir,[{id:1},{id:2}]);
  fs.writeFileSync(path.join(dir,'movies','02.json'),'[{"id":');
  assert.throws(()=>loadMovies(dir),/02\.json/);
  fs.renameSync(path.join(dir,'movies','02.json'),path.join(dir,'moved.json'));
  assert.throws(()=>loadMovies(dir),/02\.json/);
  assert.throws(()=>saveMovies(dir,[{title:'No ID'}]),/Invalid movie ID/);
});

test('file size check names files at the limit, including new ones, and ignores the rest',t=>{
  const dir=temp(t);
  fs.mkdirSync(path.join(dir,'scripts'));
  const script=path.join(dir,'scripts','check-file-sizes.js');
  fs.copyFileSync(path.join(__dirname,'..','scripts','check-file-sizes.js'),script);
  execFileSync('git',['init','-q',dir]);
  fs.writeFileSync(path.join(dir,'.gitignore'),'ignored.json\n');
  fs.writeFileSync(path.join(dir,'big.json'),Buffer.alloc(2*1024*1024));
  fs.writeFileSync(path.join(dir,'ignored.json'),Buffer.alloc(4*1024*1024));
  const run=limit=>spawnSync(process.execPath,[script,limit],{encoding:'utf8'});
  const over=run('2'),under=run('3');
  assert.equal(over.status,1);assert.match(over.stdout,/::error.*big\.json is 2\.0 MB/);assert(!over.stdout.includes('ignored.json'));
  assert.equal(under.status,0);assert.match(under.stdout,/Largest file: big\.json/);
  assert.equal(run('').status,2);
});
