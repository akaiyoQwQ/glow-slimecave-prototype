# 発光スライムの洞窟（ブラウザ試作）

暗い洞窟で、光るスライムを壁に撃って道を照らしながら出口を目指す、一人称視点の試作です。
見た目と遊びを確かめるためのもので、本番は DirectX で作ります。

遊ぶ: https://akaiyoqwq.github.io/glow-slimecave-prototype/

## 操作
- 移動: W A S D ／ 左スティック
- 視点: マウス ／ 右スティック
- スライムを撃つ: 左クリック ／ RT・RB
- 一時停止: Esc ／ Start

## 中身
- `index.html` 遊べる1ファイル（下の3つと Three.js を埋め込んだもの）
- `src/view_config.js` 見た目の調整値
- `src/logic.js` ルールの調整値（CONFIG）とゲームのルール
- `src/render.js` 描画・音・操作
- `build.js` `node build.js` で `index.html` を組み立てる
- `test/sim.js` `node test/sim.js` でルールの数値を確かめる
- `lib/three.min.js` Three.js r160（MIT ライセンス、`lib/THREE_LICENSE`）

`?debug=1` を付けて開くと、fps などの数値を画面に出します。
