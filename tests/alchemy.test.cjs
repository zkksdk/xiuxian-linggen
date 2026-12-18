const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const sourceDir=path.join(__dirname,'../js');
function game(){
  const ctx=vm.createContext({console,window:{},document:{},setTimeout(){},localStorage:{getItem(){}}});
  const files=fs.readdirSync(sourceDir).filter(n=>n<'09').sort();
  for(const name of files)vm.runInContext(fs.readFileSync(path.join(sourceDir,name),'utf8'),ctx,{filename:name});
  const {G,D,U}=ctx.XX, toasts=[];
  ctx.XX.UI={toast:(s)=>toasts.push(s)};
  G.init();
  G.bag.herb={};
  return {G,D,U,toasts};
}
function json(v){return JSON.parse(JSON.stringify(v));}
test('alchemy preview does not roll dice and crafting hits the advertised bounds',()=>{
  const {G,U}=game();
  const recipe={jun:'hh_jin3',chen:['hh_shui1',null],zuo:[null,null],shi:null};
  G.addItem('herb',recipe.jun,2);
  G.addItem('herb','hh_shui1',2);
  G.alchPower=()=>1;
  let rolls=0, end=0;
  U.rnd=(lo,hi)=>{rolls++;return end?hi:lo;};
  const p=G.alchPreview(recipe);
  assert(p.ok);
  assert.equal(p.yearMin,50);assert.equal(p.yearMax,200);
  assert(p.powerMin<p.powerMax);assert(p.qMin<p.qMax);
  assert.deepEqual(json(p),json(G.alchPreview(recipe)));
  assert.equal(rolls,0);
  const low=G.alch(recipe);end=1;
  const high=G.alch(recipe);
  assert.equal(rolls,2);
  assert.deepEqual([low.year,low.power,low.q],[p.yearMin,p.powerMin,p.qMin]);
  assert.deepEqual([high.year,high.power,high.q],[p.yearMax,p.powerMax,p.qMax]);
  assert.notEqual(low.id,high.id);
  assert.equal(G.itemCount('herb',recipe.jun),0);assert.equal(G.itemCount('herb','hh_shui1'),0);
});
test('duplicate counts, malformed slots and unknown IDs fail without a roll or spend',()=>{
  const {G,U}=game();
  const jun='hh_huo2';
  G.addItem('herb',jun,2); G.addItem('herb','hh_mu1',1);
  U.rnd=()=>{throw Error('invalid recipe must not roll');};
  const duplicate={jun,chen:[jun,'hh_mu1'],zuo:[jun]};
  const p=G.alchPreview(duplicate);
  assert.equal(p.ok,false);assert.match(p.msg,/需 3 株，现有 2 株/);
  assert.equal(G.alchRemaining(duplicate,jun),0);
  assert.equal(G.alch(duplicate),null);
  assert.equal(G.alch({jun,chen:[null,null,'hh_mu1']}),null);
  assert.equal(G.alch({jun,shi:'__proto__'}),null);
  assert.equal(G.alch({jun,chen:'hh_mu1'}),null);
  assert.equal(G.itemCount('herb',jun),2);assert.equal(G.itemCount('herb','hh_mu1'),1);
  assert.equal(G.stats.pills,0);
});
test('automatic pairing keeps chosen pill effect, never exceeds inventory and excludes hostile herbs',()=>{
  const {G}=game();
  assert.equal(G.suggestAlch(),null);
  G.addItem('herb','hh_huo1',1);G.addItem('herb','hh_mu1',3);
  G.addItem('herb','hh_shui3',1); // 水克火；保留给其余配方
  const p=G.suggestAlch('hh_huo1');
  assert.equal(p.jun,'hh_huo1');
  assert.deepEqual(json(p),{jun:'hh_huo1',chen:['hh_mu1','hh_mu1'],zuo:[null,null],shi:'hh_mu1'});
  assert.equal(G.alchRemaining(p,'hh_mu1'),0);
  assert(G.alchPreview(p).ok);
  assert.equal(G.itemCount('herb','hh_shui3'),1);
});
test('formation preview has a stable range and failed or inferior rolls are free',()=>{
  const {G,U}=game();
  const args=['juling','zhong','jia'];
  G.spirit=1e5; G.formPower=()=>1;
  const baseline=G.formPreview(...args).score;
  G.formPower=()=>1+(.87-baseline)/.6;
  const p=G.formPreview(...args);
  assert(p.ok);assert(p.canFail);assert(p.canUpgrade);assert(p.canBuild);
  let rolls=0, high=false;
  U.rnd=(lo,hi)=>{rolls++;return high?hi:lo;};
  assert.deepEqual(json(G.formPreview(...args)),json(p));
  assert.equal(rolls,0);
  const funds=G.spirit;
  G.builFormation(...args);
  assert.equal(rolls,1);assert.equal(G.spirit,funds);assert.equal(G.stats.forms,0);
  high=true;G.builFormation(...args);
  assert.equal(rolls,2);assert.equal(G.arrays.juling.lv,p.lvMax);
  assert.equal(G.spirit,funds-p.cost);assert.equal(G.stats.forms,1);
  assert.equal(G.formPreview(...args).canUpgrade,false);
  G.builFormation(...args);
  assert.equal(rolls,2);assert.equal(G.spirit,funds-p.cost);
});
