'use strict';
// =====================================================================
// 発光スライムの洞窟（試作） ロジック部
// 画面や音に触らない、ゲームのルールだけの部分。
// ブラウザでも、検証用の node でも同じコードが動く。
// =====================================================================

// ---------------------------------------------------------------------
// 調整値（ここを変えると遊びの感触が変わる）
// ---------------------------------------------------------------------
const CONFIG = {
  // ---- スライムと爆発 ----
  SLIME_EXPLODE_COUNT: 5,        // 同じ場所に重ねると爆発する個数。増やすと爆発しにくくなる
  SLIME_MELT_SEC: 30,            // 張り付いたスライム1個が溶けて消えるまでの秒数。増やすと長く光る
  EXPLODE_WARN_SEC: 1.2,         // 限界に達してから爆発するまでの秒数（白く膨らんで点滅する時間）
  WARN_BLINK_HZ: 7,              // 爆発直前の点滅の速さ（1秒あたりの回数）
  WARN_SWELL_SCALE: 1.6,         // 爆発直前に膨らむ大きさの倍率
  EXPLOSION_RADIUS: 4.0,         // 爆発がプレイヤーと敵に当たる半径（m）
  EXPLOSION_ROCK_REACH: 1.6,     // 爆発が岩を壊せる距離（m）。岩の表面からこの距離以内なら壊れる
  EXPLOSION_KNOCKBACK: 9,        // 爆発でプレイヤーが吹き飛ぶ速さ（m/秒）
  EXPLOSION_HURTS_ENEMY: true,   // 壁の爆発に敵が巻き込まれるか（true で巻き込まれて倒れる）
  BLOB_HIT_RADIUS: 0.6,          // 「重ねた」と数える当たり判定の半径（m）。増やすと重ねやすい
  BLOB_HIT_RADIUS_PER_STACK: 0.06, // 1個重なるごとに当たり判定が広がる量（m）
  BLOB_ANCHOR_DEPTH: 0.3,        // スライムが張り付いている面を確かめる深さ（m）。面が無くなったら消す
  WARN_ORANGE_BEFORE: 2,         // 爆発の何個前でオレンジになるか
  WARN_RED_BEFORE: 1,            // 爆発の何個前で赤になるか

  // ---- 射出 ----
  TANK_MAX: 20,                  // タンクの最大弾数
  SHOT_SPEED: 13,                // 射出の速さ（m/秒）。固定。増やすとまっすぐ遠くへ飛ぶ
  SHOT_GRAVITY: 5.5,             // スライムにかかる重力（m/秒^2）。減らすとふわっと飛ぶ
  SHOT_INTERVAL_SEC: 0.3,        // 次の1発が撃てるまでの間隔（秒）
  SHOT_SUBSTEP_LEN: 0.1,         // 飛んでいる弾の当たり判定の刻み（m）。小さいほど正確
  SHOT_MAX_LIFE_SEC: 8,          // 弾が何にも当たらない時に消すまでの秒数
  SHOT_RADIUS: 0.14,             // 弾の半径（m）
  SHOT_MUZZLE_FORWARD: 0.5,      // 発射位置を目から前にずらす量（m）
  SHOT_MUZZLE_RIGHT: 0.22,       // 発射位置を目から右にずらす量（m）
  SHOT_MUZZLE_DOWN: 0.18,        // 発射位置を目から下にずらす量（m）
  SHOT_BISECT_STEPS: 6,          // 着弾位置を細かく求める繰り返し回数

  // ---- プレイヤー ----
  HP_MAX: 1,                     // 体力ゲージの最大（1 が満タン）
  HP_EPSILON: 0.0001,            // 体力が0かどうかを比べる時の誤差の許し幅
  PLAYER_SPEED: 5.0,             // 歩く速さ（m/秒）
  PLAYER_RADIUS: 0.45,           // 体の半径（m）。壁との当たり判定に使う
  EYE_HEIGHT: 1.6,               // 目の高さ（m）
  CHEST_HEIGHT: 1.0,             // 胸の高さ（m）。爆発や蝶との距離を測る位置
  GRAVITY: 18,                   // プレイヤーにかかる重力（m/秒^2）
  STEP_HEIGHT: 0.4,              // これより高い段差は登れない（m）
  HURT_INVULN_SEC: 0.9,          // 体当たりを受けた後、次の体当たりを受けない秒数
  KNOCKBACK_DAMPING: 6,          // 吹き飛びが止まる速さ（大きいほどすぐ止まる）
  PITCH_LIMIT_RAD: 1.45,         // 上下を向ける限界（ラジアン）
  MAX_DT: 0.05,                  // 1回の更新で進める最大秒数（処理落ちで壁を抜けないため）

  // ---- 操作 ----
  MOUSE_SENS: 0.0022,            // マウス感度（ラジアン/ピクセル）
  PAD_LOOK_SPEED: 2.6,           // パッドで視点が回る速さ（ラジアン/秒）
  PAD_DEADZONE: 0.18,            // スティックの遊び（これ未満の傾きは無視）
  AIM_ASSIST_SLOW: 0.5,          // パッドの狙い補助。敵の近くで視点の速さに掛ける倍率（小さいほど強く減速）
  AIM_ASSIST_ANGLE_DEG: 9,       // 照準からこの角度以内に敵がいると減速する（度）
  AIM_ASSIST_RANGE: 18,          // 狙い補助が効く距離（m）

  // ---- 蝶 ----
  BUTTERFLY_HP_REFILL: 0.25,     // 蝶1匹で回復する体力（ゲージの4分の1）
  BUTTERFLY_PER_SPAWN: 2,        // 地図の蝶の印1つあたりの数
  BUTTERFLY_COLLECT_RADIUS: 1.1, // この距離まで近づくと回収する（m）
  BUTTERFLY_COLLECT_WHEN_FULL: false, // 残量も体力も満タンの時に回収するか（false で取らずに残す）
  BUTTERFLY_ATTRACT_RADIUS: 10,  // 光るスライムにこの距離以内だと集まる（m）
  BUTTERFLY_SPEED: 2.2,          // 飛ぶ速さ（m/秒）
  BUTTERFLY_ORBIT_RADIUS: 1.1,   // 光や巣の周りを回る半径（m）
  BUTTERFLY_ORBIT_SPEED: 1.3,    // 周りを回る速さ（ラジアン/秒）
  BUTTERFLY_BOB_HEIGHT: 0.35,    // 上下にふわふわ動く幅（m）
  BUTTERFLY_HOME_HEIGHT: 1.7,    // 巣にいる時の高さ（m）
  BUTTERFLY_LIGHT_OFFSET: 0.9,   // 光るスライムからどれだけ離れた所を回るか（m）
  BUTTERFLY_STEER: 3.0,          // 向きを変える素早さ（大きいほどきびきび動く）
  BUTTERFLY_SIGHT_SAMPLES: 10,   // 光が見えているかを確かめる時の途中の点の数

  // ---- 敵 ----
  ENEMY_RADIUS: 0.75,            // 敵の体の半径（m）
  ENEMY_SENSE_RADIUS: 13,        // この距離でプレイヤーに気づく（m）。光とは無関係
  ENEMY_LOSE_RADIUS: 20,         // この距離まで離れると追うのをやめる（m）
  ENEMY_CHASE_SPEED: 2.7,        // 追いかける速さ（m/秒）
  ENEMY_WANDER_SPEED: 0.8,       // 気づく前にうろつく速さ（m/秒）
  ENEMY_WANDER_RADIUS: 3,        // うろつく範囲の半径（m）
  ENEMY_WANDER_TURN_SEC: 3,      // うろつく向きを変える間隔（秒）
  ENEMY_LUNGE_RANGE: 4.2,        // この距離まで近づくと体当たりの構えに入る（m）
  ENEMY_WINDUP_SEC: 0.55,        // 体当たり前の構えの秒数（避ける猶予）
  ENEMY_DASH_SPEED: 10,          // 体当たりの突進の速さ（m/秒）
  ENEMY_DASH_SEC: 0.5,           // 突進が続く秒数
  ENEMY_REST_SEC: 1.1,           // 突進の後に止まる秒数
  ENEMY_TACKLE_KNOCKBACK: 7,     // 体当たりでプレイヤーが吹き飛ぶ速さ（m/秒）
  ENEMY_TOUCH_MARGIN: 0.1,       // 体当たりが当たる距離の余裕（m）

  // ---- 仕掛け ----
  SENSOR_RADIUS: 1.0,            // スイッチにスライムが「当たった」と数える距離（m）。この中にスライムがあると作動
  SENSOR_HEIGHT: 1.9,            // 結晶の高さ（m）
  SENSOR_INSET: 0.3,             // 結晶を壁から手前に出す量（m）
  DEVICE_MOVE_SEC: 1.2,          // 扉や足場が動ききるまでの秒数
  DEVICE_PASS_THRESHOLD: 0.85,   // 扉はこれ以上開いたら通れる／足場はこれ以上出たら乗れる（0〜1）
  PIT_DEPTH: 6,                  // 穴の深さ（m）
  PIT_LAND_EPSILON: 0.01,        // 穴の底に着いたかを比べる時の誤差の許し幅（m）
  PIT_SAFE_MARGIN: 1.5,          // 穴に落ちた後に戻す場所を、穴のふちからどれだけ離すか（m）。近いと戻った直後にまた落ちる

  // ---- 回復の泉 ----
  SPRING_RADIUS: 2.0,            // 泉の溜まりからこの距離以内に入ると回復する（m）
  SPRING_POOL_OFFSET: 0.9,       // 溜まりの中心を壁からどれだけ離すか（m）
  SPRING_RESPAWN_OFFSET: 1.4,    // 泉から再開する時に立つ位置を、壁からどれだけ離すか（m）
  RESPAWN_AT_SPRING: true,       // 最後に触れた泉から再開するか（false で、穴はふちへ戻り、力尽きたら最初から）

  // ---- 洞窟の形 ----
  CELL: 4,                       // 地図の1マスの大きさ（m）
  CEIL_MIN: 4.4,                 // 天井の高さの最小（m）
  CEIL_MAX: 7.0,                 // 天井の高さの最大（m）
  GATE_CEIL: 4.4,                // 岩や扉があるマスの天井の高さ（m）。岩と扉がぴったり塞げるように固定
  HASH_A: 127.1,                 // 天井の高さをばらつかせる疑似乱数の係数
  HASH_B: 311.7,                 // 同上
  HASH_C: 43758.5453,            // 同上

  // ---- ヒント ----
  HINT_SHOW_SEC: 7,              // ヒントを出している秒数
};

