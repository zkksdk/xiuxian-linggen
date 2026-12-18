const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const dir=path.join(__dirname,'../js');
const scripts=fs.readdirSync(dir).filter(n=>n<'09').sort().map(n=>[n,fs.readFileSync(path.join(dir,n),'utf8')]);
function game(storage=new Map()){
  const timeouts=[];
  const ctx=vm.createContext({console,window:{},document:{},setTimeout(fn){timeouts.push(fn);},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
  scripts.forEach(([filename,source])=>vm.runInContext(source,ctx,{filename}));
  const {G,D}=ctx.XX, modals=[];
  ctx.XX.UI={tab:'cultivate', openBattle(){}, renderBattle(){}, closeBattle(){}, modal(o){modals.push(o);}, renderView(){},renderHUD(){}, renderAll(){},toast(){},openBranchModal(){},openTribModal(){}};
  G.init();
  return {G,D,storage,modals,finish(){while(timeouts.length)timeouts.shift()();}};
}
function at(G,D,n){
  G.node=n; G.seen.intro=1;
  for (let i=0;i<=Math.floor((n+1)/3);i++) if(D.REALMS[i] && D.REALMS[i].br)G.branch[i]=D.REALMS[i].br[0];
  for(let i=3;i<=Math.floor(n/3);i++)G.flags['trib_'+i]=1;
  G.recalc();G.syncUnlock();G.qi=G.stepCost()*2;
}
test('Opening shows roots and no recommendations for locked features',()=>{
  const {G}=game(); assert.equal(G.unlock.roots,true);
  const goals=G.goals().map(g=>g.tab);
  assert(goals.includes('roots'));
  for(const locked of ['explore','sect','forge','rebirth','array'])assert(!goals.includes(locked));
  G.stats.playTime=149.8;G.tickCultivate(.5); assert.equal(G.unlock.explore,true);
});
test('Manual breakthrough does one step without enabling automation',()=>{
  const {G,D}=game();at(G,D,0); G.auto.break=false;
  G.qi=G.stepCost()*100; G.tryBreak(); assert.equal(G.node,1); assert.equal(G.auto.break,false);
});
test('Ordinary combat blocks automatic and manual advancement',()=>{
  const {G,D,finish}=game();at(G,D,1); G.startBattle({name:'山魈',kind:'trial'});
  G.checkBreak(); G.tryBreak(); assert.equal(G.node,1);
  G.endBattle(false); G.checkBreak(); assert.equal(G.node,1);
  finish(); G.checkBreak(); assert(G.node>1);
});
test('Tribulation at Gold Core: no bypass, defeat must retry, win produces Gold Core',()=>{
  const {G,D,finish}=game();at(G,D,8);G.checkBreak();
  assert.equal(G.pendingTrib,3);
  const name=G.tribName(3);assert.equal(G.tribName(3),name);
  G.startTribulation(3);assert.equal(G.battle.cfg.name,name);
  assert.equal(G.flags.trib_3,undefined);
  G.checkBreak();assert.equal(G.node,8);
  G.endBattle(false);finish();assert.equal(G.node,7);
  assert.equal(G.flags.trib_3,undefined);
  at(G,D,8);G.checkBreak();G.startTribulation(3);G.endBattle(true);finish();
  assert.equal(G.node,9);assert.equal(G.flags.trib_3,1);assert(G.jindan>=1&&G.jindan<=9);
});
test('Interrupted tribulation reloads as a pending choice, not a dead fight',()=>{
  const {G,D,storage}=game();at(G,D,8);G.checkBreak();G.startTribulation(3);G.save();
  const resumed=game(storage);assert.equal(resumed.G.battle,null);assert.equal(resumed.G.pendingTrib,3);
  assert.equal(resumed.G.flags.trib_3,undefined);assert.equal(resumed.G.node,8);
  resumed.G.startTribulation(3);resumed.G.endBattle(true);resumed.finish();assert.equal(resumed.G.node,9);
});
test('Offline: manual mode stays manual; auto stops at a tribulation; rewards are not repeated',()=>{
  let {G,D}=game();at(G,D,0);G.auto.break=false;G.last=Date.now()-3600e3;G.settleOffline();
  assert.equal(G.node,0);assert(G.qi>0);const qi=G.qi;G.settleOffline();assert.equal(G.qi,qi);
  ({G,D}=game());at(G,D,8);G.last=Date.now()-3600e3;G.settleOffline();
  assert.equal(G.pendingTrib,3);assert.equal(G.node,8);assert.equal(G.battle,null);
  ({G,D}=game());at(G,D,2);G.rebirth.bestNode=0;G.last=Date.now()-180e3;G.settleOffline();
  assert(G.node>=3);assert.equal(G.rebirth.bestNode,G.node);assert(G.roots[G.mainRoot()]>0);
});
test('Ascension cannot hit twice, and its promised 25 points reach reincarnation',()=>{
  const {G,D,finish}=game();at(G,D,29);const pre=G.calcRebirthPoints();
  G.startAscend();G.startAscend();assert.equal(G.stats.battles,1);
  G.endBattle(true);finish();assert.equal(G.flags.ascended,1);assert([30,31].includes(G.calcRebirthPoints()-pre),'25 bonus + 5 ascension points, possibly +1 from the battle win rounding');
  const expected=G.calcRebirthPoints();G.doRebirth(true);
  assert.equal(G.rebirth.points,expected);assert.equal(G.rebirth.count,1);assert.equal(G.flags.ascended,undefined);
});
test('Rebirth preview matches inheritance and legitimate v2 saves round-trip',()=>{
  const {G,D,storage}=game();at(G,D,6);let item=G.makeTreasure({lv:0});G.addTreasure(item);
  const pv=G.rebirthPreview();assert.equal(pv.keepTreasure,1);assert.equal(pv.keepSpirit,120);
  G.save();assert.equal(G.importSnapshot({ver:2,node:999}),false);
  const exported=JSON.parse(JSON.stringify(G.serialize()));exported.name='回归测试';assert(G.importSnapshot(exported));
  assert(storage.get('xx_linggen_save_v1_before_import'));
  const loaded=game(storage).G;assert.equal(loaded.name,'回归测试');assert.equal(loaded.node,6);
  loaded.doRebirth();assert.equal(loaded.treasures.length,pv.keepTreasure);assert.equal(loaded.spirit,pv.keepSpirit);
});
test('Crafting, exploration materials, equipment and sect production progress',()=>{
  const {G,D}=game();at(G,D,8);G.spirit=1e5;
  G.doGather('r0');
  assert(Object.values(G.bag.herb).reduce((a,b)=>a+b,0)>0);
  const jun=Object.keys(G.bag.herb)[0], count=G.itemCount('herb',jun);
  const pill=G.alch({jun});assert(pill);assert.equal(G.itemCount('herb',jun),count-1);
  const ore=Object.keys(G.bag.ore)[0];G.addItem('ore',ore,5);
  const made=G.forge(ore,ore,ore,'wen');assert(G.stats.forges>0);
  const t=made && made.id?made:G.treasures[0];assert(t);G.equipTreasure(0,t.id);assert.equal(G.slots[0],t.id);
  const old=G.buildingLv('lingtian');G.upgradeBuilding('lingtian');assert.equal(G.buildingLv('lingtian'),old+1);
  assert(G.sectHerbRate()>0);
});
test('A rejected sidegrade leaves formation costs and stats unchanged',()=>{
  const {G,D}=game();at(G,D,8);G.spirit=1e5;
  G.formPreview=()=>({ok:true,score:1,lv:2,cost:300});G.builFormation('juling','zhong','jia');
  const funds=G.spirit, stats=G.stats.forms;
  G.builFormation('juling','zhong','jia');assert.equal(G.spirit,funds);assert.equal(G.stats.forms,stats);
});
test('Enemy damage and healing do not inherit player equipment affixes',()=>{
  const {G}=game();G.hasSpecial=k=>['burst','drain'].includes(k);
  const attacker={name:'妖兽',hp:50,maxhp:100,atk:10,crit:0,el:'huo'};
  const defender={name:'散修',hp:100,maxhp:100,def:0,dodge:0,el:'huo'};
  const before=attacker.hp;
  const damage=G.deal(attacker,defender,{pow:1},false);
  assert(damage>=9&&damage<=11);assert.equal(attacker.hp,before);
});
test('All nine tabs and nested panels can render an unlocked midgame profile',()=>{
  const ctx=vm.createContext({console,window:{},document:{},setTimeout(){},localStorage:{getItem(){}}});
  fs.readdirSync(dir).filter(n=>n<'10').sort().forEach(n=>vm.runInContext(fs.readFileSync(path.join(dir,n),'utf8'),ctx,{filename:n}));
  const {UI,G,D}=ctx.XX;
  G.init();at(G,D,8);G.addTreasure(G.makeTreasure({lv:2}));G.spirit=10000;G.shards=8;
  for(const tab of UI.TABS){
    for(const sub of tab.subs||[{k:'',v:'view_'+tab.k}]){
      UI.tab=tab.k;UI.sub[tab.k]=sub.k;
      assert(UI[sub.v]().includes('card'),tab.k+':'+sub.k);
    }
  }
});
test('Trial kit wins fast with two charges; a damage-only approach loses with no penalty',()=>{
  const {G}=game();G._wound=.2;const spirit=G.spirit,hp=G.heart,wins=G.stats.wins;
  assert(G.startRootTrial('focus'));assert(!G.canRootTrialSkill(G.battle,2));
  for(let i=0;i<14&&G.battle;i++)G.battleManual(0);
  assert.equal(G.battle,null);assert.equal(G.rootTrial.best.focus,undefined);
  assert.equal(G._wound,.2);assert.equal(G.spirit,spirit);assert.equal(G.heart,hp);assert.equal(G.stats.wins,wins);
  G.startRootTrial('focus');
  assert.equal(G.rootTrialIntent(G.battle).n,'守势');
  G.battleManual(1);assert.equal(G.rootTrialIntent(G.battle).n,'蓄力重击');
  G.battleManual(1);assert(G.canRootTrialSkill(G.battle,2));
  for(const action of [2,1,1,2])G.battleManual(action);
  assert.equal(G.rootTrial.best.focus.turns,6);
  assert.equal(G.rootTrial.best.focus.hp,25);
});
test('Pair kit creates a mark, reduces the big hit and heals; both routes can be recorded',()=>{
  const {G}=game();G.startRootTrial('focus');
  for(const action of [1,1,2,1,1,2])G.battleManual(action);
  assert(G.startRootTrial('pair'));
  assert.equal(G.canRootTrialSkill(G.battle,2),false);
  G.battleManual(0);assert(G.canRootTrialSkill(G.battle,2));
  let hp=G.battle.ally.hp;
  G.battleManual(1);assert(G.battle.ally.hp>hp-10);
  hp=G.battle.ally.hp;
  for(const action of [2,0,1,2,0,1,2])G.battleManual(action);
  assert.equal(G.battle,null);
  assert(G.rootTrial.best.pair.hp > G.rootTrial.best.focus.hp);
  assert(G.rootTrial.best.pair.turns > G.rootTrial.best.focus.turns);
});
test('Practice is isolated; progress survives reload and only one purity reward is issued',()=>{
  const {G,D,storage}=game();
  assert.equal(G.claimRootTrial('focus'),false);
  assert(G.startRootTrial('pair'));G.battleManual(0);G.save();
  const next=game(storage).G;
  assert.equal(next.battle,null);assert.equal(next.rootTrial.best.pair,undefined);
  next.startRootTrial('pair');
  for(const action of [0,1,2,0,1,2,0,1,2])next.battleManual(action);
  next.startRootTrial('focus');
  for(const action of [1,1,2,1,1,2])next.battleManual(action);
  const p=next.rootTrialRoutes(), roots={...next.roots};
  assert(next.claimRootTrial('pair'));
  assert.equal(next.roots[p.primary],roots[p.primary]+2);
  assert.equal(next.roots[D.SHENG[p.primary]],roots[D.SHENG[p.primary]]+4);
  assert.equal(next.claimRootTrial('focus'),false);
  const final=game(storage).G;
  assert.equal(final.rootTrial.reward.route,'pair');assert(final.rootTrial.best.focus);
  assert(final.startRootTrial('focus'));final.battleFlee();assert.equal(final.battle,null);
  final.doRebirth(true);assert.equal(final.rootTrial.reward.route,'pair');
});
