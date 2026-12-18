/* 青崖问道：页面题签、九宫导航和程式绘制的界面纹样。不接触游戏状态。 */
(function(){
var UI=XX.UI;
var pages={
  cultivate:['修炼','静室','灵气循脉，静候破境。','01','问'],
  character:['人物','道身','整饬法宝，参悟功法，检点行囊。','02','身'],
  roots:['灵根','内景','一根可专修，二气可共鸣。先看你这一世的根基。','03','根'],
  array:['灵阵','阵图','以法宝镇阵眼，观五行的相生与相克。','04','阵'],
  explore:['探索','山海','循青云古道入山，采灵材，遇故人，斩妖兽。','05','行'],
  sect:['宗门','山门','于世间立一座山门，让弟子各尽其长。','06','门'],
  rebirth:['轮回','星盘','一世修为归于星海，所留星光照后来之路。','07','轮'],
  workshop:['工坊','百艺','一炉丹、一件器、一座阵，由眼前灵材起手。','08','工'],
  misc:['杂录','案牍','翻阅见闻和图鉴，打理存档与修行偏好。','09','录']
};
var tabs={
  cultivate:'<path d="M3 18h18M5.5 15 12 4l6.5 11H5.5ZM12 8v7"/>',
  character:'<circle cx="12" cy="7" r="3.5"/><path d="M5 20v-1a7 7 0 0 1 14 0v1M8 15l4 2 4-2"/>',
  roots:'<path d="M12 21v-8m0 3c-4.8 0-7-3.2-7-7 4.5 0 7 2.2 7 5m0-1c0-5 2.5-8 7-8 0 4-2.5 8-7 8m0 4-3 3m3-3 3 3"/>',
  array:'<path d="m12 2 10 10-10 10L2 12 12 2Zm0 4 6 6-6 6-6-6 6-6Z"/><circle cx="12" cy="12" r="1.4"/>',
  explore:'<path d="m3 18 6-10 4 6 3-4 5 8H3Z"/><circle cx="16" cy="5" r="2"/>',
  sect:'<path d="m3 9 9-6 9 6H3Zm2 5h14m-13 6v-6m12 6v-6m-6 0v6M3 20h18M8 9v5m8-5v5"/>',
  rebirth:'<path d="M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5m-4 5a8 8 0 0 0 14 4l3-3m0 5v-5h-5"/><path d="m12 9 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"/>',
  workshop:'<path d="M6 10h12v3a6 6 0 0 1-12 0v-3ZM4 10h16M7 18l-1 3m11-3 1 3M8 7c-1-2 2-3 1-5m5 5c-1-2 2-3 1-5"/>',
  misc:'<path d="M12 5v15m0-15C8 2 4 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1ZM6 8h3m-3 4h3m6-4h3m-3 4h3"/>'
};
UI.pageIcon=function(key){
 return '<svg class="ui-glyph" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">'+(tabs[key]||tabs.cultivate)+'</svg>';
};
var art={
cultivate:'<path d="M-4 114l57-21 29 7 37-35 25-7 17-14 44 43 27-9 32 26 40-8v55H0Z" fill="#345d5e" opacity=".65"/><path d="M0 139l64-28 25 5 46-28 25 11 26-17 30 29 24-11 49 25v26H0Z" fill="#183638"/><path d="M0 151l50-16 46 7 54-28 33 5 28 14 47-10 41 20v13H0Z" fill="#0c2529"/><path d="M157 129l12-8 8 2 13-8 17 5m-122 13 26-12 13-2"/><path d="m192 107 11-9 11 8h-22m3 2h16m-11 0v5m6-5v7" stroke="#e8c882" opacity=".95"/>',
character:'<path d="M222 46c-15 0-27 11-27 25 0 11 7 17 10 22 5 6 5 15 2 19m15-66c13 0 24 12 24 25 0 11-6 16-10 23-4 8-3 15 0 20m-31-12c-17 9-28 23-28 40m59-40c18 9 30 23 31 40m-63-39 16 13 15-14m-16 15-5 28m7-28 9 27"/><path d="M168 86h19m61 0h24M222 28v10m0 92v10" opacity=".55"/><path d="m170 96 6 7-6 7-6-7Zm96-36 6 7-6 7-6-7Z" fill="#b3d6b7" opacity=".55"/>',
roots:'<path d="M237 142c-8-19-7-43-19-68-5-10-12-20-30-31m40 52c14-7 21-17 23-34m-23 34c8-20 10-46 26-66m-34 50c-18-4-31-12-42-26m55 64c-18-6-32-11-43-21m43 21c12-7 27-10 38-33m-38 34-15 18m17-14 11 18m-14-4-3 11m8-10 16 8"/><path d="M189 44c-14 0-24-10-26-22 12 3 23 9 26 22Zm65-15c10-6 21-2 31-8-4 12-17 16-31 8Zm-41 41c7-12 2-21-5-32-4 13-1 22 5 32Zm35 11c1-15 10-21 22-25-7 13-11 22-22 25Z" fill="#a6d6b8" opacity=".48"/>',
array:'<path d="m225 36 54 54-54 54-54-54Z M225 48l42 42-42 42-42-42Z M225 61l29 29-29 29-29-29Z M225 24v132m-66-66h132" opacity=".8"/><path d="m225 76 14 14-14 14-14-14Z" fill="#ddc182" opacity=".58"/><circle cx="225" cy="90" r="52" stroke-dasharray="1 5"/><circle cx="225" cy="90" r="61" opacity=".3"/>',
explore:'<path d="M151 136c3-23 17-28 29-31 22-5-1-19 13-26 13-8 37 5 46-11 6-10-12-18-7-27 5-9 20-4 35-15m-137 109c18-48 36-39 47-54 12-19 12-30 34-36 16-4 17-16 42-24m-99 127c21-23 28-22 50-29 19-6 20-20 32-19s24-5 32-23 20-34 27-36" opacity=".55"/><path d="M136 139c29-3 28-27 60-26 28 1 23-36 43-34 15 2 22-24 33-31" stroke="#e8c882" stroke-width="2" stroke-dasharray="4 5"/><circle cx="196" cy="112" r="5" fill="#ddc182"/><path d="m272 40 7 8-7 8-7-8Z" fill="#b7d2bd"/>',
sect:'<path d="M162 142h123m-102-13h88m-73-11h55m-63-9V83m20 26V83m27 26V83m20 26V83m-74 0h82m-75-6c15-8 19-11 32-22 11 10 24 17 38 22-24 0-37-3-38-7-3 4-16 7-32 7Zm14-22v-16m34 16V39m-42 0h51m-47-4c14-4 17-8 25-15 8 7 16 12 26 15-17 0-24-2-26-5-4 3-10 5-25 5Z"/><path d="M216 94h16v19h-16Zm-34 14h83" stroke="#edd094" opacity=".85"/>',
rebirth:'<path d="M171 118l21-37 24 13 8-44 33-11 20 50-22 36-39-31-24-13m-21 37 84 7 22-36m-53-39 31 75" opacity=".55"/><path d="M175 52c23-33 78-42 109-14m-109 14c-24 24-22 72 8 90 50 30 102-4 113-35" stroke-dasharray="2 6"/><path d="m224 44 2 5 6 1-6 2-2 5-2-5-5-2 5-1Z" fill="#e8c882"/><g fill="#d2ecd0"><circle cx="192" cy="81" r="3"/><circle cx="216" cy="94" r="3"/><circle cx="257" cy="39" r="3"/><circle cx="277" cy="89" r="3"/><circle cx="255" cy="125" r="3"/></g>',
workshop:'<path d="M187 89h73l-3 15c-5 18-16 25-33 25s-30-7-34-25Zm-7-6h87v7h-87Zm17 44-6 15m60-15 7 15m-59-65h48m-58 24h70m-62 13c10 6 21 5 27-4 7 10 17 9 27 4"/><path d="M204 70c-9-14 18-24 10-37m11 39c-8-16 22-25 13-48m6 50c-3-8 11-17 12-27" stroke="#ebcb84" opacity=".85"/><ellipse cx="224" cy="138" rx="58" ry="9" opacity=".36"/>',
misc:'<path d="M224 59c-14-12-32-16-57-13v68c25-3 43 1 57 13 14-12 33-16 57-13V46c-24-3-43 1-57 13Zm0 0v68m-48-70c15 0 28 3 37 9m-37 1c15 0 28 3 37 9m-37 1c15 0 28 3 37 9m22-20c9-6 23-9 37-9m-37 19c9-6 23-9 37-9m-37 19c9-6 23-9 37-9m-101 46c24-3 42 2 54 11 13-9 31-14 55-11"/><path d="M253 98h14v11h-14Z" fill="#e09581" opacity=".65"/>'
};
UI.pageIntro=function(key,sub){
 var p=pages[key];
 if (!p) return '';
 var modes={equip:'装备',skill:'功法栏',bag:'行囊',alch:'炼丹',forge:'炼器',form:'阵法',codex:'见闻',settings:'设置'};
 var mode=modes[sub]?' <span class="intro-sub">· '+modes[sub]+'</span>':'';
 return '<header class="page-intro" data-scene="'+key+'">'+
   '<div class="intro-art" aria-hidden="true"><svg viewBox="0 0 298 156" preserveAspectRatio="xMaxYMid slice" fill="none" stroke="#a4cfc0" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="225" cy="65" r="39" fill="#c7ab74" stroke="none" opacity=".10"/><circle cx="225" cy="65" r="39" opacity=".24"/><path d="M132 31h44m-57 9h41m101 92h28m-36 8h26" opacity=".26"/>'+art[key]+'</svg></div>'+
   '<div class="intro-copy"><div class="intro-kicker"><span>'+p[3]+' / '+p[1]+'</span><b>青崖问道</b></div>'+
   '<h1>'+p[0]+mode+'</h1><p>'+p[2]+'</p></div><span class="intro-seal" aria-hidden="true">'+p[4]+'</span></header>';
};
})();