// ---- 別の値に結んでいる値（数字を書き写さず、元の定数を参照する） ----
CONFIG.BUTTERFLY_AMMO_REFILL = CONFIG.SLIME_EXPLODE_COUNT;      // 蝶1匹の残量回復。爆発限界と同じ数
CONFIG.ENEMY_EXPLODE_COUNT = CONFIG.SLIME_EXPLODE_COUNT;        // 敵が爆発する個数。壁と同じ
CONFIG.ENEMY_KILL_REFILL = CONFIG.SLIME_EXPLODE_COUNT;          // 敵を倒した時の補充。爆発限界と同じ数
CONFIG.ENEMY_TACKLE_DAMAGE = CONFIG.BUTTERFLY_HP_REFILL;        // 体当たりのダメージ。蝶の回復量と同じ
CONFIG.SELF_EXPLODE_DAMAGE_RATIO = 2;                           // 自爆ダメージは体当たりの何倍か
CONFIG.SELF_EXPLODE_DAMAGE = CONFIG.ENEMY_TACKLE_DAMAGE * CONFIG.SELF_EXPLODE_DAMAGE_RATIO; // 自爆ダメージ
CONFIG.PIT_FALL_DAMAGE = CONFIG.ENEMY_TACKLE_DAMAGE;            // 穴に落ちた時のダメージ。体当たりと同じ

// ---------------------------------------------------------------------
// ステージのデータ（地図は「絵のデータ」と同じ扱いの配置データ）
// # 岩壁  . 通路  S 開始  E 出口  R 壊せる岩  D 光で開く扉
// P 穴（足場が出る所）  B 蝶の巣  M 敵  F 回復の泉（そのマスの岩壁の面に付く）
// ---------------------------------------------------------------------
const STAGE = {
  map: [
    '######################',
    '#SF.##################',
    '#...##################',
    '#...##################',
    '##.###################',
    '##B###################',
    '##.###################',
    '#...#####...##########',
    '#.B.....R.M.##########',
    '#...#####...##########',
    '###########D##########',
    '#########....F########',
    '#########..B..########',
    '#########.....########',
    '############P#########',
    '############P#########',
    '###......M....B.######',
    '###.....####....######',
    '#E.R..M.####....######',
    '###.....##############',
    '######################',
  ],
  // 開始時の向き（ラジアン）。π で南（地図の下）を向く
  startYaw: Math.PI,
  // 仕掛け。sensor は結晶を付ける壁（マスと、その東西南北どの面か）
  devices: [
    { kind: 'door', cells: [[11, 10]], sensor: { cx: 10, cz: 9, side: 'S' } },
    { kind: 'bridge', cells: [[12, 14], [12, 15]], sensor: { cx: 11, cz: 13, side: 'S' } },
  ],
  // そのマスに入ると1回だけ出るヒント
  hints: [
    { cx: 1, cz: 1, text: '左クリックでスライムを撃てます。壁に張り付くと光ります' },
    { cx: 2, cz: 3, text: '黄色い泉に近づくと、タンクと体力が満タンに戻ります' },
    { cx: 2, cz: 4, text: '蝶に触れると、タンクの残量と体力が回復します' },
    { cx: 5, cz: 8, text: '岩は爆発で壊せます。同じ場所に5個重ねて、離れてください' },
    { cx: 8, cz: 8, text: '敵にもスライムを5個くっつけると、敵ごと爆発します' },
    { cx: 10, cz: 8, text: '黄色いスイッチにスライムを当てると、扉が開きます' },
    { cx: 12, cz: 13, text: 'スイッチにスライムを当てると足場が出ます。溶けると足場は戻ります' },
  ],
};

// 面の名前から、その面の外向きの方向（マス単位）を引く表
const SIDE_DIRS = { N: { dx: 0, dz: -1 }, S: { dx: 0, dz: 1 }, W: { dx: -1, dz: 0 }, E: { dx: 1, dz: 0 } };

// ---------------------------------------------------------------------
// 小さな道具
// ---------------------------------------------------------------------

// 値を lo〜hi の間に収める
function clamp(v, lo, hi) {
  if (v < lo) { return lo; }
  if (v > hi) { return hi; }
  return v;
}

