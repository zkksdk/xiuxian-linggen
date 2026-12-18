/* Structural route / markup smoke tests. No layout or visual assertions. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const base = path.resolve(__dirname, '..');
const index = fs.readFileSync(path.join(base, 'index.html'), 'utf8');
const scriptFiles = [...index.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)]
  .map(m => m[1].split(/[?#]/)[0]);
const STORE_KEY = 'xx_linggen_save_v1';
const RESOURCES = [
  'theme.css','view-world.css','view-technique.css',
  'view-workshop.css','view-archive.css','view-overlays.css'
];

function box(){
  const attrs=new Map(), classes=new Set();
  return {
    innerHTML:'', dataset:{}, style:{}, scrollTop:0, scrollHeight:0,
    classList:{
      add(...items){items.forEach(k=>classes.add(k));},
      remove(...items){items.forEach(k=>classes.delete(k));},
      contains(k){return classes.has(k);}
    },
    setAttribute(k,v){
      attrs.set(k,String(v));
      if(k.startsWith('data-')) this.dataset[k.slice(5)]=String(v);
    },
    getAttribute(k){return attrs.get(k) ?? null;},
    removeAttribute(k){attrs.delete(k); if(k.startsWith('data-')) delete this.dataset[k.slice(5)];}
  };
}

function uiFixture(storage = new Map()){
  const nodes = new Map(['view','tabs','battle','modal-layer','hud','colL','colR','toasts'].map(n=>['#'+n,box()]));
  const pending = [];
  const ctx = vm.createContext({
    console, Date, Math, location:{search:''},
    window:{innerWidth:400,addEventListener(){}},
    document:{querySelector(s){return nodes.get(s)||null;},addEventListener(){},readyState:'loading'},
    requestAnimationFrame(){}, setTimeout(cb){pending.push(cb);},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}
  });
  for(const src of scriptFiles) vm.runInContext(fs.readFileSync(path.join(base,src),'utf8'),ctx,{filename:src});
  const {G,UI,U} = ctx.XX;
  U.toast = ()=>{};
  G.init();
  Object.assign(UI,{$view:nodes.get('#view'),$tabs:nodes.get('#tabs'),$battle:nodes.get('#battle'),
    $modal:nodes.get('#modal-layer'),$hud:nodes.get('#hud'),$colL:nodes.get('#colL'),
    $colR:nodes.get('#colR'),$toasts:nodes.get('#toasts')});
  function drain(){for(let i=0;pending.length && i<20;i++) pending.shift()();}
  return {G,UI,storage,drain};
}

const action = (html, name, reason = '') => assert.match(html,new RegExp('data-act=["\']'+name+'["\']'),reason||name);
function surface(UI, main){
  const box=UI.$view;
  assert.notEqual(box.innerHTML.trim(),'','empty view '+main);
  assert.doesNotMatch(box.innerHTML,/此路未开/,'placeholder rendered instead of '+main);
  assert.match(box.innerHTML,/\bpage-intro\b/,'missing page intro '+main);
  const route=box.dataset.page || box.getAttribute('data-page');
  assert(route,'missing data-page for '+main);
  assert.equal(route.split(/[:./_-]/)[0],main,'view selector must stay keyed to tab');
  return box.innerHTML;
}

function unlock(G){
  G.seen.intro=1;
  G.node=9;
  G.spirit=20_000;
  G.shards=10;
  G.syncUnlock();
  G.recalc();
}

test('All nine tabs and the eight subtabs render real controls through the router',()=>{
  const {G,UI}=uiFixture();
  unlock(G);
  const main = {
    cultivate:['break','speedup','autotoggle'],
    character:['eqItem'],
    roots:['rootTrialStart'],
    array:['arrSel','autoArr'],
    explore:['region','gather','trial'],
    sect:['bldUp','recruit'],
    rebirth:['rebirth','buyStar'],
    workshop:['alchDo'],
    misc:['codexTab']
  };
  assert.equal(UI.TABS.length,Object.keys(main).length);
  for(const [slug,actions] of Object.entries(main)){
    UI.switchTab(slug);
    assert.equal(UI.tab,slug);
    const h=surface(UI,slug);
    for(const a of actions) action(h,a,slug+': '+a);
  }
  const nested = {
    character:{equip:['eqItem'],skill:['autoEquipTech'],bag:['bagTab']},
    workshop:{alch:['alchDo'],forge:['forgeAuto','forgeDo'],form:['fmForm','fmBuild']},
    misc:{codex:['codexTab'],settings:['save','import','export']}
  };
  for(const [tab,routes] of Object.entries(nested)){
    UI.switchTab(tab);
    for(const [sub,actions] of Object.entries(routes)){
      assert.match(UI.$view.innerHTML,new RegExp('data-arg=["\']'+sub+'["\']'),'missing subtab control '+sub);
      UI.handle('subtab',sub);
      assert.equal(UI.sub[tab],sub);
      const h=surface(UI,tab);
      for(const a of actions) action(h,a,tab+'/'+sub+': '+a);
    }
  }
});

test('Legacy route aliases stay functional, while unopened routes cannot displace cultivation',()=>{
  const {G,UI}=uiFixture();
  UI.switchTab('cultivate');
  assert.equal(UI.switchTab('explore'),false);
  assert.equal(UI.tab,'cultivate');
  action(surface(UI,'cultivate'),'break');
  unlock(G);
  const expected={
    bag:['character','bag'], skill:['character','skill'], equip:['character','equip'],
    alchemy:['workshop','alch'], forge:['workshop','forge'], formation:['workshop','form'],
    codex:['misc','codex'], settings:['misc','settings']
  };
  for(const [alias,[main,sub]] of Object.entries(expected)){
    UI.switchTab(alias);
    assert.equal(UI.tab,main,alias);
    assert.equal(UI.sub[main],sub,alias);
    surface(UI,main);
  }
});

test('Trial battle opens on its overlay, accepts its existing action, and can exit',()=>{
  const {UI,G}=uiFixture();
  UI.switchTab('roots');
  action(surface(UI,'roots'),'rootTrialStart');
  UI.handle('rootTrialStart','focus');
  assert.equal(G.battle.cfg.kind,'rootTrial');
  const h=UI.$battle.innerHTML;
  action(h,'batSkill');
  action(h,'batFlee');
  assert.match(h,/蓄锋/);
  UI.handle('batSkill','1');
  assert.equal(G.battle.trial.charge,1);
  UI.handle('batFlee');
  assert.equal(G.battle,null);
  assert(UI.$battle.classList.contains('hidden'));
  assert.equal(UI.tab,'roots');
  action(surface(UI,'roots'),'rootTrialStart');
});

test('Normal battle retains manual/auto and speed affordances without changing the active tab',()=>{
  const {UI,G,drain}=uiFixture();
  unlock(G);
  UI.switchTab('explore');
  G.startBattle({kind:'explore',name:'纸面测试木傀',region: G.regionById('r0')});
  const h=UI.$battle.innerHTML;
  assert.match(h,/纸面测试木傀/);
  action(h,'batSkill'); action(h,'batAuto'); action(h,'batSpeed');
  G.endBattle(false,true); drain();
  assert.equal(G.battle,null);
  assert(UI.$battle.classList.contains('hidden'));
  assert.equal(UI.tab,'explore');
  action(surface(UI,'explore'),'gather');
});

test('A v2 save without newer optional state still opens and renders existing routes',()=>{
  const {G,storage}=uiFixture();
  unlock(G);
  G.name='旧档验证';
  G.qi=833;
  G.spirit=321;
  const save=JSON.parse(JSON.stringify(G.serialize()));
  delete save.journey;
  delete save.rootTrial;
  storage.set(STORE_KEY,JSON.stringify(save));
  const old=uiFixture(storage);
  assert.deepEqual([old.G.name,old.G.node,old.G.qi,old.G.spirit],['旧档验证',9,833,321]);
  old.UI.switchTab('roots');
  action(surface(old.UI,'roots'),'rootTrialStart');
  old.UI.switchTab('explore');
  action(surface(old.UI,'explore'),'gather');
  old.UI.switchTab('settings');
  action(surface(old.UI,'misc'),'export');
});

test('HTML reaches all local redesign stylesheets and loads existing scripts',()=>{
  const styles=[...index.matchAll(/<link\b[^>]*\bhref=["']([^"']+\.css(?:\?[^"']*)?)["']/gi)]
    .map(m=>m[1].split(/[?#]/)[0]);
  const used=new Set();
  function readStyle(f){
    const segment = path.normalize(f);
    if(used.has(segment)) return;
    used.add(segment);
    const css=fs.readFileSync(path.join(base,segment),'utf8');
    assert(css.trim(),'empty CSS '+segment);
    for(const m of css.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s;]+)[^;]*;/gi)){
      const src=m[1].split(/[?#]/)[0];
      if(!/^(https?:|\/\/)/i.test(src)) readStyle(path.join(path.dirname(segment),src));
    }
  }
  styles.forEach(readStyle);
  assert([...used].some(x=>path.basename(x)==='style.css'),'missing baseline stylesheet');
  for(const name of RESOURCES) assert([...used].some(x=>path.basename(x)===name),'stylesheet not wired: '+name);
  for(const src of scriptFiles) assert(fs.statSync(path.join(base,src)).isFile(), 'missing '+src);
});
