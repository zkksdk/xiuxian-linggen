const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '../js');
const gameScripts = fs.readdirSync(dir).filter(n => n < '09').sort()
  .map(n => [n,fs.readFileSync(path.join(dir,n), 'utf8')]);
const SAVE = 'xx_linggen_save_v1';

function openGame(storage = new Map(), seed = 1) {
  let rand = seed >>> 0;
  const math = Object.create(Math);
  math.random = () => ((rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0) / 0x100000000);
  class TestDate extends Date { static now(){ return 1_800_000_000_000; } }
  const context = vm.createContext({
    Date: TestDate, Math: math, console, window: {}, document: {}, setTimeout() {},
    localStorage: {
      getItem: k => storage.get(k),
      setItem: (k,v) => storage.set(k,v),
      removeItem: k => storage.delete(k)
    }
  });
  for (const [filename,source] of gameScripts) vm.runInContext(source, context, {filename});
  const {G,D} = context.XX;
  context.XX.UI = {
    tab:'cultivate', toast(){}, modal(){}, openBranchModal(){}, openTribModal(){},
    renderView(){}, renderAll(){}, openBattle(){}, renderBattle(){}, closeBattle(){}
  };
  G.init();
  return {G,D,storage};
}
const tally = map => Object.values(map).reduce((n,x) => n + x, 0);

test('Offline herbs and ore use per-minute rates, multiply by 50%, and grant whole items only', () => {
  const {G} = openGame();
  G.sectHerbRate = () => 2.5;
  G.sectOreRate = () => 1.5;
  G.last = 1_800_000_000_000 - 240_000;
  G.settleOffline();
  assert.equal(tally(G.bag.herb), 5, '2.5 per minute for 4 minutes at 50%');
  assert.equal(tally(G.bag.ore), 3, '1.5 per minute for 4 minutes at 50%');
  G.settleOffline();
  assert.equal(tally(G.bag.herb), 5, 'same offline interval cannot be claimed again');

  const fresh = openGame().G;
  fresh.sectHerbRate = fresh.sectOreRate = () => 1;
  fresh.last = 1_800_000_000_000 - 25_000;
  fresh.settleOffline();
  assert.equal(tally(fresh.bag.herb) + tally(fresh.bag.ore), 0, 'fractional offline accrual does not round up');
});

test('Older compact v2 root maps remain finite and keep progress after purity gain and reload', () => {
  const {G,storage} = openGame();
  const save = JSON.parse(JSON.stringify(G.serialize()));
  Object.assign(save, {name:'旧档保留',node:5,roots:{mu:46}});
  storage.set(SAVE,JSON.stringify(save));
  const loaded = openGame(storage).G;
  assert.equal(loaded.node,5);
  loaded.addPurity('mu',1);
  assert(loaded.save());
  const reopened = openGame(storage).G;
  assert.equal(reopened.node,5);
  assert.equal(reopened.name,'旧档保留');
  assert.equal(reopened.roots.mu,47);
  assert.equal(reopened.roots.shui,0);
});

test('Seeded early cultivation can pass its first choices and round-trip a finite save', () => {
  for (let seed = 1; seed <= 10; seed++) {
    const {G,D,storage} = openGame(new Map(),seed);
    G.seen.intro = 1;
    let lastNode=G.node;
    for (let t=0;t<360;t++) {
      if (G.pendingBranch !== null) {
        const ri=G.pendingBranch;
        G.branch[ri]=D.REALMS[ri].br[seed % D.REALMS[ri].br.length];
        G.pendingBranch=null;
        G.recalc();
      }
      G.tickCultivate(1);
      assert(G.node >= lastNode,'early stage should not regress');
      lastNode=G.node;
      assert(Number.isFinite(G.qi) && Number.isFinite(G.spirit));
      assert(D.RK.every(k=>Number.isFinite(G.roots[k])));
    }
    assert(G.node >= 2,`seed ${seed} did not advance into the exploration unlock`);
    assert(G.unlock.explore);
    assert(G.save());
    const loaded=openGame(storage,seed).G;
    assert.equal(loaded.node,G.node);
    assert.equal(loaded.qi,G.qi);
    assert.equal(loaded.mainRoot(),G.mainRoot());
  }
});