// 3次元の2点の距離
function dist3(ax, ay, az, bx, by, bz) {
  const dx = ax - bx;
  const dy = ay - by;
  const dz = az - bz;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// マスの座標から 0〜1 の決まった疑似乱数を作る（毎回同じ洞窟になるように、本物の乱数は使わない）
function hash2(cx, cz) {
  const s = Math.sin(cx * CONFIG.HASH_A + cz * CONFIG.HASH_B) * CONFIG.HASH_C;
  return s - Math.floor(s);
}

// ---------------------------------------------------------------------
// ゲームの状態
// ---------------------------------------------------------------------
const G = {
  mode: 'title',     // 'title' 開始前 / 'play' プレイ中 / 'dead' やられた / 'clear' 出口に着いた
  time: 0,           // プレイ時間（秒）
  cells: [],         // 地図のマス。cells[cz][cx] = { type, ceil }
  mapW: 0,           // 地図の横のマス数
  mapH: 0,           // 地図の縦のマス数
  rocks: [],         // 壊せる岩 { cx, cz, alive }
  devices: [],       // 仕掛け { kind, cells, sensorPos, sensorNormal, lit, open }
  springs: [],       // 回復の泉 { x, z（溜まりの中心）, wallX, wallZ（壁の点）, nx, nz（壁から部屋への向き）, respawnX, respawnZ }
  player: null,      // プレイヤー
  shots: [],         // 飛んでいるスライム
  blobs: [],         // 張り付いたスライムのかたまり
  enemies: [],       // 敵
  butterflies: [],   // 蝶
  hints: [],         // ヒント（出したかどうかの印つき）
  hintText: '',      // いま出しているヒントの文
  hintTimer: 0,      // ヒントを消すまでの残り秒
  events: [],        // 画面と音に伝える出来事（描画側が毎フレーム読んで空にする）
  nextId: 1,         // かたまりや敵に振る通し番号
  stats: { shots: 0, explosions: 0, kills: 0, collected: 0, damageTaken: 0 }, // 検証と結果表示用の記録
  hooks: { snapToSurface: null }, // 描画側が差し込む関数（見た目の岩肌にスライムを合わせる）
};

// 出来事を1つ記録する（描画と音がこれを見て演出を出す）
function emit(type, x, y, z, extra) {
  G.events.push({ type: type, x: x, y: y, z: z, extra: extra });
}

// ---------------------------------------------------------------------
// 地図の問い合わせ
// ---------------------------------------------------------------------

// ワールド座標からマスの番号を求める
function cellIndex(v) {
  return Math.floor(v / CONFIG.CELL);
}

// マスを取り出す。地図の外は null
function getCell(cx, cz) {
  if (cz < 0 || cz >= G.mapH || cx < 0 || cx >= G.mapW) { return null; }
  return G.cells[cz][cx];
}

// そのマスにある仕掛けを探す（無ければ null）
function deviceAtCell(cx, cz, kind) {
  for (let i = 0; i < G.devices.length; i++) {
    const d = G.devices[i];
    if (d.kind !== kind) { continue; }
    for (let k = 0; k < d.cells.length; k++) {
      if (d.cells[k][0] === cx && d.cells[k][1] === cz) { return d; }
    }
  }
  return null;
}

// そのマスにある岩を探す（無ければ null）
function rockAtCell(cx, cz) {
  for (let i = 0; i < G.rocks.length; i++) {
    const r = G.rocks[i];
    if (r.cx === cx && r.cz === cz) { return r; }
  }
  return null;
}

// マス全体が塞がっているか（岩壁、壊れていない岩、閉じた扉）
function isCellSolid(cx, cz) {
  const c = getCell(cx, cz);
  if (c === null) { return true; }
  if (c.type === '#') { return true; }
  if (c.type === 'R') {
    const rock = rockAtCell(cx, cz);
    if (rock !== null && rock.alive) { return true; }
    return false;
  }
  if (c.type === 'D') {
    const door = deviceAtCell(cx, cz, 'door');
    // 扉は「通れるしきい値」まで開いていない間は塞がっている扱い
    if (door !== null && door.open < CONFIG.DEVICE_PASS_THRESHOLD) { return true; }
    return false;
  }
  return false;
}

// マスの床の高さ。穴は深い。足場が出ていれば穴でも床は 0
function floorY(cx, cz) {
  const c = getCell(cx, cz);
  if (c === null) { return 0; }
  if (c.type === 'P') {
    const bridge = deviceAtCell(cx, cz, 'bridge');
    if (bridge !== null && bridge.open >= CONFIG.DEVICE_PASS_THRESHOLD) { return 0; }
    return -CONFIG.PIT_DEPTH;
  }
  return 0;
}

// マスの天井の高さ
function ceilY(cx, cz) {
  const c = getCell(cx, cz);
  if (c === null) { return 0; }
  return c.ceil;
}

// その点が岩の中（壁・床下・天井上）かどうか
function isSolidPoint(x, y, z) {
  const cx = cellIndex(x);
  const cz = cellIndex(z);
  if (isCellSolid(cx, cz)) { return true; }
  if (y < floorY(cx, cz)) { return true; }
  if (y > ceilY(cx, cz)) { return true; }
  return false;
}

// 2点の間に岩が無いか（途中の点をいくつか調べる簡易版）
function hasLineOfSight(ax, ay, az, bx, by, bz, samples) {
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    if (isSolidPoint(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)) { return false; }
  }
  return true;
}

// 円（体）が、通れないマスに重なるか。blockedFn(cx, cz) が true のマスは通れない
function circleBlocked(x, z, radius, blockedFn) {
  // 円を囲む四角の4隅を調べる（半径がマスより十分小さいのでこれで足りる）
  const xs = [x - radius, x + radius];
  const zs = [z - radius, z + radius];
  for (let i = 0; i < xs.length; i++) {
    for (let k = 0; k < zs.length; k++) {
      if (blockedFn(cellIndex(xs[i]), cellIndex(zs[k]))) { return true; }
    }
  }
  return false;
}

// 円を dx, dz だけ動かす。壁に当たった軸だけ止めて、もう片方の軸は滑らせる
function moveCircle(obj, dx, dz, radius, blockedFn) {
  if (!circleBlocked(obj.x + dx, obj.z, radius, blockedFn)) { obj.x += dx; }
  if (!circleBlocked(obj.x, obj.z + dz, radius, blockedFn)) { obj.z += dz; }
}

// ---------------------------------------------------------------------
// 初期化
// ---------------------------------------------------------------------

// マスの中心のワールド座標
function cellCenter(c) {
  return (c + 0.5) * CONFIG.CELL;
}

