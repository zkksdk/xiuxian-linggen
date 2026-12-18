/* ===========================================================
   05-alchemy.js  —  炼丹（君臣佐使）/ 阵法（奇门遁甲）
   =========================================================== */
(function(){
var U = XX.U, D = XX.D, G = XX.G;

/* =====================  炼丹  ===================== */
D.PILL_QNAME = ['','下品','中品','上品','极品','完美'];

/* 丹药槽位：君 ×1 / 臣 ×2 / 佐 ×2 / 使 ×1 */
function herb(k){
  return typeof k === 'string' && Object.prototype.hasOwnProperty.call(D.HK,k) ? D.HK[k] : null;
}
function relation(h,jun){
  return D.rel(h.el,jun.el);
}
function inventory(k){
  var n = G.itemCount('herb',k);
  return Number.isFinite(n) ? Math.max(0,Math.floor(n)) : 0;
}
G.alchRemaining = function(comp,key){
  if (!herb(key)) return 0;
  comp = comp || {};
  var used = [comp.jun,comp.shi].concat(comp.chen||[],comp.zuo||[])
    .filter(function(k){ return k === key; }).length;
  return Math.max(0,inventory(key)-used);
};
G.suggestAlch = function(preferredJun){
  var stock = Object.create(null);
  var ordered = D.HERBS.filter(function(h){ return (stock[h.k]=inventory(h.k))>0; })
    .sort(function(a,b){ return b.t - a.t || a.k.localeCompare(b.k); });
  if (!ordered.length) return null;
  var jun = herb(preferredJun);
  if (!jun || stock[jun.k]<=0) jun = ordered[0];
  stock[jun.k]--;
  var supports = ordered.map(function(h){
    var r=relation(h,jun);
    return {h:h, rank:r==='sheng'||r==='bei'?2:r==='same'?1:0};
  }).filter(function(s){ return s.rank>0; }).sort(function(a,b){
    return b.rank-a.rank || a.h.t-b.h.t || a.h.k.localeCompare(b.h.k);
  });
  function take(){
    var s=supports.find(function(s){return stock[s.h.k]>0;});
    if (!s) return null;
    stock[s.h.k]--;
    return s.h.k;
  }
  // 强配伍优先放臣，其次使，最后佐；同增益优先消耗低阶辅药。
  var chen=[take(),take()], shi=take(), zuo=[take(),take()];
  return {jun:jun.k,chen:chen,zuo:zuo,shi:shi};
};
function quality(score){
  return score>=7.4?5:score>=5.0?4:score>=3.2?3:score>=1.6?2:1;
}
function outcome(ctx,year){
  var score=(ctx.jun.t-1)*2 + Math.min(year,200)/60 +
    (ctx.mul-1)*2.2 + (ctx.mastery-1)*2;
  return {score:score,q:quality(score),power:(ctx.jun.t*3+year/22)*ctx.mul*ctx.mastery};
}
function alchModel(comp){
  var ctx={ok:false,power:0,q:1,kind:null,el:null,year:0,needs:[],steps:[],msg:''};
  if (!comp || !comp.jun){ctx.msg='尚无君药——君臣佐使，君为药主';return ctx;}
  if ((comp.chen!=null && (!Array.isArray(comp.chen)||comp.chen.length>2)) ||
      (comp.zuo!=null && (!Array.isArray(comp.zuo)||comp.zuo.length>2))){
    ctx.msg='配方无效：臣药和佐药各最多两味';return ctx;
  }
  var slots=[comp.jun].concat(comp.chen||[],comp.zuo||[],[comp.shi])
    .filter(function(k){return k!==null && k!==undefined;});
  var need=Object.create(null);
  for(var i=0;i<slots.length;i++){
    if(!herb(slots[i])){ctx.msg='配方含未知灵草，请清空后重新配伍';return ctx;}
    need[slots[i]]=(need[slots[i]]||0)+1;
  }
  ctx.needs=Object.keys(need).map(function(k){
    return {key:k,name:herb(k).n,count:need[k],have:inventory(k)};
  });
  var lacks=ctx.needs.filter(function(n){return n.count>n.have;});
  if(lacks.length){
    ctx.msg='灵草不足：'+lacks.map(function(n){return n.name+'（需 '+n.count+' 株，现有 '+n.have+' 株）';}).join('、');
    return ctx;
  }

  var jun=ctx.jun=herb(comp.jun);
  ctx.kind=jun.pill;ctx.el=jun.el;ctx.yearMin=jun.y[0];ctx.yearMax=jun.y[1];
  ctx.mastery=G.alchPower();
  function aux(keys,role,same,sheng,ke,neutral){
    var acc=0;
    keys.filter(function(k){return k!==null && k!==undefined;}).forEach(function(k){
      var h=herb(k), r=relation(h,jun);
      var add=r==='same'?same:r==='sheng'||r==='bei'?sheng:r==='ke'||r==='beke'?ke:neutral;
      acc+=add;
      ctx.steps.push(role+' '+h.n+'（'+D.relName[r]+'）'+(add>0?'增益':'减损')+' '+Math.abs(Math.round(add*100))+'%');
    });
    return acc;
  }
  var cm=aux(comp.chen||[],'臣药',.28,.38,-.32,.06);
  var zm=aux(comp.zuo||[],'佐药',.18,.24,-.18,.05);
  var sm=comp.shi ? aux([comp.shi],'使药',.22,.30,-.20,.05):0;
  if(!comp.shi)ctx.steps.push('无使药引经，不计使药加成。');
  ctx.mul=Math.max(.2,(1+cm)*(1+zm*.7)*(1+sm));
  ctx.ok=true;
  return ctx;
}
function describe(ctx,actualYear){
  return '君药 <b class="val">'+ctx.jun.n+'</b>（'+D.ROOT[ctx.jun.el].n+'·'+ctx.jun.t+'阶·'+
    (actualYear===undefined ? ctx.yearMin+'–'+ctx.yearMax+'年，开炉时确定' : actualYear+'年')+
    '）定其性为「'+D.PILLS[ctx.kind].n+'」';
}
G.alchPreview = function(comp){
  var pv=alchModel(comp);
  if(!pv.ok)return pv;
  var low=outcome(pv,pv.yearMin),high=outcome(pv,pv.yearMax);
  pv.year=(pv.yearMin+pv.yearMax)/2;
  var mid=outcome(pv,pv.year);
  pv.q=mid.q;pv.power=mid.power;pv.score=mid.score;
  pv.powerMin=low.power;pv.powerMax=high.power;pv.qMin=low.q;pv.qMax=high.q;
  pv.steps.unshift(describe(pv));
  return pv;
};
G.alch = function(comp){
  var pv=alchModel(comp);
  if(!pv.ok){XX.UI.toast(pv.msg);return null;}
  var year=Math.round(U.rnd(pv.yearMin,pv.yearMax));
  var result=outcome(pv,year);
  pv.needs.forEach(function(n){ G.useItem('herb',n.key,n.count); });
  pv.steps.unshift(describe(pv,year));
  pv.year=year;pv.q=result.q;pv.power=result.power;pv.score=result.score;
  G.stats.pills++;
  var pill = {
    id:'Pcraft'+(G.seq++),
    name:D.PILL_QNAME[pv.q]+D.PILLS[pv.kind].n,
    kind:pv.kind,q:pv.q,power:pv.power,el:pv.el,year:pv.year
  };
  G.customPills.push(pill);
  G.log('炼成 <b class="val">'+pill.name+'</b>（药力 '+pv.power.toFixed(2)+'）');
  XX.UI && XX.UI.alchResult && XX.UI.alchResult(pill,pv);
  return pill;
};

/* 服用成品丹 */
G.usePill = function(pillId, arg){
  var idx = -1;
  for (var i=0;i<G.customPills.length;i++) if (G.customPills[i].id === pillId) idx = i;
  if (idx < 0) return;
  var p = G.customPills[idx];
  var q = p.q;
  var msg = '';
  if (p.kind === 'qi'){
    var amt = G.stepCost() * (0.10 + 0.08*q);
    G.qi += amt;
    msg = '修为 +<b class="val">'+U.fmt(amt)+'</b>（约当层 '+Math.round((0.10+0.08*q)*100)+'%）';
  } else if (p.kind === 'break'){
    G.addBuff('atk', 0.10*q, 420, '破障丹'); G.addBuff('def', 0.10*q, 420, '破障丹');
    G.flags.pillBreak = 1;
    msg = '药力灌体，战力大涨（攻防 +'+Math.round(10*q)+'%，7分钟）';
  } else if (p.kind === 'heal'){
    G.heart = Math.min(G.maxHeart(), G.heart + 10*q);
    G._wound = 0;
    msg = '道心 +'+ (10*q) +'，伤势尽复';
  } else if (p.kind === 'wash'){
    var target = arg;
    if (!target){
      XX.UI.askRoot('洗灵丹 · 请选择要洗涤的灵根', function(k){ G.usePill(pillId, k); },
        function(){ XX.UI.toast('未选择灵根，丹药未服下'); });
      return;
    }
    G.addPurity(target, -(3 + 2.5*q));
    msg = D.ROOT[target].n + '灵根纯度下降 ' + (3+2.5*q).toFixed(1);
  } else if (p.kind === 'body'){
    G.hpPermanent += 0.015*q; G.atkPermanent += 0.008*q;
    msg = '根基永久提升：气血 +'+Math.round(1.5*q)+'%，攻击 +'+(0.8*q).toFixed(1)+'%';
  } else if (p.kind === 'cult'){
    G.addBuff('cult', 0.30*q, 300, '悟道丹');
    msg = '修炼速度 +'+Math.round(30*q)+'%（5分钟）';
  }
  G.customPills.splice(idx,1);
  G.recalc();
  G.log('服下 <b class="val">'+p.name+'</b>：'+msg);
  XX.UI.toast(msg.replace(/<[^>]+>/g,''));
  if (XX.UI.afterUsePill) XX.UI.afterUsePill();     // 刷新界面并关掉已失效的详情弹窗
};

/* 服用预设丹（事件掉落） */
G.usePresetPill = function(key, n){
  n = n||1;
  var p = D.PILL_PRESET[key]; if (!p) return;
  if (!G.useItem('pill', key, n)) return;
  var msg = '';
  if (p.kind === 'qi'){ var amt = G.stepCost()*0.16*n; G.qi += amt; msg = '修为 +'+U.fmt(amt); }
  else if (p.kind === 'break'){ G.addBuff('atk',0.08*n,300,'破障丹'); msg='战力小涨'; }
  else if (p.kind === 'heal'){ G.heart = Math.min(G.maxHeart(), G.heart+6*n); msg='道心 +'+(6*n); }
  else if (p.kind === 'body'){ G.hpPermanent += 0.008*n; msg='气血永久 +'+(0.8*n).toFixed(1)+'%'; }
  else if (p.kind === 'cult'){ G.addBuff('cult',0.25*n,240,'悟道丹'); msg='修炼 +'+Math.round(25*n)+'%（4分钟）'; }
  else if (p.kind === 'wash'){ var t = G.mainRoot(); G.addPurity(t, -2*n); msg = D.ROOT[t].n+'灵根 -'+(2*n); }
  G.recalc();
  G.log('服下 '+p.n+'：'+msg);
  XX.UI.toast(msg);
  if (XX.UI.afterUsePill) XX.UI.afterUsePill();
};

/* =====================  阵法  ===================== */
D.MEN8 = [
  {k:'xiu', n:'休门', el:'shui', desc:'休养生息，增益修炼'},
  {k:'sheng',n:'生门', el:'mu',  desc:'生机勃发，增益产出'},
  {k:'shang',n:'伤门', el:'jin', desc:'杀伐之门，增益攻击'},
  {k:'du',  n:'杜门', el:'tu',   desc:'闭藏固守，增益防御'},
  {k:'jing',n:'景门', el:'huo',  desc:'光明之象，增益机缘'},
  {k:'si',  n:'死门', el:'an',   desc:'绝灭之门，威能极强亦是极险'},
  {k:'jing2',n:'惊门',el:'lei',  desc:'惊变之象，暴击大涨'},
  {k:'kai', n:'开门', el:'guang',desc:'通达四方，全属性增益'}
];
D.MK = {}; D.MEN8.forEach(function(m){ D.MK[m.k] = m; });

D.GONG9 = [
  {k:'qian', n:'乾宫', el:'jin',  z:'西北'},
  {k:'kan',  n:'坎宫', el:'shui', z:'正北'},
  {k:'gen',  n:'艮宫', el:'tu',   z:'东北'},
  {k:'zhen', n:'震宫', el:'mu',   z:'正东'},
  {k:'xun',  n:'巽宫', el:'feng', z:'东南'},
  {k:'li',   n:'离宫', el:'huo',  z:'正南'},
  {k:'kun',  n:'坤宫', el:'tu',   z:'西南'},
  {k:'dui',  n:'兑宫', el:'jin',  z:'正西'},
  {k:'zhong',n:'中宫', el:'tu',   z:'中央'}
];
D.GK = {}; D.GONG9.forEach(function(g){ D.GK[g.k] = g; });

D.GAN10 = [
  {k:'jia', n:'甲', el:'mu'}, {k:'yi',  n:'乙', el:'mu'},
  {k:'bing',n:'丙', el:'huo'},{k:'ding',n:'丁', el:'huo'},
  {k:'wu',  n:'戊', el:'tu'}, {k:'ji',  n:'己', el:'tu'},
  {k:'geng',n:'庚', el:'jin'},{k:'xin', n:'辛', el:'jin'},
  {k:'ren', n:'壬', el:'shui'},{k:'gui', n:'癸', el:'shui'}
];
D.GANK = {}; D.GAN10.forEach(function(g){ D.GANK[g.k] = g; });

D.FORMS = [
  {k:'juling', n:'聚灵阵', el:'mu',   base:1.00, eff:{cult:0.25}, desc:'修炼速度 +25%/级'},
  {k:'hushan', n:'护山阵', el:'tu',   base:0.95, eff:{def:0.14, hp:0.10}, desc:'防御气血 +14%/级'},
  {k:'shalu',  n:'杀阵',   el:'jin',  base:0.95, eff:{atk:0.18}, desc:'攻击 +18%/级'},
  {k:'mizhen', n:'迷阵',   el:'shui', base:0.95, eff:{luck:0.14}, desc:'机缘 +14%/级'},
  {k:'jubao',  n:'聚宝阵', el:'huo',  base:0.95, eff:{sect:0.22}, desc:'宗门产出 +22%/级'},
  {k:'shizhen',n:'锁妖阵', el:'lei',  base:0.90, eff:{all:0.05}, desc:'全属性 +5%/级'},
  {k:'wuxing', n:'五行大阵',el:'any', base:0.80, eff:{all:0.08}, desc:'全属性 +8%/级（极难）'}
];
D.FORMK = {}; D.FORMS.forEach(function(f){ D.FORMK[f.k] = f; });

/* 推演 */
var FORM_MIN=.85, FORM_VARIATION=.06;
function formLevel(score){ return score<FORM_MIN ? 0 : U.clamp(Math.round(score*2.6),1,5); }
function formArg(dict,key){
  return typeof key==='string' && Object.prototype.hasOwnProperty.call(dict,key) ? dict[key] : null;
}
G.formPreview = function(formK, gongK, ganK){
  var o={ok:false,score:0,lv:0,lvMin:0,lvMax:0,canFail:false,canUpgrade:false,canBuild:false,msg:'请选择阵法、九宫和天干',cost:0,notes:[]};
  var f=formArg(D.FORMK,formK), g=formArg(D.GK,gongK), gn=formArg(D.GANK,ganK);
  if(!f||!g||!gn)return o;
  var sc=f.base, notes=[];
  // 宫 与 干
  var r1 = D.rel(g.el, gn.el);
  if (r1 === 'same'){ sc += 0.25; notes.push('宫干同属，气机相合 +25%'); }
  else if (r1 === 'sheng' || r1 === 'bei'){ sc += 0.45; notes.push('宫干相生，如虎添翼 +45%'); }
  else if (r1 === 'ke' || r1 === 'beke'){ sc -= 0.35; notes.push('宫干相克，气机相冲 -35%'); }
  else notes.push('宫干无关，平平 +0%');
  // 阵 与 宫
  if (f.el === 'any'){ sc -= 0.10; notes.push('五行大阵，无所依凭 -10%'); }
  else {
    var r2 = D.rel(f.el, g.el);
    if (r2 === 'same'){ sc += 0.30; notes.push('阵宫同属，根基稳固 +30%'); }
    else if (r2 === 'sheng' || r2 === 'bei'){ sc += 0.20; notes.push('阵宫相生，运转顺畅 +20%'); }
    else if (r2 === 'ke' || r2 === 'beke'){ sc -= 0.25; notes.push('阵宫相克，阵纹难成 -25%'); }
  }
  sc += (G.formPower() - 1) * 0.6;
  o.score=sc; o.scoreMin=sc-FORM_VARIATION; o.scoreMax=sc+FORM_VARIATION;
  o.notes=notes;
  o.cost=Math.floor(300*Math.pow(1.6,G.node/3));
  o.lvMax=formLevel(o.scoreMax);
  o.ok=o.lvMax>0;
  o.lv=o.ok ? formLevel(Math.max(FORM_MIN,sc)) : 0;
  o.lvMin=o.ok ? formLevel(Math.max(FORM_MIN,o.scoreMin)) : 0;
  o.canFail=o.ok && o.scoreMin<FORM_MIN;
  var old=G.arrays[formK], oldLevel=old?old.lv:0;
  o.canUpgrade=o.ok&&o.lvMax>oldLevel;
  o.canBuild=o.canUpgrade&&G.spirit>=o.cost;
  if(!o.ok)o.msg='此组合无法成阵，调整宫干或提升阵道后再试。';
  else if(!o.canUpgrade)o.msg='现有阵法不弱于此配方，无需更换。';
  else if(!o.canBuild)o.msg='灵石不足（需 '+U.fmt(o.cost)+'）';
  else if(o.canFail||o.lvMin<=oldLevel)o.msg='可能失败或未能升级，仅在成功升级时扣除灵石。';
  else o.msg='此配方可成阵，仅在落阵时确定最终等级。';
  return o;
};
G.builFormation = function(formK,gongK,ganK){
  var pv=G.formPreview(formK,gongK,ganK);
  if(!pv.ok){XX.UI.toast(pv.msg);return;}
  var f=formArg(D.FORMK,formK);
  if(!f)return;
  var cur=G.arrays[formK], top=pv.lvMax===undefined?pv.lv:pv.lvMax;
  if(cur&&cur.lv>=top){XX.UI.toast('现有阵法（'+cur.lv+'级）不弱于此阵，无需更换；未扣灵石');return;}
  if(G.spirit<pv.cost){XX.UI.toast('灵石不足（需 '+U.fmt(pv.cost)+'）');return;}
  // 按实际落阵掷一次。失败或同阶不充当升级，不扣材料也不增次数。
  var score=pv.scoreMin===undefined?pv.score:U.rnd(pv.scoreMin,pv.scoreMax);
  var lv=pv.scoreMin===undefined?pv.lv:formLevel(score);
  if(!lv){XX.UI.toast('阵势未成，未扣灵石。');return;}
  if(cur&&cur.lv>=lv){XX.UI.toast('此次落阵未超过现有等级，未扣灵石。');return;}
  G.addSpirit(-pv.cost);
  G.stats.forms++;
  G.arrays[formK]={lv:lv,power:score,gong:gongK,gan:ganK,el:f.el};
  G.log('布下 <b class="val">'+f.n+'</b>（'+lv+'级）——'+f.desc.replace('/级','×'+lv));
  G.recalc();
  XX.UI.toast('布阵成功：'+f.n+' '+lv+'级');
};
G.formEff = function(){
  var out = { atk:0, def:0, hp:0, cult:0, luck:0, sect:0, all:0 };
  for (var k in G.arrays){
    var f = D.FORMK[k]; if (!f) continue;
    var lv = G.arrays[k].lv || 1;
    for (var e in out) if (f.eff[e]) out[e] += f.eff[e] * lv;
  }
  return out;
};
})();
