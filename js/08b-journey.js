/* 初入青云：用实际战绩串起开荒三步，同一存档只发一次奖励。 */
(function(){
var G = XX.G;
var REGION = 'r0';
var SPIRIT = 120, SHARDS = 1;

function state(){
  if (!G.journey || typeof G.journey !== 'object' || Array.isArray(G.journey)){
    G.journey={gathered:false,defeated:false,claimed:false};
  }
  return G.journey;
}

function clearedRootTrial(){
  // 旧版已经记录的真实通关仍然算数，不要求再打一次。
  var best = G.rootTrial && G.rootTrial.best;
  return !!best && ['focus','pair'].some(function(route){
    var r = best[route];
    return !!r && Number.isFinite(r.turns) && r.turns > 0;
  });
}

G.journeyStatus = function(){
  var progress=state(), claimed=progress.claimed === true;
  var steps=[
    { id:'rootTrial', title:'通过观心试炼', detail:'到灵根页，用专修或双根任一路线击败木傀。', tab:'roots', done:claimed || clearedRootTrial() },
    { id:'gather', title:'采集青云灵材', detail:'探索解锁后，在青云山麓成功采集一次。', tab:'explore', done:claimed || progress.gathered === true },
    { id:'victory', title:'胜一场青云讨伐', detail:'到青云山麓点「讨伐」，击败妖兽。战败或遁走不计。', tab:'explore', done:claimed || progress.defeated === true }
  ];
  var done=steps.filter(function(s){return s.done;}).length;
  return { steps:steps, done:done, total:steps.length, next:steps.find(function(s){return !s.done;})||null,
    canClaim:!claimed && done===steps.length, claimed:claimed, reward:{spirit:SPIRIT,shards:SHARDS} };
};

function mark(key){
  var progress=state();
  if (progress.claimed === true || progress[key] === true) return false;
  progress[key]=true;
  G.save();
  return true;
}

// 仅由采集实际结算与讨伐胜利结算调用，不可由浏览标签页触发。
G.noteJourneyGather = function(regionId){
  return regionId===REGION && mark('gathered');
};
G.noteJourneyVictory = function(cfg){
  return !!cfg && cfg.kind==='explore' && cfg.journeyRaid===true &&
    !!cfg.region && cfg.region.id===REGION && mark('defeated');
};

G.claimJourney = function(){
  if (G.battle || G.secretActive || !G.journeyStatus().canClaim) return false;
  var progress=state();
  // 标记与收益写入同一份存档，先标记可防止重复点击结算。
  progress.claimed=true;
  G.addSpirit(SPIRIT);
  G.addTechShard(SHARDS);
  G.log('初入青云：三步历练已毕，收入 <b class="val">灵石 ×'+SPIRIT+'</b> 与 <b class="val">功法碎片 ×'+SHARDS+'</b>。');
  G.save();
  return true;
};
})();
