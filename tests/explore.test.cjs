const {test}=require('node:test'), assert=require('node:assert/strict'),
  vm=require('node:vm'), fs=require('node:fs'), path=require('node:path');
const dir=path.join(__dirname,'../js');
const scripts=fs.readdirSync(dir).filter(n=>n<'09').sort().map(n=>[n,fs.readFileSync(path.join(dir,n),'utf8')]);
function setup(){
  const queue=[], events=[], gathered=[], victories=[], toasts=[];
  const c=vm.createContext({console,window:{},document:{},setTimeout(fn){queue.push(fn);},
    localStorage:{getItem(){},setItem(){}}});
  scripts.forEach(([filename,src])=>vm.runInContext(src,c,{filename}));
  const {G,D,U}=c.XX;
  const UI=c.XX.UI={toast(v){toasts.push(v);},openBattle(){},renderBattle(){},
    closeBattle(){},renderView(){},renderHUD(){},modal(){},openEventModal(e,r,secret){events.push({e,r,secret});}};
  G.init();G.node=4;G.syncUnlock();G.recalc();G.spirit=5000;
  G.noteJourneyGather=(region)=>gathered.push(region);
  G.noteJourneyVictory=(cfg)=>victories.push(cfg);
  return {G,D,U,UI,events,gathered,victories,toasts,finish(){while(queue.length)queue.shift()();}};
}
const acts=['doExplore','doTrial','doGather'];
test('Invalid regions and locked actions do not charge or grant expedition effects',()=>{
  const {G}=setup(), funds=G.spirit;
  for(const name of acts){
    assert.equal(G[name]('not-a-region'),false);
    assert.equal(G[name]('r8'),false);
  }
  assert.equal(G.exploreInfo('not-a-region').region,null);
  assert.equal(G.exploreInfo('r8').available,false);
  G.unlock.explore=false;
  assert.equal(G.doGather('r0'),false);
  assert.equal(G.spirit,funds);assert.equal(G.stats.explores,0);assert.equal(G.stats.battles,0);
});
test('Existing battle, delayed battle settlement, pending modal, and secret each prevent spending',()=>{
  const {G,UI}=setup(), funds=G.spirit;
  for(const block of [{battle:{over:false}},{battle:{over:true}},{secretActive:true}]){
    Object.assign(G,{battle:null,secretActive:false},block);
    for(const name of acts) assert.equal(G[name]('r0'),false);
  }
  G.battle=null;G.secretActive=false;UI._modalCb={};
  for(const name of acts) assert.equal(G[name]('r0'),false);
  assert.equal(G.spirit,funds);
});
test('Gather preview is exact, grants one specified roll of each material and only then marks the journey',()=>{
  const {G,gathered}=setup(), f=G.exploreInfo('r0'), funds=G.spirit;
  G.ri=()=>2;
  const material=()=>Object.values(G.bag.herb).reduce((a,b)=>a+b,0)+Object.values(G.bag.ore).reduce((a,b)=>a+b,0);
  assert.equal(f.gatherCost,37);assert.equal(f.gatherSpirit,60);assert.equal(f.gatherNet,23);
  assert.equal(material(),0);assert(G.doGather('r0'));assert.equal(material(),4);
  assert.equal(G.spirit,funds+f.gatherNet);assert.deepEqual(gathered,['r0']);
  G.spirit=f.gatherCost-1;assert.equal(G.doGather('r0'),false);assert.equal(material(),4);
});
test('Raid forecast matches victory payout, boss names need no separator, and a loss grants no journey mark',()=>{
  const {G,U,victories,finish}=setup(); G.node=6; G.recalc();
  const f=G.exploreInfo('r0'), funds=G.spirit;
  const pick=U.pick;U.chance=(p)=>p===f.bossChance || p===1;U.pick=(xs)=>xs.includes('九尾天狐')?'九尾天狐':pick(xs);
  assert(G.doTrial('r0'));assert.equal(G.spirit,funds-f.trialCost);
  assert.equal(G.battle.cfg.name,'九尾天狐');assert.equal(G.battle.cfg.boss,true);
  assert.equal(G.battle.cfg.journeyRaid,true);
  G.endBattle(false);assert.equal(G.doTrial('r0'),false);finish();assert.equal(victories.length,0);
  assert(G.doTrial('r0'));const before=G.spirit;
  G.endBattle(true);finish();
  assert.equal(G.spirit,before+f.victorySpirit);
  assert.equal(victories.length,1);assert.equal(victories[0].region.id,'r0');
  assert(G.treasures.length>0);
});
test('Direct secret entrance charges once and cannot skip an open layer',()=>{
  const {G,U,UI,events}=setup(), f=G.exploreInfo('r0'), funds=G.spirit;
  U.chance=(p)=>p===f.secretChance;
  assert(G.doExplore('r0'));assert.equal(G.spirit,funds-f.exploreCost);
  assert.equal(G.stats.explores,1);assert.equal(G.secretStage,1);assert.equal(events.length,1);
  UI._modalCb={}; G.secretStep();assert.equal(G.secretStage,1);
  assert.equal(G.doExplore('r0'),false);assert.equal(G.spirit,funds-f.exploreCost);
});

test('Fresh early Qingyun raid is fair, retryable after loss, and replaced after victory',()=>{
  const {G,U,victories,finish}=setup();
  G.node=2; G.roots={jin:0,mu:0,shui:0,huo:0,tu:45,feng:0,lei:0,guang:0,an:0}; G.syncUnlock();G.recalc();
  const info=G.exploreInfo('r0'); assert(info.starterRaid); assert.equal(info.bossChance,0);
  assert(!G.exploreInfo('r1').starterRaid);
  let before=G.spirit;
  assert(G.doTrial('r0')); assert.equal(G.spirit,before-info.trialCost);
  assert.equal(G.battle.cfg.name,'青云守径兽'); assert.equal(G.battle.cfg.boss,false);
  G.endBattle(false);finish();assert(G.exploreInfo('r0').starterRaid); assert.equal(victories.length,0);
  G._wound=0;
  assert(G.doTrial('r0'));assert.equal(G.battle.cfg.el,'mu');
  U.rnd=(a,b)=>(a+b)/2;U.chance=()=>false;
  G.battle.ally.dodge=0;G.battle.foe.dodge=0;G.battle.ally.crit=0;G.battle.foe.crit=0;
  // Check the combat modifiers without relying on random battle rolls for completion.
  assert(G.battle.foe.maxhp<200);
  assert.equal(G.elemMult(G.battle.ally.el,G.battle.foe.el),.72);
  G.endBattle(true);finish();
  assert.equal(victories.length,1);assert(!G.exploreInfo('r0').starterRaid);
  assert.equal(G.exploreInfo('r0').bossChance,.12);
});
