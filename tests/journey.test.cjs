const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const dir = path.join(__dirname, '../js');
const files = fs.readdirSync(dir).filter(f=>f<'09').sort();
function game(store = new Map()){
  const frame = vm.createContext({console, window:{}, document:{}, setTimeout:fn=>fn(), localStorage:{
    getItem:k=>store.get(k), setItem:(k,v)=>store.set(k,v), removeItem:k=>store.delete(k)
  }});
  for(const f of files) vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),frame,{filename:f});
  const {G,D,U}=frame.XX;
  frame.XX.UI={openBattle(){},renderBattle(){},closeBattle(){},renderView(){},renderHUD(){},renderAll(){},modal(){},toast(){}};
  G.init();
  return {G,D,U,store};
}
function winTrial(G, route='focus'){
  assert(G.startRootTrial(route));
  for(const action of (route==='focus'?[1,1,2,1,1,2]:[0,1,2,0,1,2,0,1,2])) G.battleManual(action);
  assert.equal(G.battle,null);
}
const raid = (D)=>({kind:'explore',journeyRaid:true,region:D.REGIONS.find(r=>r.id==='r0')});

test('初入青云 credits a real trial, a successful gather, and a marked r0 raid victory',()=>{
  const {G,D}=game();
  assert.equal(G.journeyStatus().done,0);
  assert.equal(G.claimJourney(),false);
  G.rootTrial.best.focus={turns:0,hp:64};
  assert.equal(G.journeyStatus().done,0);
  delete G.rootTrial.best.focus;
  winTrial(G);
  assert.equal(G.journeyStatus().done,1);
  assert.equal(G.noteJourneyGather('r1'),false);
  assert.equal(G.noteJourneyVictory({...raid(D),journeyRaid:false}),false);
  assert.equal(G.noteJourneyVictory({...raid(D),region:{id:'r1'}}),false);
  assert.equal(G.noteJourneyVictory({...raid(D),kind:'tribulation'}),false);
  assert.equal(G.noteJourneyGather('r0'),true);
  assert.equal(G.noteJourneyGather('r0'),false);
  assert.equal(G.journeyStatus().done,2);
  assert.equal(G.noteJourneyVictory(raid(D)),true);
  assert.equal(G.journeyStatus().canClaim,true);
  assert.equal(G.journeyStatus().next,null);
});

test('reward granted once, with legacy trial completion and same-save reload',()=>{
  const {G, D, store}=game();
  G.rootTrial.best.pair={turns:9,hp:62};
  G.node=9;
  const old=G.serialize();
  delete old.journey;
  store.set('xx_linggen_save_v1',JSON.stringify(old));
  const saved=game(store).G;
  assert.equal(saved.journeyStatus().done,1);
  saved.noteJourneyGather('r0');
  saved.noteJourneyVictory(raid(D));
  const loaded=game(store).G;
  assert.equal(loaded.journeyStatus().done,3);
  assert.equal(loaded.journeyStatus().canClaim,true);
  const before = [loaded.spirit,loaded.shards];
  assert.equal(loaded.claimJourney(),true);
  assert.equal(loaded.spirit-before[0],120);
  assert.equal(loaded.shards-before[1],1);
  assert.equal(loaded.claimJourney(),false);
  const again=game(store).G;
  assert.equal(again.journeyStatus().claimed,true);
  assert.equal(again.claimJourney(),false);
  assert.equal(again.spirit-before[0],120);
  assert.equal(again.shards-before[1],1);
});

test('failed or unrelated battle is not credited; real r0 gather and raid share the actual UI flow',()=>{
  const {G,U}=game();
  G.node=2;G.syncUnlock();G.recalc();
  G.spirit=0;
  G.doGather('r0');
  assert.equal(G.journeyStatus().steps[1].done,false);
  G.spirit=200;
  G.doGather('r0');
  assert.equal(G.journeyStatus().steps[1].done,true);
  U.chance=()=>false;
  G.doTrial('r0');
  assert.equal(G.battle.cfg.journeyRaid,true);
  G.endBattle(false);
  assert.equal(G.journeyStatus().steps[2].done,false);
  G.doTrial('r0'); G.endBattle(true);
  assert.equal(G.journeyStatus().steps[2].done,true);
});

test('claimed journey remains complete through reincarnation but a new save can do it again',()=>{
  const {G,D}=game();
  winTrial(G,'pair');
  G.noteJourneyGather('r0'); G.noteJourneyVictory(raid(D));
  assert.equal(G.claimJourney(),true);
  G.doRebirth(true);
  assert.equal(G.journeyStatus().claimed,true);
  assert.equal(G.journeyStatus().done,3);
  assert.equal(G.claimJourney(),false);
  G.newGame(false);
  assert.equal(G.journeyStatus().claimed,false);
  assert.equal(G.journeyStatus().done,0);
});