// ゲームを最初の状態に戻す
function resetGame() {
  G.time = 0;
  G.cells = [];
  G.rocks = [];
  G.devices = [];
  G.springs = [];
  G.shots = [];
  G.blobs = [];
  G.enemies = [];
  G.butterflies = [];
  G.hints = [];
  G.hintText = '';
  G.hintTimer = 0;
  G.events = [];
  G.stats = { shots: 0, explosions: 0, kills: 0, collected: 0, damageTaken: 0 };
  G.mapH = STAGE.map.length;
  G.mapW = STAGE.map[0].length;

  let startX = 0;
  let startZ = 0;
  const springCells = []; // 泉の印があったマス（地図を全部読んでから、どの壁に付けるか決める）
  // 地図の文字を1つずつ読んで、マスと登場物を作る
  for (let cz = 0; cz < G.mapH; cz++) {
    const row = [];
    for (let cx = 0; cx < G.mapW; cx++) {
      const ch = STAGE.map[cz][cx];
      // 天井の高さはマスごとに決まった疑似乱数でばらつかせる（洞窟らしい凸凹のため）
      let ceil = CONFIG.CEIL_MIN + (CONFIG.CEIL_MAX - CONFIG.CEIL_MIN) * hash2(cx, cz);
      let type = '.';
      if (ch === '#') { type = '#'; }
      if (ch === 'R') { type = 'R'; ceil = CONFIG.GATE_CEIL; G.rocks.push({ cx: cx, cz: cz, alive: true }); }
      if (ch === 'D') { type = 'D'; ceil = CONFIG.GATE_CEIL; }
      if (ch === 'P') { type = 'P'; }
      if (ch === 'E') { type = 'E'; }
      if (ch === 'F') { springCells.push([cx, cz]); }
      if (ch === 'S') { startX = cellCenter(cx); startZ = cellCenter(cz); }
      if (ch === 'M') { G.enemies.push(makeEnemy(cellCenter(cx), cellCenter(cz))); }
      if (ch === 'B') {
        for (let n = 0; n < CONFIG.BUTTERFLY_PER_SPAWN; n++) {
          G.butterflies.push(makeButterfly(cellCenter(cx), cellCenter(cz), n));
        }
      }
      row.push({ type: type, ceil: ceil });
    }
    G.cells.push(row);
  }

  // 泉を作る。印のマスの4方向のうち、最初に見つかった岩壁の面に付ける
  const sideNames = ['N', 'E', 'W', 'S'];
  for (let i = 0; i < springCells.length; i++) {
    const cx = springCells[i][0];
    const cz = springCells[i][1];
    for (let k = 0; k < sideNames.length; k++) {
      const dir = SIDE_DIRS[sideNames[k]];
      const nb = getCell(cx + dir.dx, cz + dir.dz);
      if (nb !== null && nb.type !== '#') { continue; }
      // 壁の点（マスの中心から、その面まで寄せた所）
      const wallX = cellCenter(cx) + dir.dx * CONFIG.CELL / 2;
      const wallZ = cellCenter(cz) + dir.dz * CONFIG.CELL / 2;
      G.springs.push({
        wallX: wallX, wallZ: wallZ,
        nx: -dir.dx, nz: -dir.dz,
        x: wallX - dir.dx * CONFIG.SPRING_POOL_OFFSET, z: wallZ - dir.dz * CONFIG.SPRING_POOL_OFFSET,
        respawnX: wallX - dir.dx * CONFIG.SPRING_RESPAWN_OFFSET, respawnZ: wallZ - dir.dz * CONFIG.SPRING_RESPAWN_OFFSET,
      });
      break;
    }
  }

  // 仕掛けを作る。結晶の位置は「マスの中心から、指定の面の壁の手前」まで寄せた所
  for (let i = 0; i < STAGE.devices.length; i++) {
    const src = STAGE.devices[i];
    const dir = SIDE_DIRS[src.sensor.side];
    const reach = CONFIG.CELL / 2 - CONFIG.SENSOR_INSET;
    G.devices.push({
      kind: src.kind,
      cells: src.cells,
      sensorPos: { x: cellCenter(src.sensor.cx) + dir.dx * reach, y: CONFIG.SENSOR_HEIGHT, z: cellCenter(src.sensor.cz) + dir.dz * reach },
      sensorNormal: { x: -dir.dx, y: 0, z: -dir.dz },
      lit: false,   // 結晶が光を受けているか
      open: 0,      // 0 閉じている（足場は引っ込んでいる）〜 1 開ききった（足場は出きった）
    });
  }

  // ヒントは「まだ出していない」印を付けて持つ
  for (let i = 0; i < STAGE.hints.length; i++) {
    G.hints.push({ cx: STAGE.hints[i].cx, cz: STAGE.hints[i].cz, text: STAGE.hints[i].text, shown: false });
  }

  G.player = {
    x: startX, y: 0, z: startZ,      // y は足元の高さ
    yaw: STAGE.startYaw, pitch: 0,   // 向き（ラジアン）
    vy: 0,                           // 落下の速さ
    kx: 0, kz: 0,                    // 吹き飛びの速さ
    hp: CONFIG.HP_MAX,               // 体力
    ammo: CONFIG.TANK_MAX,           // タンクの残量
    shotCooldown: 0,                 // 次の1発までの残り秒
    invuln: 0,                       // 体当たりを受けない残り秒
    safeX: startX, safeZ: startZ,    // 穴に落ちた時に戻す、最後に立っていた安全な場所
    spring: null,                    // 最後に触れた泉（中間地点）。まだ触れていなければ null
  };
}

// 敵を1体作る
function makeEnemy(x, z) {
  return {
    id: G.nextId++,
    x: x, z: z,               // 位置
    homeX: x, homeZ: z,       // うろつく中心
    alive: true,
    state: 'idle',            // 'idle' うろつく / 'chase' 追う / 'windup' 構え / 'dash' 突進 / 'rest' 休み
    stateTime: 0,             // いまの状態の残り秒
    dirX: 1, dirZ: 0,         // 進む向き（突進とうろつきで使う）
    faceYaw: 0,               // 見た目の向き
    slimes: [],               // くっついたスライムの残り寿命（秒）の並び
    warn: -1,                 // 爆発までの残り秒。負は爆発待ちではない
  };
}

// 蝶を1匹作る。n は同じ巣の中での番号（動きをずらすのに使う）
function makeButterfly(x, z, n) {
  return {
    x: x, y: CONFIG.BUTTERFLY_HOME_HEIGHT, z: z,   // 位置
    homeX: x, homeY: CONFIG.BUTTERFLY_HOME_HEIGHT, homeZ: z, // 巣の位置
    phase: n * Math.PI + hash2(x, z) * Math.PI * 2, // 回る角度の初期値（同じ巣の蝶が重ならないようにずらす）
    vx: 0, vy: 0, vz: 0,                           // 速さ
    alive: true,
    atLight: false,                                // 光に集まっているか（検証用）
  };
}

// ---------------------------------------------------------------------
// スライムのかたまり（壁・床・天井に張り付いたもの）
// ---------------------------------------------------------------------

// かたまりの「強さ」。スライム1個は付いた直後が1で、溶けるにつれ0に近づく。その合計
function slimeStrength(slimes) {
  let s = 0;
  for (let i = 0; i < slimes.length; i++) {
    s += slimes[i] / CONFIG.SLIME_MELT_SEC;
  }
  return s;
}

// 重なった数から危険の段階を返す。0 黄色 / 1 オレンジ / 2 赤 / 3 爆発直前（白）
function dangerLevel(count, limit, warning) {
  if (warning) { return 3; }
  if (count >= limit - CONFIG.WARN_RED_BEFORE) { return 2; }
  if (count >= limit - CONFIG.WARN_ORANGE_BEFORE) { return 1; }
  return 0;
}

// かたまりの当たり判定の半径（重なるほど少し広がる）
function blobHitRadius(blob) {
  return CONFIG.BLOB_HIT_RADIUS + CONFIG.BLOB_HIT_RADIUS_PER_STACK * (blob.slimes.length - 1);
}

// 新しいかたまりを作る
function createBlob(x, y, z, nx, ny, nz) {
  const blob = {
    id: G.nextId++,
    x: x, y: y, z: z,                 // 位置（当たり判定用。着弾した点）
    vx: x, vy: y, vz: z,              // 見た目の位置（岩肌の凸凹に合わせた点）
    nx: nx, ny: ny, nz: nz,           // 張り付いた面の向き
    // 張り付いている面の中の点。ここが岩でなくなったら（岩が壊れた・扉が開いた）かたまりも消す
    ax: x - nx * CONFIG.BLOB_ANCHOR_DEPTH, ay: y - ny * CONFIG.BLOB_ANCHOR_DEPTH, az: z - nz * CONFIG.BLOB_ANCHOR_DEPTH,
    slimes: [CONFIG.SLIME_MELT_SEC],  // 重なっているスライムそれぞれの残り寿命（秒）
    warn: -1,                         // 爆発までの残り秒。負は爆発待ちではない
    pop: 1,                           // 着弾時にぷるんと弾む演出用（描画側が減らす）
  };
  // 見た目の岩肌は凸凹しているので、描画側があれば表面の点に合わせてもらう
  if (G.hooks.snapToSurface !== null) {
    const p = G.hooks.snapToSurface(x, y, z, nx, ny, nz);
    if (p !== null) { blob.vx = p.x; blob.vy = p.y; blob.vz = p.z; }
  }
  G.blobs.push(blob);
  return blob;
}

// かたまりにスライムを1個重ねる。限界に達したら爆発待ちに入る
function addSlimeToBlob(blob) {
  // 爆発待ちの間に当たった分は、数に入れない（もう爆発が決まっているため）
  if (blob.warn >= 0) { return; }
  blob.slimes.push(CONFIG.SLIME_MELT_SEC);
  blob.pop = 1;
  if (blob.slimes.length >= CONFIG.SLIME_EXPLODE_COUNT) {
    blob.warn = CONFIG.EXPLODE_WARN_SEC;
    emit('warn', blob.vx, blob.vy, blob.vz, null);
  }
}

// スライムの寿命を進める。寿命が尽きたものを並びから外す（溶けると重なった数も減る）
function meltSlimes(slimes, dt) {
  for (let i = slimes.length - 1; i >= 0; i--) {
    slimes[i] -= dt;
    if (slimes[i] <= 0) { slimes.splice(i, 1); }
  }
}

