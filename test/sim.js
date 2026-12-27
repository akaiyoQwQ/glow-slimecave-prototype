// ロジックだけを node で回して、決めた数値どおりに動くかを確かめる
const L = require('../src/logic.js');
const C = L.CONFIG;
const G = L.G;
const DT = 1 / 60;
let fails = 0;
function check(name, cond, detail) {
  let mark = 'OK  ';
  if (!cond) { mark = 'FAIL'; fails++; }
  console.log(mark, name, '|', detail);
}
function noInput() { return { moveX: 0, moveZ: 0, lookX: 0, lookY: 0, fire: false, usingPad: false }; }
function start() { L.resetGame(); G.mode = 'play'; G.enemies.forEach(function (e) { e.alive = false; }); }
function run(sec, input) { const n = Math.round(sec / DT); for (let i = 0; i < n; i++) { L.updateGame(DT, input || noInput()); } }
function fire() { const i = noInput(); i.fire = true; L.updateGame(DT, i); }
function place(cx, cz, yaw) { G.player.x = L.cellCenter(cx); G.player.z = L.cellCenter(cz); G.player.yaw = yaw; G.player.pitch = 0; }
const EAST = -Math.PI / 2, SOUTH = Math.PI, WEST = Math.PI / 2;

// 1) 地図
const w = L.STAGE.map[0].length;
check('地図の行の長さが揃っている', L.STAGE.map.every(function (r) { return r.length === w; }), w + '列 x ' + L.STAGE.map.length + '行');

// 2) 射出：開始地点から東の壁へ
start();
fire();
let t = 0;
const y0 = G.shots[0].y;
while (G.shots.length > 0 && t < 10) { L.updateGame(DT, noInput()); t += DT; }
check('弾が壁に張り付く', G.blobs.length === 1, '飛行 ' + t.toFixed(2) + '秒, 着弾 x=' + G.blobs[0].x.toFixed(2) + ' y=' + G.blobs[0].y.toFixed(2) + ' (発射高さ ' + y0.toFixed(2) + '), 面の向き nx=' + G.blobs[0].nx);
check('残量が1減る', G.player.ammo === C.TANK_MAX - 1, C.TANK_MAX + ' → ' + G.player.ammo);

// 2b) 放物線：広い所で水平に撃った時の到達距離
start(); place(4, 16, EAST); fire();
const sx = G.shots[0].x; t = 0;
while (G.shots.length > 0 && t < 10) { L.updateGame(DT, noInput()); t += DT; }
check('水平撃ちは床に落ちる', G.blobs.length === 1 && G.blobs[0].ny === 1, '到達距離 ' + (G.blobs[0].x - sx).toFixed(1) + 'm, 飛行 ' + t.toFixed(2) + '秒');

// 3) 射撃間隔
start(); place(4, 16, EAST);
let shotsIn2s = 0; const hold = noInput(); hold.fire = true;
for (let i = 0; i < 120; i++) { const before = G.stats.shots; L.updateGame(DT, hold); shotsIn2s += G.stats.shots - before; }
check('射撃間隔', shotsIn2s === Math.ceil(2 / C.SHOT_INTERVAL_SEC), '2秒間で ' + shotsIn2s + '発（間隔 ' + C.SHOT_INTERVAL_SEC + '秒）');

// 4) 重ねて爆発：色の段階と爆発までの時間（岩 R(4,2) を 2マス手前から）
start(); place(6, 8, EAST);
const levels = [];
for (let n = 1; n <= C.SLIME_EXPLODE_COUNT; n++) {
  fire(); run(1.0);
  const b = G.blobs[0];
  if (b) { levels.push(b.slimes.length + ':' + L.dangerLevel(b.slimes.length, C.SLIME_EXPLODE_COUNT, b.warn >= 0)); }
}
check('重ねた数と危険の段階（0黄 1橙 2赤 3白）', levels.join(' ') === '1:0 2:0 3:1 4:2 5:3', levels.join(' '));
const distToBlob = G.blobs[0].x - G.player.x;
const hpBefore = G.player.hp;
run(C.EXPLODE_WARN_SEC + 0.1);
check('5個で爆発して岩が壊れる', G.stats.explosions === 1 && !G.rocks[0].alive, '爆発 ' + G.stats.explosions + '回, 岩 alive=' + G.rocks[0].alive);
check('離れていれば自爆しない', G.player.hp === hpBefore, 'スライムまで ' + distToBlob.toFixed(1) + 'm（半径 ' + C.EXPLOSION_RADIUS + 'm）, 体力 ' + hpBefore + ' → ' + G.player.hp);
check('岩のマスが通れるようになる', !L.isCellSolid(8, 8), 'isCellSolid(8,8)=' + L.isCellSolid(8, 8));

