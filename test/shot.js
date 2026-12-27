// 実ブラウザ（Chrome）で開いて、指定の場面を1コマずつ進めて画像にする
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.goto('file://' + path.join(__dirname, '../index.html') + '?test=1');
  await page.waitForFunction(() => window.__GAME);
  const scenes = require('./scenes.js');
  const only = process.argv.slice(2);
  for (const sc of scenes) {
    if (only.length && !only.includes(sc.name)) continue;
    const t0 = Date.now();
    const info = await page.evaluate(sc.fn);
    await page.screenshot({ path: path.join(__dirname, '../shots/' + sc.name + '.jpg'), type: 'jpeg', quality: 80 });
    console.log(sc.name, JSON.stringify(info), (Date.now() - t0) + 'ms');
  }
  console.log('errors:', errors.length ? errors.slice(0, 10) : 'none');
  await browser.close();
})();
