const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

function harness(roll = 0.95) {
  const math = Object.create(Math);
  math.random = () => roll;
  const record = { redraws:0, won:[] };
  const G = { hasSpecial:()=>false, hasOrigin:()=>false, stats:{ wins:0 } };
  const B = G.battle = {
    cfg:{ kind:'test', onWin:()=>record.won.push(true) },
    ally:{ skills:[{n:'普攻',cur:0,cd:0},{n:'术法',cur:0,cd:3,pow:3}], hp:100, maxhp:100, spd:10, buff:{t:0}, rage:0 },
    foe:{ name:'木傀', hp:100, maxhp:100, spd:8, atk:20 },
    log:[], seq:0, turn:0, timer:0, waiting:false, auto:false
  };
  const ctx = vm.createContext({
    Math:math, setTimeout:fn=>fn(),
    XX:{ G, D:{}, U:{fmt:String,clamp:(val,lo,hi)=>Math.max(lo,Math.min(hi,val))},
      UI:{ renderBattle(){record.redraws++;}, closeBattle(){}, toast(){} } }
  });
  vm.runInContext(readFileSync(join(__dirname,'../js/07-combat.js'),'utf8'),ctx);
  G.battle = B;
  G.deal = (attacker, defender) => { defender.hp -= 1; return 1; };
  return {G,B,record};
}

test('manual input waits for player turn and never reduces cooldown while thinking', () => {
  const {G,B,record} = harness();
  G.battleManual(1);
  assert.equal(B.foe.hp,100);
  G.battleTick(1);
  assert.equal(G.canBattleSkill(B,1),true);
  G.battleManual(1);
  assert.equal(B.ally.skills[1].cur,3);
  G.battleManual(0);
  assert.equal(B.foe.hp,99);
  G.battleTick(1);
  assert.equal(B.ally.skills[1].cur,2);
  G.battleTick(1);
  const redraws = record.redraws;
  for(let i=0;i<50;i++) G.battleTick(1);
  assert.equal(B.ally.skills[1].cur,2);
  assert.equal(B.actor,'ally');
  assert.equal(record.redraws,redraws);
  assert.equal(G.canBattleSkill(B,1),false);
  G.battleManual(1);
  assert.equal(B.waiting,true);
  G.battleManual(0); G.battleTick(1); G.battleTick(1);
  assert.equal(G.canBattleSkill(B,1),true);
});

test('automatic cadence resolves the same cooling slots, including stun', () => {
  const {G,B} = harness();
  B.auto=true;
  G.battleTick(1);
  assert.equal(B.ally.skills[1].cur,3);
  assert.equal(G.canBattleSkill(B,0),false);
  B.foe.stun=1;
  G.battleTick(1);
  assert.equal(B.ally.hp,100);
  assert.equal(B.ally.skills[1].cur,2);
  G.battleTick(1);
  assert.equal(B.ally.skills[1].cur,1);
  G.battleTick(1);
  assert.equal(B.ally.skills[1].cur,0);
});

test('leaving manual selection for auto resolves exactly one action', () => {
  const {G,B} = harness();
  G.battleTick(1);
  assert.equal(B.waiting,true);
  G.battleToggleAuto();
  assert.equal(B.waiting,false);
  G.battleManual(1);
  assert.equal(B.foe.hp,100);
  G.battleTick(1);
  assert.equal(B.foe.hp,99);
  assert.equal(B.actor,'foe');
});

test('failed retreat leaves the player prompt and resolves an enemy action', () => {
  const {G,B} = harness();
  G.battleTick(1);
  G.battleFlee();
  assert.equal(B.waiting,false);
  assert.equal(B.actor,'foe');
  G.battleTick(1);
  assert.equal(B.ally.hp,99);
  assert.equal(B.actor,'ally');
});

test('thorn reflection ends combat when it deals the killing blow', () => {
  const {G,B,record} = harness();
  B.actor='foe';
  B.foe.hp=4;
  G.hasSpecial=k=>k==='thorn';
  G.battleTick(1);
  assert.deepEqual(record.won,[true]);
  assert.equal(G.battle,null);
});