// 4b) 近くで爆発すると自爆
start(); place(7, 8, EAST);
for (let n = 0; n < C.SLIME_EXPLODE_COUNT; n++) { fire(); run(0.5); }
run(C.EXPLODE_WARN_SEC + 0.1);
check('近いと自爆ダメージ', Math.abs(G.player.hp - (C.HP_MAX - C.SELF_EXPLODE_DAMAGE)) < 1e-9, '体力 1 → ' + G.player.hp + '（自爆 ' + C.SELF_EXPLODE_DAMAGE + '）');

// 5) 溶ける
start(); place(4, 16, EAST); G.player.pitch = -0.6; fire(); run(1.5);
const born = G.time; let gone = -1;
while (G.time < 60) { L.updateGame(DT, noInput()); if (G.blobs.length === 0) { gone = G.time; break; } }
check('1個は約30秒で溶ける', Math.abs((gone - born) - C.SLIME_MELT_SEC) < 2, '消えるまで ' + (gone - born).toFixed(1) + '秒（着弾までの時間を含む）');
start(); place(2, 2, EAST);
fire(); run(10); fire(); run(10); fire(); run(1);
const c3 = G.blobs[0].slimes.length; run(11); const c2 = G.blobs[0].slimes.length; run(10); const c1 = G.blobs[0].slimes.length;
check('溶けると重ねた数も減る', c3 === 3 && c2 === 2 && c1 === 1, '3個目の直後 ' + c3 + '個 → 11秒後 ' + c2 + '個 → さらに10秒後 ' + c1 + '個');

// 6) 蝶
start();
const bf = G.butterflies[0];
G.player.x = bf.x; G.player.z = bf.z; run(0.1);
check('満タンでは蝶を取らない', bf.alive, 'alive=' + bf.alive);
G.butterflies.forEach(function (b) { if (b !== bf) { b.alive = false; } }); G.player.ammo = 7; G.player.hp = 0.5; G.player.x = bf.x; G.player.z = bf.z; bf.y = C.CHEST_HEIGHT; run(0.05);
check('蝶1匹で残量+5・体力+1/4', G.player.ammo === 7 + C.BUTTERFLY_AMMO_REFILL && G.player.hp === 0.5 + C.BUTTERFLY_HP_REFILL, '残量 7 → ' + G.player.ammo + ', 体力 0.5 → ' + G.player.hp);

// 6b) 蝶が光に集まる
start(); place(2, 6, 0); fire(); run(8);
const near = G.butterflies.filter(function (b) { return b.atLight; }).length;
const bb = G.butterflies.find(function (b) { return b.atLight; });
let dLight = -1;
if (bb) { dLight = Math.hypot(bb.x - G.blobs[0].x, bb.y - G.blobs[0].y, bb.z - G.blobs[0].z); }
check('蝶が光るスライムに集まる', near >= 2 && dLight < 3, '集まった数 ' + near + '匹, 光までの距離 ' + dLight.toFixed(2) + 'm');

// 7) 敵
start();
G.rocks[0].alive = false; const en = G.enemies[0]; en.alive = true; en.state = 'rest'; en.stateTime = 999;
G.player.x = en.x - 8; G.player.z = en.z; G.player.yaw = EAST; G.player.ammo = 10;
for (let n = 0; n < C.ENEMY_EXPLODE_COUNT; n++) { fire(); run(1.0); }
const stuck = en.slimes.length;
run(C.EXPLODE_WARN_SEC + 0.1);
check('敵に5個で敵ごと爆発', stuck === 5 && !en.alive && G.stats.kills === 1, '付いた数 ' + stuck + ', alive=' + en.alive);
check('撃破で5発補充', G.player.ammo === 10 - 5 + C.ENEMY_KILL_REFILL, '残量 10 → 5 → ' + G.player.ammo);
start();
const e2 = G.enemies[0]; e2.alive = true; G.player.x = e2.x - 6; G.player.z = e2.z;
let hitAt = -1; const log = [];
for (let i = 0; i < 600 && hitAt < 0; i++) { L.updateGame(DT, noInput()); if (log[log.length - 1] !== e2.state) { log.push(e2.state); } if (G.player.hp < 1) { hitAt = G.time; } }
check('敵が近づいて体当たり', Math.abs(G.player.hp - (1 - C.ENEMY_TACKLE_DAMAGE)) < 1e-9, '状態の流れ ' + log.join('→') + ', ' + hitAt.toFixed(2) + '秒で命中, 体力 1 → ' + G.player.hp);
run(0.5); const hpAfter = G.player.hp;
check('当たった直後は連続で当たらない', hpAfter === 1 - C.ENEMY_TACKLE_DAMAGE, '0.5秒後の体力 ' + hpAfter);

