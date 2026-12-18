const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const js = path.join(__dirname, '../js');
function game() {
  const ctx = vm.createContext({ console, document:{}, window:{}, setTimeout(){},
    localStorage:{ getItem(){}, setItem(){} } });
  for (const file of fs.readdirSync(js).filter(x => x < '09').sort()) {
    vm.runInContext(fs.readFileSync(path.join(js, file), 'utf8'), ctx, {filename:file});
  }
  const {G,D,U} = ctx.XX;
  ctx.XX.UI = { toast(){}, renderAll(){} };
  G.init();
  return {G,D,U};
}
test('forging with too few repeated ingredients leaves every inventory entry intact', () => {
  const {G,D} = game();
  const [a,b] = Object.keys(D.OK);
  G.addItem('ore',a,1); G.addItem('ore',b,2);
  const before = {...G.bag.ore};
  const p = G.forgePreview(a,b,a,'wen');
  assert.equal(p.ok,false);
  assert.equal(p.recipeOk,true);
  assert.equal(p.shortages[0].need,2);
  assert.equal(p.shortages[0].have,1);
  assert.equal(G.forge(a,b,a,'wen'),null);
  assert.deepEqual({...G.bag.ore},before);
  assert.equal(G.stats.forges,0);
  assert.equal(G.forge(a,b,b,'wen').src,'forge');
  assert.deepEqual({...G.bag.ore},{});
  assert.equal(G.stats.forges,1);
});
test('possible grade bounds are stable and contain actual grade extremes with star bonuses', () => {
  const {G,D,U} = game();
  const a = Object.keys(D.OK)[0];
  G.rebirth.count = 7;
  G.rebirth.stars.luck = 5;
  G.addItem('ore',a,9);
  G.node = 12;
  G.recalc();
  const p = G.forgePreview(a,a,a,'wu');
  assert.equal(JSON.stringify(p),JSON.stringify(G.forgePreview(a,a,a,'wu')));
  const original = U.ri;
  U.ri = (lo,hi) => lo === -1 && hi === 1 ? -1 : original(lo,hi);
  assert.equal(G.forge(a,a,a,'wu').g,p.gradeMin);
  U.ri = (lo,hi) => lo === -1 && hi === 1 ? 1 : original(lo,hi);
  assert.equal(G.forge(a,a,a,'wu').g,p.gradeMax);
});
test('imprint preview and actual availability use identical per-slot odds', () => {
  const {G,D,U} = game();
  const a = Object.keys(D.OK)[0];
  G.addItem('ore',a,3);
  G.matAff[a] = ['cult'];
  const p = G.forgePreview(a,a,a,'wen');
  const preview = G.forgeInfusePreview(a,a,a,'wen',p).list[0];
  assert.equal(preview.type,'cult');
  assert.equal(preview.attempts,3);
  const expected = Math.min(0.78,0.26+(p.fire?0.13:0)+D.OK[a].t*0.045);
  const seen = [];
  U.chance = chance => { seen.push(chance); return false; };
  G.infuseForge({affixes:[]},[a,a,a],p);
  assert.equal(seen.length,3);
  assert(seen.every(p => p === expected));
  assert(Math.abs(1-Math.pow(1-expected,3)-preview.p) < 1e-12);
});
test('auto-pick allocates repeated materials only within available quantities', () => {
  const {G,D} = game();
  const [a,b] = Object.keys(D.OK);
  G.addItem('ore',a,2); G.addItem('ore',b,1);
  const k = G.forgeAutoPick();
  assert.deepEqual([k.k1,k.k2,k.k3].sort(),[a,a,b].sort());
  assert(G.forgePreview(k.k1,k.k2,k.k3,'wen').ok);
  assert.equal(G.forgeAvailable(a,k.k1,k.k2,k.k3),0);
  G.useItem('ore',a,1);
  assert.equal(G.forgeAutoPick().k3,null);
});
test('max-grade refinement does not spend spirit stones or ores', () => {
  const {G,D} = game();
  const ore = Object.values(D.OK)[0];
  G.addItem('ore',ore.k,3);
  G.spirit = 10_000;
  const t = {id:'max-test',el:ore.el,g:11,s:3,power:1,affixes:[]};
  G.treasures.push(t);
  G.refine(t.id);
  assert.equal(G.spirit,10_000);
  assert.equal(G.itemCount('ore',ore.k),3);
  assert.equal(t.s,3);
});
