// 自動で回る本番の状態で、開始・移動・射撃が通るかを確かめる
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('file://' + path.join(__dirname, '../index.html') + '?debug=1');
  await page.waitForTimeout(1500);
  const s0 = await page.evaluate(() => ({ mode: __GAME.G.mode, overlay: document.getElementById('overlay').style.display, title: document.getElementById('ovTitle').textContent }));
  await page.mouse.click(320, 180);
  await page.waitForTimeout(1500);
  const s1 = await page.evaluate(() => ({ mode: __GAME.G.mode, locked: !!document.pointerLockElement, time: __GAME.G.time, overlay: document.getElementById('overlay').style.display }));
  const x0 = await page.evaluate(() => __GAME.G.player.x);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(300);
  await page.mouse.move(400, 180); await page.waitForTimeout(300);
  const s2 = await page.evaluate(() => ({ x: __GAME.G.player.x, shots: __GAME.G.stats.shots, ammo: __GAME.G.player.ammo, yaw: __GAME.G.player.yaw, dbg: document.getElementById('debug').textContent.replace(/\n/g, ' | ') }));
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  const s3 = await page.evaluate(() => ({ locked: !!document.pointerLockElement, overlay: document.getElementById('overlay').style.display, title: document.getElementById('ovTitle').textContent }));
  console.log(JSON.stringify({ s0, s1, x0, s2, s3, errors }, null, 1));
  await browser.close();
})();