// かたまり全部の更新（溶ける・爆発待ち・爆発）
function updateBlobs(dt) {
  for (let i = G.blobs.length - 1; i >= 0; i--) {
    const b = G.blobs[i];
    // 張り付いていた面が無くなったら消す
    if (!isSolidPoint(b.ax, b.ay, b.az)) {
      G.blobs.splice(i, 1);
      continue;
    }
    if (b.warn >= 0) {
      // 爆発待ちの間は溶けない（点滅の途中で数が減って爆発が取り消されるのを防ぐ）
      b.warn -= dt;
      if (b.warn <= 0) {
        G.blobs.splice(i, 1);
        explode(b.vx, b.vy, b.vz, null);
      }
      continue;
    }
    meltSlimes(b.slimes, dt);
    if (b.slimes.length === 0) { G.blobs.splice(i, 1); }
  }
}

// ---------------------------------------------------------------------
// 爆発
// ---------------------------------------------------------------------

// 点から、マスの箱（床から天井まで）までの一番近い距離
function distToCellBox(x, y, z, cx, cz) {
  const px = clamp(x, cx * CONFIG.CELL, (cx + 1) * CONFIG.CELL);
  const py = clamp(y, 0, ceilY(cx, cz));
  const pz = clamp(z, cz * CONFIG.CELL, (cz + 1) * CONFIG.CELL);
  return dist3(x, y, z, px, py, pz);
}

// 爆発を起こす。sourceEnemy は爆発した敵自身（壁の爆発なら null）
function explode(x, y, z, sourceEnemy) {
  G.stats.explosions++;
  emit('explode', x, y, z, null);
  const p = G.player;

  // プレイヤーに当たるか（爆発は自分にも当たる）
  const dPlayer = dist3(x, y, z, p.x, p.y + CONFIG.CHEST_HEIGHT, p.z);
  if (dPlayer < CONFIG.EXPLOSION_RADIUS) {
    damagePlayer(CONFIG.SELF_EXPLODE_DAMAGE, x, z, CONFIG.EXPLOSION_KNOCKBACK, true);
  }

  // 近くの岩を壊す
  for (let i = 0; i < G.rocks.length; i++) {
    const r = G.rocks[i];
    if (!r.alive) { continue; }
    if (distToCellBox(x, y, z, r.cx, r.cz) < CONFIG.EXPLOSION_ROCK_REACH) {
      r.alive = false;
      emit('rockBreak', cellCenter(r.cx), CONFIG.GATE_CEIL / 2, cellCenter(r.cz), r);
    }
  }

  // 近くの敵を巻き込む（切り替えの定数で外せる）
  if (CONFIG.EXPLOSION_HURTS_ENEMY) {
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (!e.alive || e === sourceEnemy) { continue; }
      if (dist3(x, y, z, e.x, CONFIG.ENEMY_RADIUS, e.z) < CONFIG.EXPLOSION_RADIUS) {
        killEnemy(e);
      }
    }
  }
}

// 敵を倒す。倒すとタンクが補充される
function killEnemy(e) {
  e.alive = false;
  G.stats.kills++;
  G.player.ammo = Math.min(CONFIG.TANK_MAX, G.player.ammo + CONFIG.ENEMY_KILL_REFILL);
  emit('enemyDie', e.x, CONFIG.ENEMY_RADIUS, e.z, e);
}

// プレイヤーにダメージを与える。fromX, fromZ は吹き飛ぶ元の位置。
// ignoreInvuln が true なら無敵時間を無視する（爆発と落下用）
function damagePlayer(amount, fromX, fromZ, knockback, ignoreInvuln) {
  const p = G.player;
  if (!ignoreInvuln && p.invuln > 0) { return; }
  p.hp -= amount;
  p.invuln = CONFIG.HURT_INVULN_SEC;
  G.stats.damageTaken += amount;
  // 元の位置から遠ざかる向きに吹き飛ばす
  let dx = p.x - fromX;
  let dz = p.z - fromZ;
  const len = Math.sqrt(dx * dx + dz * dz);
  if (len > 0) {
    dx /= len;
    dz /= len;
    p.kx = dx * knockback;
    p.kz = dz * knockback;
  }
  emit('hurt', p.x, p.y, p.z, null);
  // 体力が尽きたら終わり（小数の誤差で 0 にならない場合に備えて、小さな幅で比べる）
  if (p.hp <= CONFIG.HP_EPSILON) {
    if (CONFIG.RESPAWN_AT_SPRING && p.spring !== null) {
      // 泉に触れていれば、最初からではなく泉から満タンで再開する
      respawnAtSpring();
    } else {
      p.hp = 0;
      G.mode = 'dead';
      emit('dead', p.x, p.y, p.z, null);
    }
  }
}

// ---------------------------------------------------------------------
// 回復の泉
// ---------------------------------------------------------------------

// 力尽きた時に、最後に触れた泉から満タンで再開する。岩や扉の状態はそのまま残す
function respawnAtSpring() {
  const p = G.player;
  p.x = p.spring.respawnX;
  p.z = p.spring.respawnZ;
  p.y = 0;
  p.vy = 0;
  p.kx = 0;
  p.kz = 0;
  p.hp = CONFIG.HP_MAX;
  p.ammo = CONFIG.TANK_MAX;
  // 再開した直後にやられ直さないよう、飛んでいる弾を消し、敵を巣に戻す
  G.shots = [];
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    e.x = e.homeX;
    e.z = e.homeZ;
    setEnemyState(e, 'idle', 0);
  }
  emit('respawn', p.x, p.y, p.z, null);
}

// 泉の更新。溜まりに近づくと残量と体力が満タンに戻り、その泉が中間地点になる
function updateSprings() {
  const p = G.player;
  for (let i = 0; i < G.springs.length; i++) {
    const sp = G.springs[i];
    const dx = p.x - sp.x;
    const dz = p.z - sp.z;
    if (Math.sqrt(dx * dx + dz * dz) >= CONFIG.SPRING_RADIUS) { continue; }
    p.spring = sp;
    const needAmmo = p.ammo < CONFIG.TANK_MAX;
    const needHp = p.hp < CONFIG.HP_MAX - CONFIG.HP_EPSILON;
    // 満タンの時は何もしない（演出が鳴り続けないように）
    if (needAmmo || needHp) {
      p.ammo = CONFIG.TANK_MAX;
      p.hp = CONFIG.HP_MAX;
      emit('spring', sp.x, 0, sp.z, null);
    }
  }
}

// ---------------------------------------------------------------------
// プレイヤー
// ---------------------------------------------------------------------

// 視線の向き（単位ベクトル）
function viewDir(p) {
  const cp = Math.cos(p.pitch);
  return { x: -Math.sin(p.yaw) * cp, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cp };
}

// パッドの狙い補助。照準の近くに敵がいれば、視点の速さに掛ける倍率を返す（いなければ 1）
function aimAssistFactor() {
  const p = G.player;
  const d = viewDir(p);
  const cosLimit = Math.cos(CONFIG.AIM_ASSIST_ANGLE_DEG * Math.PI / 180);
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (!e.alive) { continue; }
    const ex = e.x - p.x;
    const ey = CONFIG.ENEMY_RADIUS - (p.y + CONFIG.EYE_HEIGHT);
    const ez = e.z - p.z;
    const len = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (len > CONFIG.AIM_ASSIST_RANGE || len <= 0) { continue; }
    // 視線と敵の方向のなす角を内積で比べる
    const dot = (ex * d.x + ey * d.y + ez * d.z) / len;
    if (dot >= cosLimit) { return CONFIG.AIM_ASSIST_SLOW; }
  }
  return 1;
}

// 穴のマスか（足場が出ているかどうかは問わない）
function isPitCell(cx, cz) {
  const c = getCell(cx, cz);
  if (c !== null && c.type === 'P') { return true; }
  return false;
}

// プレイヤーが歩けないマスか（塞がっている、または登れない高さの段差）
function playerBlocked(cx, cz) {
  if (isCellSolid(cx, cz)) { return true; }
  if (floorY(cx, cz) > G.player.y + CONFIG.STEP_HEIGHT) { return true; }
  return false;
}