// 8) 扉
start(); place(10, 9, SOUTH); G.player.pitch = 0.25; G.player.z -= 1.0;
const door = G.devices[0];
check('扉は最初閉じている', L.isCellSolid(11, 10), 'open=' + door.open);
fire(); run(1.0);
const dS = Math.hypot(G.blobs[0].x - door.sensorPos.x, G.blobs[0].y - door.sensorPos.y, G.blobs[0].z - door.sensorPos.z);
run(C.DEVICE_MOVE_SEC + 0.1);
check('スイッチに当てると扉が開く', door.lit && !L.isCellSolid(11, 10), 'スライムと結晶の距離 ' + dS.toFixed(2) + 'm（反応 ' + C.SENSOR_RADIUS + 'm）, open=' + door.open.toFixed(2));
run(C.SLIME_MELT_SEC + 2);
check('光が消えると扉が閉じる', !door.lit && L.isCellSolid(11, 10), 'open=' + door.open.toFixed(2));

// 8b) スイッチから離れた所では開かない
start(); place(10, 9, SOUTH); G.player.pitch = 0.25; G.player.z -= 1.0; G.player.x -= 1.5; fire(); run(1.0 + C.DEVICE_MOVE_SEC);
const dFar = Math.hypot(G.blobs[0].x - G.devices[0].sensorPos.x, G.blobs[0].y - G.devices[0].sensorPos.y, G.blobs[0].z - G.devices[0].sensorPos.z);
check('スイッチから離れた所では開かない', !G.devices[0].lit && L.isCellSolid(11, 10), 'スライムとスイッチの距離 ' + dFar.toFixed(2) + 'm（反応 ' + C.SENSOR_RADIUS + 'm）, open=' + G.devices[0].open);

// 9) 足場と穴
start(); place(12, 13, SOUTH);
const fwd = noInput(); fwd.moveZ = 1;
run(1.2, fwd);
check('足場なしで進むと穴に落ちて戻される', Math.abs(G.player.hp - (1 - C.PIT_FALL_DAMAGE)) < 1e-9 && G.player.z < 14 * C.CELL - 1, '体力 1 → ' + G.player.hp + ', 戻った z=' + G.player.z.toFixed(2) + '（穴の手前は z<' + 14 * C.CELL + '）');
start(); place(11, 13, SOUTH); G.player.pitch = 0.25; G.player.z -= 1.0; fire(); run(1.0 + C.DEVICE_MOVE_SEC);
const bridge = G.devices[1];
check('スイッチに当てると足場が出る', bridge.lit && L.floorY(12, 14) === 0, 'open=' + bridge.open.toFixed(2) + ', 床の高さ ' + L.floorY(12, 14));
place(12, 13, SOUTH); run(3.0, fwd);
check('足場を渡れる', G.player.hp === 1 && G.player.z > 16 * C.CELL, '体力 ' + G.player.hp + ', z=' + G.player.z.toFixed(1) + '（穴の先は z>' + 16 * C.CELL + '）');

// 10) 狙い補助
start(); const e3 = G.enemies[1]; e3.alive = true; e3.state = 'rest'; e3.stateTime = 999;
G.player.x = e3.x - 8; G.player.z = e3.z; G.player.yaw = EAST; G.player.pitch = -0.1;
const fOn = L.aimAssistFactor(); G.player.yaw = EAST + 0.5; const fOff = L.aimAssistFactor();
check('狙い補助：敵の近くで減速', fOn === C.AIM_ASSIST_SLOW && fOff === 1, '敵に向けた時 ' + fOn + ' 倍, 外した時 ' + fOff + ' 倍');

// 11) 残量ゼロ
start(); place(4, 16, EAST); G.player.ammo = 1; fire(); run(0.5); fire();
check('残量ゼロでは撃てない', G.player.ammo === 0 && G.stats.shots === 1, '残量 ' + G.player.ammo + ', 撃った数 ' + G.stats.shots);

