/* 观心试炼：独立练习场，复用战斗界面，不更改主线战斗平衡。 */
(function(){
var U = XX.U, D = XX.D, G = XX.G;

var ROUTE = {
  focus: { title:'专修一根', skill:[
    { n:'试锋', d:'伤害 12；守势时减弱，破绽时增强。' },
    { n:'蓄锋', d:'积一层锋意，本次受伤减半。锋意上限两层。' },
    { n:'断岳', d:'耗两层锋意；破绽时伤害约 62，其他阶段较弱。' }
  ] },
  pair: { title:'相生双根', skill:[
    { n:'引灵', d:'伤害 12，给傀儡留下引灵印。' },
    { n:'护脉', d:'恢复 8 点气血，本次攻击伤害减少约七成。' },
    { n:'共鸣', d:'消耗引灵印，造成 32 点伤害并恢复 14 点气血。' }
  ] }
};
var INTENTS = [
  { n:'守势', damage:7, desc:'傀儡会削弱直接攻击。适合蓄锋或引灵。' },
  { n:'蓄力重击', damage:26, desc:'下一击伤害 26。别硬扛：蓄锋能减半，护脉能挡更多。' },
  { n:'露出破绽', damage:9, desc:'傀儡防御放松。用断岳抓住窗口，或用共鸣边输出边回气血。' }
];

G.newRootTrial = function(){ return { best:{}, reward:null }; };
function state(){
  if (!G.rootTrial || typeof G.rootTrial !== 'object') G.rootTrial = G.newRootTrial();
  if (!G.rootTrial.best || typeof G.rootTrial.best !== 'object') G.rootTrial.best = {};
  if (G.rootTrial.reward && !Object.prototype.hasOwnProperty.call(ROUTE,G.rootTrial.reward.route)) G.rootTrial.reward = null;
  return G.rootTrial;
}
G.rootTrialRoutes = function(){
  var primary = G.mainRoot();
  return { primary:primary, partner:D.SHENG[primary], focus:ROUTE.focus, pair:ROUTE.pair,
    best:state().best, reward:state().reward };
};
G.rootTrialIntent = function(B){ return INTENTS[B.trial.turn % INTENTS.length]; };
G.canRootTrialSkill = function(B, i){
  if (!B || !B.trial || B.over || !Number.isInteger(i) || i < 0 || i > 2) return false;
  return i !== 2 || (B.trial.route === 'focus' ? B.trial.charge >= 2 : B.trial.mark);
};
G.startRootTrial = function(route){
  if (!Object.prototype.hasOwnProperty.call(ROUTE,route) || G.battle || G.secretActive) return false;
  var roots = G.rootTrialRoutes(), profile=ROUTE[route], hp=64, target=102;
  var B = G.battle = {
    cfg:{ kind:'rootTrial', onWin:function(){ G.finishRootTrial(B,true); }, onLose:function(){ G.finishRootTrial(B,false); } },
    ally:{ name:G.name||'试炼者', el:roots.primary, hp:hp, maxhp:hp, atk:12,def:0,spd:10,buff:{t:0},skills:profile.skill },
    foe:{ name:'守关木傀', el:'mu', hp:target,maxhp:target,atk:26,def:0,spd:8 },
    log:[], turn:1, over:false, win:false, auto:false, waiting:true, seq:0,
    trial:{ route:route, charge:0, mark:false, turn:0, minHp:hp, dealt:0 }
  };
  G.blog('sys','观心镜中，两种灵根打法皆可借来一试；免费练习，不消耗灵石，也不带出伤势。');
  XX.UI.openBattle();
  return true;
};
G.playRootTrialTurn = function(i){
  var B=G.battle;
  if (!G.canRootTrialSkill(B,i)) return false;
  var T=B.trial, intent=G.rootTrialIntent(B), phase=T.turn%3, hit=0, heal=0, guard=0;
  var skill=B.ally.skills[i].n;
  if (T.route === 'focus'){
    if (i===0) hit=phase===0?7:(phase===2?16:12);
    if (i===1){ T.charge=Math.min(2,T.charge+1); guard=0.55; }
    if (i===2){ T.charge=0; hit=phase===0?30:(phase===2?62:46); }
  } else {
    if (i===0){ T.mark=true; hit=12; }
    if (i===1){ guard=0.72; heal=8; }
    if (i===2){ T.mark=false; hit=32; heal=14; }
  }
  var actual=Math.min(hit,B.foe.hp);
  B.foe.hp-=actual;
  T.dealt+=actual;
  var recover=Math.min(heal,B.ally.maxhp-B.ally.hp);
  B.ally.hp+=recover;
  G.blog(actual?'dmg':'sys',skill+(actual?'：造成 '+actual+' 点伤害':'')+(recover?'，恢复 '+recover+' 点气血':''));
  if (!B.foe.hp){ G.endBattle(true); return true; }
  var incoming=Math.round(intent.damage*(1-guard));
  B.ally.hp=Math.max(0,B.ally.hp-incoming);
  T.minHp=Math.min(T.minHp,B.ally.hp);
  G.blog('bad','傀儡 · '+intent.n+'：你受到 '+incoming+' 点伤害'+(guard?'（已护住部分伤害）':'')+'。');
  if (!B.ally.hp){ G.endBattle(false); return true; }
  T.turn++;
  B.turn=T.turn+1;
  XX.UI.renderBattle();
  return true;
};
G.finishRootTrial = function(B,win){
  var T=B.trial, r=state(), previous=r.best[T.route];
  if (win && (!previous || B.turn < previous.turns || (B.turn === previous.turns && B.ally.hp > previous.hp))){
    r.best[T.route]={turns:B.turn,hp:B.ally.hp};
    G.save();
  }
  var path=ROUTE[T.route].title;
  XX.UI.modal({
    title:win?'观心试炼 · 已过':'观心试炼 · 再试一次',
    sub:path,
    body:win?
      '<p>用时 <b class="val">'+B.turn+' 回合</b> · 剩余气血 <b class="val">'+B.ally.hp+'/'+B.ally.maxhp+'</b>。</p>'+
      '<p class="sub">可以免费换另一条路线再打。正式培养奖励只能选一份，回灵根页领取。</p>':
      (T.route==='focus'?
        '<p>蓄锋能减伤。先积两层锋意，等傀儡露出破绽再用断岳，不要拿试锋硬拼。</p>':
        '<p>先引灵留印。看见蓄力重击就护脉，其他回合用共鸣回血，不要一直普攻。</p>')+
      '<p class="sub">不扣灵石，不带出伤势，可以直接再试。</p>',
    ok:'回灵根页',
    onOk:function(){ XX.UI.switchTab('roots'); }
  });
};
G.claimRootTrial = function(route){
  var r=state();
  if (!Object.prototype.hasOwnProperty.call(ROUTE,route) || r.reward || !r.best[route] || G.battle) return false;
  var p=G.rootTrialRoutes();
  if (!p.primary || (route==='pair' && !p.partner)) return false;
  r.reward={route:route,primary:p.primary,partner:route==='pair'?p.partner:null};
  if (route === 'focus') G.addPurity(p.primary,5);
  else { G.addPurity(p.primary,2); G.addPurity(p.partner,4); }
  G.log('观心试炼：你选择了 <b class="val">'+ROUTE[route].title+'</b> 的修行心得。');
  G.save();
  return true;
};
})();