// プレイヤーの更新。input は { moveX, moveZ, lookX, lookY, fire, usingPad }
// lookX, lookY はこのフレームで回す角度（ラジアン）
function updatePlayer(dt, input) {
  const p = G.player;

  // ---- 視点 ----
  let lookScale = 1;
  // 狙い補助はパッドで視点を動かしている時だけ効かせる
  if (input.usingPad) { lookScale = aimAssistFactor(); }
  p.yaw -= input.lookX * lookScale;
  p.pitch = clamp(p.pitch - input.lookY * lookScale, -CONFIG.PITCH_LIMIT_RAD, CONFIG.PITCH_LIMIT_RAD);

  // ---- 移動 ----
  // 入力の長さが1を超えないようにする（斜め移動が速くならないように）
  let mx = input.moveX;
  let mz = input.moveZ;
  const mlen = Math.sqrt(mx * mx + mz * mz);
  if (mlen > 1) { mx /= mlen; mz /= mlen; }
  // 前と右の向き（水平だけ）
  const fx = -Math.sin(p.yaw);
  const fz = -Math.cos(p.yaw);
  const rx = Math.cos(p.yaw);
  const rz = -Math.sin(p.yaw);
  const vx = (fx * mz + rx * mx) * CONFIG.PLAYER_SPEED + p.kx;
  const vz = (fz * mz + rz * mx) * CONFIG.PLAYER_SPEED + p.kz;
  moveCircle(p, vx * dt, vz * dt, CONFIG.PLAYER_RADIUS, playerBlocked);
  // 吹き飛びは時間とともに弱める
  const damp = Math.max(0, 1 - CONFIG.KNOCKBACK_DAMPING * dt);
  p.kx *= damp;
  p.kz *= damp;

  // ---- 落下と着地 ----
  const cx = cellIndex(p.x);
  const cz = cellIndex(p.z);
  const floor = floorY(cx, cz);
  p.vy -= CONFIG.GRAVITY * dt;
  p.y += p.vy * dt;
  if (p.y <= floor) {
    p.y = floor;
    p.vy = 0;
    const cell = getCell(cx, cz);
    if (floor <= -CONFIG.PIT_DEPTH + CONFIG.PIT_LAND_EPSILON) {
      // 穴の底に着いた。ダメージを受けて、最後に立っていた安全な場所へ戻す
      if (CONFIG.RESPAWN_AT_SPRING && p.spring !== null) {
        // 泉に触れていれば、最後に触れた泉（中間地点）から再開する
        p.x = p.spring.respawnX;
        p.z = p.spring.respawnZ;
      } else {
        p.x = p.safeX;
        p.z = p.safeZ;
      }
      p.y = 0;
      emit('fall', p.x, p.y, p.z, null);
      damagePlayer(CONFIG.PIT_FALL_DAMAGE, p.x, p.z, 0, true);
    } else if (cell !== null && cell.type !== 'P' && !circleBlocked(p.x, p.z, CONFIG.PIT_SAFE_MARGIN, isPitCell)) {
      // 穴から十分離れた普通の床に立っている間だけ、安全な場所を覚える（足場の上や穴のふちは覚えない）
      p.safeX = p.x;
      p.safeZ = p.z;
    }
  }

  // ---- 無敵時間 ----
  if (p.invuln > 0) { p.invuln -= dt; }

  // ---- 射撃 ----
  if (p.shotCooldown > 0) { p.shotCooldown -= dt; }
  if (input.fire && p.shotCooldown <= 0) {
    if (p.ammo > 0) {
      fireShot();
    } else {
      emit('empty', p.x, p.y, p.z, null);
      p.shotCooldown = CONFIG.SHOT_INTERVAL_SEC;
    }
  }

  // ---- 出口 ----
  const here = getCell(cellIndex(p.x), cellIndex(p.z));
  if (here !== null && here.type === 'E' && G.mode === 'play') {
    G.mode = 'clear';
    emit('clear', p.x, p.y, p.z, null);
  }
}

// スライムを1発撃つ
function fireShot() {
  const p = G.player;
  const d = viewDir(p);
  const rx = Math.cos(p.yaw);
  const rz = -Math.sin(p.yaw);
  const eyeY = p.y + CONFIG.EYE_HEIGHT;
  // 発射位置は目から少し右下前（タンクの口の位置）
  let sx = p.x + d.x * CONFIG.SHOT_MUZZLE_FORWARD + rx * CONFIG.SHOT_MUZZLE_RIGHT;
  let sy = eyeY + d.y * CONFIG.SHOT_MUZZLE_FORWARD - CONFIG.SHOT_MUZZLE_DOWN;
  let sz = p.z + d.z * CONFIG.SHOT_MUZZLE_FORWARD + rz * CONFIG.SHOT_MUZZLE_RIGHT;
  // 壁に密着していて発射位置が岩の中になる時は、目の位置から撃つ（弾が壁の中に出るのを防ぐ）
  if (isSolidPoint(sx, sy, sz)) {
    sx = p.x;
    sy = eyeY;
    sz = p.z;
  }
  G.shots.push({
    id: G.nextId++,
    x: sx, y: sy, z: sz,
    vx: d.x * CONFIG.SHOT_SPEED, vy: d.y * CONFIG.SHOT_SPEED, vz: d.z * CONFIG.SHOT_SPEED,
    life: CONFIG.SHOT_MAX_LIFE_SEC,
  });
  p.ammo -= 1;
  p.shotCooldown = CONFIG.SHOT_INTERVAL_SEC;
  G.stats.shots++;
  emit('shot', sx, sy, sz, null);
}

// ---------------------------------------------------------------------
// 飛んでいるスライム
// ---------------------------------------------------------------------

// 弾が壁・床・天井に着いた時の処理。px,py,pz は直前の（岩の外の）位置、x,y,z は岩に入った位置
function landShot(px, py, pz, x, y, z, s) {
  // どの軸の動きで岩に入ったかを調べて、面の向きを決める
  let nx = 0;
  let ny = 0;
  let nz = 0;
  if (isSolidPoint(x, py, pz)) {
    nx = -Math.sign(x - px);
  } else if (isSolidPoint(px, y, pz)) {
    ny = -Math.sign(y - py);
  } else if (isSolidPoint(px, py, z)) {
    nz = -Math.sign(z - pz);
  } else {
    // 角に斜めに入った時は、一番速い軸の面に付いたことにする
    const avx = Math.abs(s.vx);
    const avy = Math.abs(s.vy);
    const avz = Math.abs(s.vz);
    if (avx >= avy && avx >= avz) {
      nx = -Math.sign(s.vx);
    } else if (avy >= avz) {
      ny = -Math.sign(s.vy);
    } else {
      nz = -Math.sign(s.vz);
    }
  }
  // 岩の外と中の間を半分ずつ詰めて、表面ぎりぎりの点を求める
  let ax = px;
  let ay = py;
  let az = pz;
  let bx = x;
  let by = y;
  let bz = z;
  for (let i = 0; i < CONFIG.SHOT_BISECT_STEPS; i++) {
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const mz = (az + bz) / 2;
    if (isSolidPoint(mx, my, mz)) {
      bx = mx; by = my; bz = mz;
    } else {
      ax = mx; ay = my; az = mz;
    }
  }
  // すでにあるかたまりのすぐ近くに着いたなら、重ねたことにする
  const near = findBlobNear(ax, ay, az);
  if (near !== null) {
    addSlimeToBlob(near);
    emit('splat', near.vx, near.vy, near.vz, null);
  } else {
    const b = createBlob(ax, ay, az, nx, ny, nz);
    emit('splat', b.vx, b.vy, b.vz, null);
  }
}