// 12) 出口
start(); place(2, 18, WEST); run(1.5, fwd);
check('出口に着くとクリア', G.mode === 'clear', 'mode=' + G.mode);

// 12b) 回復の泉
start(); const spA = G.springs[0], spB = G.springs[1];
check('満タンでは泉は何もしない', (function () { G.player.x = spA.x; G.player.z = spA.z + 1; run(0.1); return G.player.spring === spA; })(), '中間地点になった=' + (G.player.spring === spA));
start(); G.player.ammo = 0; G.player.hp = 0.25; G.player.x = spA.x; G.player.z = spA.z + C.SPRING_RADIUS + 0.5; run(0.1);
const farAmmo = G.player.ammo; G.player.z = spA.z + C.SPRING_RADIUS - 0.5; run(0.1);
check('泉で残量と体力が満タンに戻る', farAmmo === 0 && G.player.ammo === C.TANK_MAX && G.player.hp === C.HP_MAX, '範囲の外 残量 ' + farAmmo + ' → 中 残量 ' + G.player.ammo + ', 体力 0.25 → ' + G.player.hp);
start(); G.player.x = spB.x; G.player.z = spB.z + 1; run(0.1); place(12, 13, SOUTH); run(1.2, fwd);
check('泉に触れた後に穴へ落ちると泉から再開', Math.hypot(G.player.x - spB.respawnX, G.player.z - spB.respawnZ) < 3 && G.player.hp === C.HP_MAX, '戻った位置と泉の距離 ' + Math.hypot(G.player.x - spB.respawnX, G.player.z - spB.respawnZ).toFixed(2) + 'm, 体力 ' + G.player.hp + '（落下で減った分は泉で回復）');
start(); G.player.x = spB.x; G.player.z = spB.z + 1; run(0.1); place(4, 16, EAST); G.player.hp = 0.25; G.player.ammo = 3; L.explode(G.player.x, 1, G.player.z, null);
check('泉に触れた後に力尽きると泉から満タンで再開', G.mode === 'play' && G.player.hp === C.HP_MAX && G.player.ammo === C.TANK_MAX && Math.hypot(G.player.x - spB.respawnX, G.player.z - spB.respawnZ) < 0.01, 'mode=' + G.mode + ', 体力 ' + G.player.hp + ', 残量 ' + G.player.ammo);
start(); place(4, 16, EAST); G.player.hp = 0.25; L.explode(G.player.x, 1, G.player.z, null);
check('泉に触れていなければ最初からやり直し', G.mode === 'dead', 'mode=' + G.mode);

// 13) でたらめ操作を3分：壁抜け・異常な移動・数値の壊れが無いか
L.resetGame(); G.mode = 'play';
let seed = 12345;
function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
let inSolid = 0, jumps = 0, nan = 0, input = noInput(), frames = 0, deaths = 0;
for (let i = 0; i < 180 * 60; i++) {
  if (i % 30 === 0) { input = { moveX: rnd() * 2 - 1, moveZ: rnd() * 2 - 0.3, lookX: (rnd() - 0.5) * 0.1, lookY: (rnd() - 0.5) * 0.02, fire: rnd() < 0.5, usingPad: rnd() < 0.5 }; }
  const px = G.player.x, pz = G.player.z;
  L.updateGame(DT, input); frames++;
  if (G.mode !== 'play') { deaths++; L.resetGame(); G.mode = 'play'; continue; }
  const moved = Math.hypot(G.player.x - px, G.player.z - pz);
  // 穴から戻される時以外で、1コマに 0.5m を超える移動は異常
  if (moved > 0.5 && !G.events.some(function (e) { return e.type === 'fall'; })) { jumps++; }
  if (L.isCellSolid(Math.floor(G.player.x / C.CELL), Math.floor(G.player.z / C.CELL))) { inSolid++; }
  if (!isFinite(G.player.x + G.player.y + G.player.z + G.player.hp)) { nan++; }
  G.events.length = 0;
}
check('でたらめ操作3分', inSolid === 0 && jumps === 0 && nan === 0, frames + 'コマ, 壁の中 ' + inSolid + '回, 異常移動 ' + jumps + '回, 数値の壊れ ' + nan + '回, やり直し ' + deaths + '回');

console.log(fails === 0 ? 'ALL OK' : 'FAILS: ' + fails);
