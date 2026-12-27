'use strict';
// =====================================================================
// 見た目の調整値（ここを変えると絵と光の感触が変わる。ルールには影響しない）
// 色は 0xRRGGBB。
// =====================================================================
const VIEW = {
  // ---- カメラと画面 ----
  FOV_DEG: 75,                   // 視野の広さ（度）
  CAM_NEAR: 0.05,                // これより近い物は描かない（m）
  CAM_FAR: 70,                   // これより遠い物は描かない（m）
  MAX_PIXEL_RATIO: 1.5,          // 高精細画面での描画倍率の上限（下げると軽くなる）
  EXPOSURE: 1.15,                // 画面全体の明るさ（露出）
  FOG_DENSITY: 0.04,             // 闇の霧の濃さ。増やすと遠くが早く闇に沈む
  AMBIENT_INTENSITY: 0.02,       // 光が無い所のうっすらした明るさ。0 で真っ暗

  // ---- スライムの色（危険の段階） ----
  COLOR_YELLOW: 0xffd21e,        // 普段の色（象徴の黄色）
  COLOR_ORANGE: 0xff8a14,        // 限界に近い時の色
  COLOR_RED: 0xff2a10,           // 限界の1個前の色
  COLOR_WHITE: 0xfff4dc,         // 爆発直前の色

  // ---- スライムの光 ----
  LIGHT_POOL_SIZE: 8,            // 同時に本物の光として灯せる数（近い順に割り当てる）。増やすと重くなる
  SHADOW_LIGHT_COUNT: 3,         // そのうち影を落とす光の数。増やすと重くなる
  SHADOW_MAP_SIZE: 512,          // 影の細かさ（ピクセル）
  SHADOW_BIAS: -0.006,           // 影のちらつきを消すためのずらし量
  SLIME_LIGHT_INTENSITY: 14,     // スライム1個ぶんの光の強さ
  SLIME_LIGHT_RANGE: 13,         // 光が届く距離（m）
  SLIME_LIGHT_OFFSET: 0.45,      // 光源を面から浮かせる量（m）。面にめり込むと光が広がらないため
  WARN_LIGHT_BOOST: 2.2,         // 爆発直前の点滅で光を強める倍率
  LIGHT_FADE_RATE: 8,            // 光が点いたり消えたりする素早さ
  LIGHT_FREE_EPSILON: 0.05,      // 光がこれ未満まで弱まったら、別のスライムへ回せる
  SHOT_LIGHT_INTENSITY: 9,       // 飛んでいる弾の光の強さ
  PLAYER_LIGHT_INTENSITY: 14,    // 自分の周りの光（タンクの光）の強さ。残量ゼロで消える
  PLAYER_LIGHT_RANGE: 11,        // 自分の周りの光が届く距離（m）
  PLAYER_LIGHT_UP: 0.3,          // 自分の周りの光を、目からどれだけ上に置くか（m）
  PLAYER_LIGHT_BACK: 0.5,        // 同、どれだけ後ろに置くか（m）
  EXPLOSION_LIGHT_INTENSITY: 260, // 爆発の閃光の強さ
  EXPLOSION_LIGHT_RANGE: 26,     // 爆発の閃光が届く距離（m）
  EXPLOSION_LIGHT_SEC: 0.45,     // 爆発の閃光が消えるまでの秒数

  // ---- スライムの見た目 ----
  BLOB_RADIUS: 0.42,             // 張り付いたかたまりの基本の半径（m）
  BLOB_FLATTEN: 0.42,            // 面に押しつぶされた厚みの割合（1 で球）
  BLOB_MIN_SCALE: 0.3,           // 溶けきる直前の大きさの割合
  BLOB_EMISSIVE: 1.6,            // かたまり自体の発光の強さ
  BLOB_POP_SCALE: 0.45,          // 着弾時にぷるんと膨らむ量
  BLOB_POP_RATE: 5,              // ぷるんが収まる素早さ
  BLOB_DRIP_COUNT: 3,            // かたまりの周りに付ける小さな粒の数
  BLOB_DRIP_SIZE: 0.42,          // 小さな粒の大きさ（かたまりに対する割合）
  BLOB_DRIP_SPREAD: 1.05,        // 小さな粒を中心から離す量（かたまりの半径に対する割合）
  GLOW_SIZE: 2.4,                // 光のにじみ（かたまりの周りのぼんやり）の大きさ（m）
  GLOW_OPACITY: 0.55,            // 光のにじみの濃さ
  GLOW_OFFSET: 0.3,              // にじみを面から浮かせる量（m）
  SHOT_GLOW_SIZE: 1.3,           // 飛んでいる弾のにじみの大きさ（m）
  GLOW_TEX_SIZE: 128,            // にじみの画像の大きさ（ピクセル）

  // ---- 洞窟の岩肌 ----
  ROCK_SEG: 1,                   // 岩肌の面を割る細かさ（m）。小さいほど凸凹が細かく、重くなる
  ROCK_BUMP_BIG: 0.26,           // 大きなうねりの深さ（m）
  ROCK_BUMP_BIG_FREQ: 0.45,      // 大きなうねりの細かさ
  ROCK_BUMP_SMALL: 0.08,         // 細かい凸凹の深さ（m）
  ROCK_BUMP_SMALL_FREQ: 1.7,     // 細かい凸凹の細かさ
  ROCK_COLOR: 0x716c66,          // 岩の基本の色
  ROCK_COLOR_VARY: 0.45,         // 岩の色のばらつき（0 で一色）
  ROCK_COLOR_FREQ: 0.6,          // 色むらの細かさ
  FLOOR_SHADE: 0.8,              // 床の色の暗さの割合
  ROCK_ROUGHNESS: 0.78,          // 岩のざらつき。下げると濡れたように光を返す
  NOISE_A: 127.1,                // 凸凹用の疑似乱数の係数
  NOISE_B: 311.7,                // 同上
  NOISE_C: 74.7,                 // 同上
  NOISE_D: 43758.5453,           // 同上
  NOISE_OFFSET_Y: 31.4,          // 縦の凸凹を横と別の模様にするためのずらし量
  NOISE_OFFSET_Z: 67.9,          // 奥行きの凸凹を別の模様にするためのずらし量

  // ---- 壊せる岩 ----
  BREAK_ROCK_COLOR: 0x8a6a52,    // 壊せる岩の色（周りより少し赤茶にして見分けやすくする）
  BREAK_ROCK_BUMP: 0.3,          // 壊せる岩の凸凹の深さ（m）
  BREAK_ROCK_WIDEN: 1.25,        // 壊せる岩を通路の幅方向と上下に広げる倍率（周りの岩肌との隙間を埋める）
  BREAK_ROCK_SEGS: 4,            // 壊せる岩の面の分割数
  DEBRIS_COUNT: 60,              // 岩が砕けた時の破片の数
  DEBRIS_COLOR: 0x9a8570,        // 破片の色

  // ---- 仕掛け ----
  DEVICE_COLOR: 0x2a8cff,        // スイッチが入っている時の、スイッチと扉・足場の模様の色（青）
  DEVICE_STONE_COLOR: 0x3a3d44,  // 扉・足場の石の色
  SENSOR_SIZE: 0.5,              // スイッチの大きさ（m）
  SENSOR_DIM: 1.6,               // スイッチが入っていない時（黄色）の発光の強さ
  SWITCH_PULSE_SPEED: 3,         // 入っていないスイッチが明滅する速さ（ラジアン/秒）
  SWITCH_PULSE_DEPTH: 0.5,       // 明滅の深さ（0 で明滅なし、1 で消えるまで暗くなる）
  SWITCH_GLOW_OPACITY: 0.5,      // スイッチのにじみの濃さ
  SWITCH_COLOR_RATE: 5,          // 黄色から青へ色が変わる素早さ
  SENSOR_BRIGHT: 1.6,            // スイッチが入っている時（青）の発光の強さ
  SENSOR_SPIN: 0.8,              // 結晶が回る速さ（ラジアン/秒）
  DOOR_LINE_WIDTH: 0.12,         // 扉の光る模様の線の太さ（m）
  DOOR_LINE_INSET: 0.6,          // 模様を扉のふちから内側に寄せる量（m）
  BRIDGE_THICK: 0.35,            // 足場の厚み（m）
  DOOR_SINK_EXTRA: 0.5,          // 扉が開ききった時に、床より余分に沈める量（m）

  // ---- 回復の泉 ----
  SPRING_LIGHT_INTENSITY: 18,    // 泉の光の強さ
  SPRING_LIGHT_RANGE: 12,        // 泉の光が届く距離（m）
  SPRING_LIGHT_HEIGHT: 1.2,      // 泉の光源の高さ（m）
  SPRING_POOL_RADIUS: 1.0,       // 床の溜まりの半径（m）
  SPRING_POOL_THICK: 0.12,       // 溜まりの厚みの割合（1 で球）
  SPRING_FLOW_HEIGHT: 2.6,       // スライムが流れ出る割れ目の高さ（m）
  SPRING_FLOW_WIDTH: 0.55,       // 流れの幅（m）
  SPRING_FLOW_THICK: 0.22,       // 流れの厚み（m）
  SPRING_FLOW_SPEED: 0.7,        // 流れ落ちる速さ（m/秒）。小さいほどドロドロに見える
  SPRING_DRIP_COUNT: 7,          // 流れの中を落ちていくかたまりの数
  SPRING_DRIP_SIZE: 0.3,         // 流れの中のかたまりの大きさ（m）
  SPRING_DRIP_SWAY: 0.12,        // かたまりが左右にずれる幅（m）
  SPRING_EMISSIVE: 1.3,          // 泉のスライムの発光の強さ
  SPRING_GLOW_SIZE: 4,           // 泉のにじみの大きさ（m）
  SPRING_BURST_COUNT: 40,        // 回復した時に散る粒の数
  SPRING_BURST_SPEED: 3,         // 回復した時の粒の速さ（m/秒）
  SPRING_BURST_LIFE: 0.9,        // 回復した時の粒が消えるまでの秒数

  // ---- 出口 ----
  EXIT_COLOR: 0xbfe4ff,          // 出口から差す外の光の色
  EXIT_LIGHT_INTENSITY: 40,      // 出口の光の強さ
  EXIT_LIGHT_RANGE: 16,          // 出口の光が届く距離（m）
  EXIT_GLOW_W: 2.6,              // 出口の光る面の幅（m）
  EXIT_GLOW_H: 3.4,              // 出口の光る面の高さ（m）

  // ---- 敵 ----
  ENEMY_COLOR: 0x2a2233,         // 体の色
  ENEMY_EYE_COLOR: 0xb46bff,     // 目の色（暗闇でも見える）
  ENEMY_EYE_SIZE: 0.09,          // 目の大きさ（m）
  ENEMY_EYE_GAP: 0.26,           // 左右の目の間隔の半分（m）
  ENEMY_EYE_HEIGHT: 0.22,        // 目の高さ（体の中心から。m）
  ENEMY_EYE_EMISSIVE: 3,         // 目の発光の強さ
  ENEMY_SQUASH_Y: 0.82,          // 体の縦のつぶれ具合
  ENEMY_BOB: 0.07,               // 歩く時の上下の揺れ（m）
  ENEMY_BOB_SPEED: 7,            // 揺れの速さ
  ENEMY_WINDUP_SQUASH: 0.3,      // 構えの時に体を縮める量
  ENEMY_SLIME_SIZE: 0.26,        // 敵に付いたスライムの粒の大きさ（m）
  ENEMY_SLIME_SPREAD: 2.4,       // 付いた粒を体の上に散らす角度の刻み（ラジアン）
  ENEMY_DIE_COLOR: 0xb46bff,     // 倒れた時に散る粒の色

  // ---- 蝶 ----
  BUTTERFLY_COLOR: 0xfff0a8,     // 羽の色（淡い黄色）
  BUTTERFLY_BRIGHT: 1.6,         // 羽の明るさ（暗闇で自分で光って見える強さ）
  BUTTERFLY_WING_LEN: 0.3,       // 羽の長さ（m）
  BUTTERFLY_WING_WIDTH: 0.3,     // 羽の幅（m）
  BUTTERFLY_FLAP_SPEED: 16,      // 羽ばたきの速さ
  BUTTERFLY_FLAP_BASE: 0.8,      // 羽を持ち上げておく角度（ラジアン）。羽ばたきの中心
  BUTTERFLY_FLAP_ANGLE: 0.6,     // 羽ばたきの振れ幅（ラジアン）
  BUTTERFLY_TILT: 0.3,           // 体を起こす角度（ラジアン）。0 だと羽が水平で見えにくい
  BUTTERFLY_GLOW_SIZE: 1.0,      // 蝶のにじみの大きさ（m）
  BUTTERFLY_GLOW_OPACITY: 0.45,  // 蝶のにじみの濃さ

  // ---- 粒の演出 ----
  PARTICLE_MAX: 600,             // 同時に出せる粒の最大数
  PARTICLE_SIZE: 0.16,           // 粒の大きさ（m）
  PARTICLE_GRAVITY: 7,           // 粒にかかる重力
  SPLAT_COUNT: 10,               // 着弾時に散る粒の数
  SPLAT_SPEED: 2.5,              // 着弾時に散る粒の速さ（m/秒）
  SPLAT_LIFE: 0.5,               // 着弾時の粒が消えるまでの秒数
  EXPLOSION_COUNT: 90,           // 爆発で散る粒の数
  EXPLOSION_SPEED: 9,            // 爆発で散る粒の速さ（m/秒）
  EXPLOSION_LIFE: 0.9,           // 爆発の粒が消えるまでの秒数
  COLLECT_COUNT: 16,             // 蝶を回収した時に散る粒の数
  COLLECT_SPEED: 1.6,            // 回収時の粒の速さ（m/秒）
  COLLECT_LIFE: 0.7,             // 回収時の粒が消えるまでの秒数
  DEBRIS_SPEED: 5,               // 岩の破片の速さ（m/秒）
  DEBRIS_LIFE: 1.1,              // 岩の破片が消えるまでの秒数

  // ---- 手元のタンク ----
  GUN_POS_X: 0.2,                // 手元のタンクの位置（右。m）
  GUN_POS_Y: -0.17,              // 同（下。m）
  GUN_POS_Z: -0.42,              // 同（前。m）
  GUN_BARREL_LEN: 0.42,          // 筒の長さ（m）
  GUN_BARREL_RADIUS: 0.03,       // 筒の太さ（m）
  GUN_TANK_RADIUS: 0.03,         // タンクの太さ（m）
  GUN_TANK_LEN: 0.2,             // タンクの長さ（m）
  GUN_GLASS_OPACITY: 0.22,       // タンクのガラスの濃さ
  GUN_LIQUID_FIT: 0.8,           // 中のスライムの太さ（タンクに対する割合）
  GUN_LIQUID_MIN: 0.001,         // 中のスライムの長さの下限（0 だと形が壊れるため）
  GUN_METAL_COLOR: 0x2b2f36,     // 金属の色
  GUN_LIQUID_BRIGHT: 1.2,        // タンクの中のスライムの明るさ
  GUN_RECOIL: 0.06,              // 撃った時に手元が下がる量（m）
  GUN_RECOIL_RATE: 9,            // 下がった手元が戻る素早さ
  GUN_SWAY: 0.006,               // 歩く時の手元の揺れ（m）
  GUN_SWAY_SPEED: 9,             // 手元の揺れの速さ

  // ---- 画面の揺れと赤いふち ----
  SHAKE_EXPLOSION: 0.5,          // 爆発の画面の揺れの大きさ（m）。距離で弱まる
  SHAKE_RANGE: 22,               // 爆発の揺れが届く距離（m）
  SHAKE_HURT: 0.18,              // ダメージを受けた時の揺れ（m）
  SHAKE_DECAY: 6,                // 揺れが収まる素早さ
  HURT_FADE: 1.6,                // 赤いふちが消える素早さ

  // ---- 材質と形の細かさ ----
  SLIME_ROUGHNESS: 0.25,         // スライムのざらつき。下げるとつやつやする
  DEVICE_STONE_ROUGHNESS: 0.6,   // 扉・足場の石のざらつき
  DEVICE_STONE_METALNESS: 0.2,   // 扉・足場の石の金属っぽさ
  CRYSTAL_ROUGHNESS: 0.2,        // 結晶のざらつき
  ENEMY_ROUGHNESS: 0.55,         // 敵の体のざらつき
  GUN_ROUGHNESS: 0.45,           // 手元の金属のざらつき
  GUN_METALNESS: 0.7,            // 手元の金属の金属っぽさ
  GUN_GLASS_ROUGHNESS: 0.1,      // タンクのガラスのざらつき
  BREAK_ROCK_BUMP_FREQ: 2,       // 壊せる岩の凸凹の細かさ
  BLOB_DRIP_SIZE_VARY: 0.4,      // 小さな粒の大きさのばらつき（0 で全部同じ）
  ENEMY_SLIME_UP_MIN: 0.35,      // 敵に付いた粒の高さの下限（体の球の上でどれだけ上か）
  ENEMY_SLIME_UP_VARY: 0.5,      // 同、高さのばらつき
  ENEMY_SWELL_RATIO: 0.5,        // 爆発直前に敵の体が膨らむ量（スライムの膨らみに対する割合）
  PARTICLE_SPEED_VARY: 0.7,      // 粒の速さのばらつき（0 で全部同じ）
  PARTICLE_LIFE_VARY: 0.5,       // 粒の寿命のばらつき（0 で全部同じ）
  SHADOW_NEAR: 0.1,              // 影を計算し始める距離（m）
  SPHERE_SEGS_W: 20,             // 球の横の分割数（丸さ）
  SPHERE_SEGS_H: 14,             // 球の縦の分割数（丸さ）
  CYLINDER_SEGS: 16,             // 筒の分割数（丸さ）
  FPS_SMOOTH: 0.05,              // 検証用のfps表示をならす強さ
  // 光のにじみの濃さの変化。[中心からの距離(0〜1), 濃さ(0〜1)] の並び
  GLOW_STOPS: [[0, 1], [0.25, 0.45], [0.6, 0.1], [1, 0]],

  // ---- 音 ----
  SOUND_ENABLED: true,           // 音を鳴らすか
  SOUND_VOLUME: 0.35,            // 全体の音量（0〜1）
  SOUND_SILENCE: 0.0001,         // 音を消していく先の音量（0 にはできない仕組みなので、聞こえない小ささにする）
  // 効果音の中身。kind は波の種類（noise は雑音）、from→to は音の高さ（Hz）、sec は長さ、vol は音量、cutoff は雑音のこもり具合（Hz）
  SOUNDS: {
    shot: [{ kind: 'sine', from: 520, to: 180, sec: 0.12, vol: 0.5 }],
    splat: [{ kind: 'noise', sec: 0.09, vol: 0.35, cutoff: 900 }],
    warn: [{ kind: 'square', from: 880, to: 1400, sec: 0.25, vol: 0.25 }],
    explode: [{ kind: 'noise', sec: 0.7, vol: 1.0, cutoff: 500 }, { kind: 'sine', from: 120, to: 35, sec: 0.5, vol: 0.9 }],
    rockBreak: [{ kind: 'noise', sec: 0.5, vol: 0.7, cutoff: 300 }],
    enemyDie: [{ kind: 'sawtooth', from: 300, to: 60, sec: 0.35, vol: 0.4 }],
    collect: [{ kind: 'sine', from: 880, to: 1320, sec: 0.18, vol: 0.4 }, { kind: 'sine', from: 1320, to: 1760, sec: 0.3, vol: 0.25 }],
    hurt: [{ kind: 'sawtooth', from: 200, to: 70, sec: 0.25, vol: 0.5 }],
    empty: [{ kind: 'square', from: 140, to: 110, sec: 0.07, vol: 0.2 }],
    windup: [{ kind: 'sawtooth', from: 90, to: 160, sec: 0.4, vol: 0.3 }],
    device: [{ kind: 'triangle', from: 440, to: 660, sec: 0.4, vol: 0.35 }],
    spring: [{ kind: 'sine', from: 520, to: 1040, sec: 0.5, vol: 0.4 }, { kind: 'sine', from: 780, to: 1560, sec: 0.7, vol: 0.25 }],
    respawn: [{ kind: 'sine', from: 300, to: 600, sec: 0.6, vol: 0.4 }],
    clear: [{ kind: 'sine', from: 660, to: 990, sec: 0.5, vol: 0.4 }],
  },
};
