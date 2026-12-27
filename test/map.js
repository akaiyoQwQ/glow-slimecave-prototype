// ステージの地図を画像にする（報告用の図）
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const L = require('../src/logic.js');
const names = { '#': ['#1a1714', ''], '.': ['#6b6157', ''], 'S': ['#6b6157', '開始'], 'E': ['#bfe4ff', '出口'], 'R': ['#a06a45', '岩'], 'D': ['#35a0b8', '扉'], 'P': ['#000000', '穴'], 'B': ['#6b6157', '蝶'], 'M': ['#6b6157', '敵'] };
const colors = { '開始': '#fff', '出口': '#123', '岩': '#fff', '扉': '#fff', '穴': '#35e0ff', '蝶': '#ffe98a', '敵': '#c990ff' };
let cells = '';
L.STAGE.map.forEach((row, z) => { [...row].forEach((ch, x) => {
  let label = names[ch][1];
  cells += `<div style="background:${names[ch][0]};color:${colors[label] || '#fff'}">${label}</div>`;
}); });
let marks = '';
L.STAGE.devices.forEach(d => { const dir = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }[d.sensor.side];
  marks += `<div class="s" style="left:${(d.sensor.cx + 0.5 + dir[0] * 0.42) * 40 - 7}px;top:${(d.sensor.cz + 0.5 + dir[1] * 0.42) * 40 - 7}px"></div>`; });
const html = `<html><body style="margin:0;background:#111;font-family:sans-serif"><div id="m" style="position:relative;width:${22 * 40}px;padding:16px 16px 12px">
<div style="position:relative;display:grid;grid-template-columns:repeat(22,40px);grid-auto-rows:40px;font-size:13px;font-weight:bold;text-align:center;line-height:40px">${cells}${marks}</div>
<div style="color:#ddd;font-size:14px;margin-top:10px">ステージの地図（上が北）　<span style="color:#35e0ff">◆</span> 光に反応する結晶　茶色 = 爆発で壊せる岩　水色 = 光で開く扉　黒 = 穴（足場が出る）　左上の縦の通路の先は寄り道の小部屋</div>
<style>.s{position:absolute;width:14px;height:14px;background:#35e0ff;transform:rotate(45deg)}</style></div></body></html>`;
(async () => { const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage({ viewport: { width: 920, height: 760 } }); await p.setContent(html);
  await (await p.$('#m')).screenshot({ path: '/home/user/build/shots/map.png' }); await b.close(); })();
