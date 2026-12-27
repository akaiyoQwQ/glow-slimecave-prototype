// 1ファイルの index.html を組み立てるスクリプト。
// template.html の目印の場所に、Three.js 本体とゲームのコードを埋め込む。
const fs = require('fs');
const path = require('path');
const root = __dirname;
const template = fs.readFileSync(path.join(root, 'src/template.html'), 'utf8');
const three = fs.readFileSync(path.join(root, 'lib/three.min.js'), 'utf8');
// ゲームのコードは、見た目の調整値 → ルール → 描画 の順に繋げる
const game = ['src/view_config.js', 'src/logic.js', 'src/render.js'].map(function (f) { return fs.readFileSync(path.join(root, f), 'utf8'); }).join('\n');
// 置き換え文字列に $ が入っていても崩れないように、関数で返す
let html = template.replace('/*__THREE__*/', function () { return three; });
html = html.replace('/*__GAME__*/', function () { return game; });
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('built index.html', html.length, 'bytes');