// その点に当たるかたまりを探す（一番近いもの。無ければ null）
function findBlobNear(x, y, z) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < G.blobs.length; i++) {
    const b = G.blobs[i];
    const d = dist3(x, y, z, b.x, b.y, b.z);
    if (d < blobHitRadius(b) && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

// 飛んでいる弾全部の更新
function updateShots(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i];
    s.life -= dt;
    let done = false;
    if (s.life <= 0) { done = true; }
    // 速い弾が薄い物を飛び越えないように、短い距離ごとに刻んで進める
    const speed = Math.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz);
    const steps = Math.max(1, Math.ceil(speed * dt / CONFIG.SHOT_SUBSTEP_LEN));
    const h = dt / steps;
    for (let k = 0; k < steps && !done; k++) {
      s.vy -= CONFIG.SHOT_GRAVITY * h;
      const nx = s.x + s.vx * h;
      const ny = s.y + s.vy * h;
      const nz = s.z + s.vz * h;

      // 敵に当たったか
      for (let e = 0; e < G.enemies.length && !done; e++) {
        const en = G.enemies[e];
        if (!en.alive) { continue; }
        if (dist3(nx, ny, nz, en.x, CONFIG.ENEMY_RADIUS, en.z) < CONFIG.ENEMY_RADIUS + CONFIG.SHOT_RADIUS) {
          addSlimeToEnemy(en);
          emit('splat', nx, ny, nz, null);
          done = true;
        }
      }
      if (done) { break; }

      // すでにあるかたまりに直接当たったか（上に重ねる）
      const hitBlob = findBlobNear(nx, ny, nz);
      if (hitBlob !== null) {
        addSlimeToBlob(hitBlob);
        emit('splat', hitBlob.vx, hitBlob.vy, hitBlob.vz, null);
        done = true;
        break;
      }

      // 壁・床・天井に着いたか
      if (isSolidPoint(nx, ny, nz)) {
        landShot(s.x, s.y, s.z, nx, ny, nz, s);
        done = true;
        break;
      }
      s.x = nx;
      s.y = ny;
      s.z = nz;
    }
    if (done) { G.shots.splice(i, 1); }
  }
}

// ---------------------------------------------------------------------
// 敵
// ---------------------------------------------------------------------

// 敵にスライムを1個くっつける。限界に達したら爆発待ちに入る
function addSlimeToEnemy(e) {
  if (e.warn >= 0) { return; }
  e.slimes.push(CONFIG.SLIME_MELT_SEC);
  if (e.slimes.length >= CONFIG.ENEMY_EXPLODE_COUNT) {
    e.warn = CONFIG.EXPLODE_WARN_SEC;
    emit('warn', e.x, CONFIG.ENEMY_RADIUS, e.z, null);
  }
}

// 敵が歩けないマスか（塞がっているマスと、穴のマス。足場が出ていても渡らない）
function enemyBlocked(cx, cz) {
  if (isCellSolid(cx, cz)) { return true; }
  const c = getCell(cx, cz);
  if (c !== null && c.type === 'P') { return true; }
  return false;
}

// 敵の状態を切り替える
function setEnemyState(e, state, sec) {
  e.state = state;
  e.stateTime = sec;
}

// 敵1体の更新
function updateEnemy(e, dt) {
  const p = G.player;

  // ---- くっついたスライム ----
  if (e.warn >= 0) {
    // 爆発待ち。時間が来たら敵ごと爆発する
    e.warn -= dt;
    if (e.warn <= 0) {
      killEnemy(e);
      explode(e.x, CONFIG.ENEMY_RADIUS, e.z, e);
      return;
    }
  } else {
    meltSlimes(e.slimes, dt);
  }

  // ---- 動き ----
  let dx = p.x - e.x;
  let dz = p.z - e.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist > 0) { dx /= dist; dz /= dist; }
  e.stateTime -= dt;

  if (e.state === 'idle') {
    // うろつく。一定時間ごとに向きを変え、巣から離れすぎたら巣へ戻る向きにする
    if (e.stateTime <= 0) {
      const ang = hash2(e.x + G.time, e.z - G.time) * Math.PI * 2;
      e.dirX = Math.cos(ang);
      e.dirZ = Math.sin(ang);
      e.stateTime = CONFIG.ENEMY_WANDER_TURN_SEC;
    }
    const hx = e.homeX - e.x;
    const hz = e.homeZ - e.z;
    const hd = Math.sqrt(hx * hx + hz * hz);
    if (hd > CONFIG.ENEMY_WANDER_RADIUS) {
      e.dirX = hx / hd;
      e.dirZ = hz / hd;
    }
    moveCircle(e, e.dirX * CONFIG.ENEMY_WANDER_SPEED * dt, e.dirZ * CONFIG.ENEMY_WANDER_SPEED * dt, CONFIG.ENEMY_RADIUS, enemyBlocked);
    // 近づいたら気づく（光とは無関係に、距離だけで決める）
    if (dist < CONFIG.ENEMY_SENSE_RADIUS) { setEnemyState(e, 'chase', 0); }
  } else if (e.state === 'chase') {
    // プレイヤーへまっすぐ近づく
    e.dirX = dx;
    e.dirZ = dz;
    moveCircle(e, dx * CONFIG.ENEMY_CHASE_SPEED * dt, dz * CONFIG.ENEMY_CHASE_SPEED * dt, CONFIG.ENEMY_RADIUS, enemyBlocked);
    if (dist > CONFIG.ENEMY_LOSE_RADIUS) {
      setEnemyState(e, 'idle', 0);
    } else if (dist < CONFIG.ENEMY_LUNGE_RANGE) {
      // 体当たりの構えに入る。突進の向きはこの時点のプレイヤーの方向で決める（横に動けば避けられる）
      setEnemyState(e, 'windup', CONFIG.ENEMY_WINDUP_SEC);
      emit('windup', e.x, CONFIG.ENEMY_RADIUS, e.z, null);
    }
  } else if (e.state === 'windup') {
    if (e.stateTime <= 0) { setEnemyState(e, 'dash', CONFIG.ENEMY_DASH_SEC); }
  } else if (e.state === 'dash') {
    // 構えた時の向きへ突進する
    moveCircle(e, e.dirX * CONFIG.ENEMY_DASH_SPEED * dt, e.dirZ * CONFIG.ENEMY_DASH_SPEED * dt, CONFIG.ENEMY_RADIUS, enemyBlocked);
    if (e.stateTime <= 0) { setEnemyState(e, 'rest', CONFIG.ENEMY_REST_SEC); }
  } else if (e.state === 'rest') {
    if (e.stateTime <= 0) { setEnemyState(e, 'chase', 0); }
  }
  e.faceYaw = Math.atan2(e.dirX, e.dirZ);

  // ---- 体当たりが当たったか ----
  // 休んでいる間は当たらない（ぶつかった直後に連続で当たるのを防ぐ）
  const touch = CONFIG.ENEMY_RADIUS + CONFIG.PLAYER_RADIUS + CONFIG.ENEMY_TOUCH_MARGIN;
  const onSameLevel = p.y > -CONFIG.STEP_HEIGHT;
  if (e.state !== 'rest' && dist < touch && onSameLevel && p.invuln <= 0) {
    damagePlayer(CONFIG.ENEMY_TACKLE_DAMAGE, e.x, e.z, CONFIG.ENEMY_TACKLE_KNOCKBACK, false);
    setEnemyState(e, 'rest', CONFIG.ENEMY_REST_SEC);
  }
}

// ---------------------------------------------------------------------
// 蝶
// ---------------------------------------------------------------------

// 蝶から見えていて一番近い、光っているかたまりを探す（無ければ null）
function findLightFor(b) {
  let best = null;
  let bestD = CONFIG.BUTTERFLY_ATTRACT_RADIUS;
  for (let i = 0; i < G.blobs.length; i++) {
    const blob = G.blobs[i];
    const d = dist3(b.x, b.y, b.z, blob.x, blob.y, blob.z);
    if (d >= bestD) { continue; }
    // 壁の向こうの光には寄らない（壁に突っ込み続けるのを防ぐ）
    const lx = blob.x + blob.nx * CONFIG.BUTTERFLY_LIGHT_OFFSET;
    const ly = blob.y + blob.ny * CONFIG.BUTTERFLY_LIGHT_OFFSET;
    const lz = blob.z + blob.nz * CONFIG.BUTTERFLY_LIGHT_OFFSET;
    if (!hasLineOfSight(b.x, b.y, b.z, lx, ly, lz, CONFIG.BUTTERFLY_SIGHT_SAMPLES)) { continue; }
    best = blob;
    bestD = d;
  }
  return best;
}

// 蝶1匹の更新
function updateButterfly(b, dt) {
  const p = G.player;

  // ---- 回る中心を決める（光があれば光のそば、無ければ巣） ----
  let cx = b.homeX;
  let cy = b.homeY;
  let cz = b.homeZ;
  const light = findLightFor(b);
  b.atLight = false;
  if (light !== null) {
    cx = light.x + light.nx * CONFIG.BUTTERFLY_LIGHT_OFFSET;
    cy = light.y + light.ny * CONFIG.BUTTERFLY_LIGHT_OFFSET;
    cz = light.z + light.nz * CONFIG.BUTTERFLY_LIGHT_OFFSET;
    b.atLight = true;
  }

  // ---- 中心の周りを回る目標点へ、ゆるく向かう ----
  b.phase += CONFIG.BUTTERFLY_ORBIT_SPEED * dt;
  const tx = cx + Math.cos(b.phase) * CONFIG.BUTTERFLY_ORBIT_RADIUS;
  const ty = cy + Math.sin(b.phase * 2) * CONFIG.BUTTERFLY_BOB_HEIGHT;
  const tz = cz + Math.sin(b.phase) * CONFIG.BUTTERFLY_ORBIT_RADIUS;
  let dx = tx - b.x;
  let dy = ty - b.y;
  let dz = tz - b.z;
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (len > 0) {
    // 目標に近い時は減速して、行き過ぎて震えるのを防ぐ
    const want = Math.min(CONFIG.BUTTERFLY_SPEED, len * CONFIG.BUTTERFLY_STEER);
    dx = dx / len * want;
    dy = dy / len * want;
    dz = dz / len * want;
  }
  const steer = Math.min(1, CONFIG.BUTTERFLY_STEER * dt);
  b.vx += (dx - b.vx) * steer;
  b.vy += (dy - b.vy) * steer;
  b.vz += (dz - b.vz) * steer;
  // 岩に入る軸の動きだけ止める
  if (!isSolidPoint(b.x + b.vx * dt, b.y, b.z)) { b.x += b.vx * dt; } else { b.vx = 0; }
  if (!isSolidPoint(b.x, b.y + b.vy * dt, b.z)) { b.y += b.vy * dt; } else { b.vy = 0; }
  if (!isSolidPoint(b.x, b.y, b.z + b.vz * dt)) { b.z += b.vz * dt; } else { b.vz = 0; }

  // ---- 回収 ----
  const d = dist3(b.x, b.y, b.z, p.x, p.y + CONFIG.CHEST_HEIGHT, p.z);
  if (d < CONFIG.BUTTERFLY_COLLECT_RADIUS) {
    const needAmmo = p.ammo < CONFIG.TANK_MAX;
    const needHp = p.hp < CONFIG.HP_MAX - CONFIG.HP_EPSILON;
    // 残量も体力も満タンなら取らずに残す（無駄に消えないように。定数で切り替えられる）
    if (needAmmo || needHp || CONFIG.BUTTERFLY_COLLECT_WHEN_FULL) {
      b.alive = false;
      p.ammo = Math.min(CONFIG.TANK_MAX, p.ammo + CONFIG.BUTTERFLY_AMMO_REFILL);
      p.hp = Math.min(CONFIG.HP_MAX, p.hp + CONFIG.BUTTERFLY_HP_REFILL);
      G.stats.collected++;
      emit('collect', b.x, b.y, b.z, null);
    }
  }
}

// ---------------------------------------------------------------------
// 仕掛け
// ---------------------------------------------------------------------

// そのマスに誰か（プレイヤーか敵）がいるか。扉が人を挟まないようにするために使う
function someoneInCell(cx, cz) {
  const p = G.player;
  const r = CONFIG.PLAYER_RADIUS;
  // 体の一部でもマスにかかっていれば「いる」とする
  if (cellIndex(p.x - r) <= cx && cellIndex(p.x + r) >= cx && cellIndex(p.z - r) <= cz && cellIndex(p.z + r) >= cz) { return true; }
  for (let i = 0; i < G.enemies.length; i++) {
    const e = G.enemies[i];
    if (!e.alive) { continue; }
    if (cellIndex(e.x) === cx && cellIndex(e.z) === cz) { return true; }
  }
  return false;
}

// 仕掛け全部の更新
function updateDevices(dt) {
  for (let i = 0; i < G.devices.length; i++) {
    const d = G.devices[i];
    // スイッチにスライムが当たっているか（当たったと数える距離の中にあるか）を調べる
    let lit = false;
    for (let k = 0; k < G.blobs.length; k++) {
      const b = G.blobs[k];
      if (dist3(b.x, b.y, b.z, d.sensorPos.x, d.sensorPos.y, d.sensorPos.z) < CONFIG.SENSOR_RADIUS) { lit = true; }
    }
    if (lit !== d.lit) {
      d.lit = lit;
      emit('device', d.sensorPos.x, d.sensorPos.y, d.sensorPos.z, d);
    }
    // 動く向きを決める。扉は、通り抜け中の人を挟まないよう、マスに誰かいる間は開けたままにする
    let wantOpen = d.lit;
    if (d.kind === 'door' && !wantOpen) {
      for (let k = 0; k < d.cells.length; k++) {
        if (someoneInCell(d.cells[k][0], d.cells[k][1])) { wantOpen = true; }
      }
    }
    const step = dt / CONFIG.DEVICE_MOVE_SEC;
    if (wantOpen) {
      d.open = Math.min(1, d.open + step);
    } else {
      d.open = Math.max(0, d.open - step);
    }
  }
}

// ---------------------------------------------------------------------
// ヒント
// ---------------------------------------------------------------------
function updateHints(dt) {
  const p = G.player;
  const cx = cellIndex(p.x);
  const cz = cellIndex(p.z);
  for (let i = 0; i < G.hints.length; i++) {
    const h = G.hints[i];
    if (!h.shown && h.cx === cx && h.cz === cz) {
      h.shown = true;
      G.hintText = h.text;
      G.hintTimer = CONFIG.HINT_SHOW_SEC;
    }
  }
  if (G.hintTimer > 0) { G.hintTimer -= dt; }
}

// ---------------------------------------------------------------------
// 1フレームぶんの更新（プレイ中だけ進む）
// ---------------------------------------------------------------------
function updateGame(dtRaw, input) {
  if (G.mode !== 'play') { return; }
  // 処理落ちで一気に進んで壁を抜けないよう、1回で進める時間に上限を付ける
  const dt = Math.min(dtRaw, CONFIG.MAX_DT);
  G.time += dt;
  updatePlayer(dt, input);
  updateSprings();
  updateShots(dt);
  updateBlobs(dt);
  for (let i = 0; i < G.enemies.length; i++) {
    if (G.enemies[i].alive && G.mode === 'play') { updateEnemy(G.enemies[i], dt); }
  }
  for (let i = 0; i < G.butterflies.length; i++) {
    if (G.butterflies[i].alive) { updateButterfly(G.butterflies[i], dt); }
  }
  updateDevices(dt);
  updateHints(dt);
}

// node で検証する時のための書き出し（ブラウザでは module が無いので何もしない）
if (typeof module !== 'undefined') {
  module.exports = {
    CONFIG: CONFIG, STAGE: STAGE, G: G, resetGame: resetGame, updateGame: updateGame,
    isSolidPoint: isSolidPoint, isCellSolid: isCellSolid, floorY: floorY, cellCenter: cellCenter,
    slimeStrength: slimeStrength, dangerLevel: dangerLevel, viewDir: viewDir, aimAssistFactor: aimAssistFactor,
    explode: explode, createBlob: createBlob, addSlimeToBlob: addSlimeToBlob, addSlimeToEnemy: addSlimeToEnemy,
  };
}
