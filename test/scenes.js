// 画像で確かめる場面。ロジックは描かずに進めて、見たいコマだけ描く
function helpers() {
  const T = window.__GAME, G = T.G, C = T.CONFIG;
  const no = () => ({ moveX: 0, moveZ: 0, lookX: 0, lookY: 0, fire: false, usingPad: false });
  window.H = {
    no,
    reset() { T.resetGame(); G.mode = 'play'; },
    place(cx, cz, yaw, pitch) { G.player.x = (cx + 0.5) * C.CELL; G.player.z = (cz + 0.5) * C.CELL; G.player.yaw = yaw; G.player.pitch = pitch || 0; },
    // 描かずにロジックだけ進める
    sim(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { updateGame(1 / 60, no()); G.events.length = 0; } },
    fire() { const i = no(); i.fire = true; updateGame(1 / 60, i); },
    // 数コマ描いて光の明るさを落ち着かせる
    draw(n) { for (let i = 0; i < (n || 6); i++) { T.frame(0.1, no()); } },
  };
}
const E = -Math.PI / 2, S = Math.PI, W = Math.PI / 2, N = 0;
module.exports = [
  { name: '01_start', fn: `(${helpers})(); H.reset(); H.draw(); ({ammo: __GAME.G.player.ammo})` },
  { name: '02_slime_wall', fn: `H.reset(); H.place(2,2,${E},0.15); H.fire(); H.sim(1); H.place(1,2,${E},0.05); H.fire(); H.sim(0.25); H.draw(); ({blobs: __GAME.G.blobs.length, tris: __GAME.renderer.info.render.triangles})` },
  { name: '03_corridor', fn: `H.reset(); __GAME.G.rocks[0].alive=false; H.place(5,2,${E},0.1); __GAME.G.player.yaw=${E}+0.5; H.fire(); H.sim(0.8); __GAME.G.player.yaw=${E}-0.4; H.fire(); H.sim(0.8); __GAME.G.player.yaw=${E}; H.fire(); H.sim(5); H.draw(); ({blobs: __GAME.G.blobs.length, atLight: __GAME.G.butterflies.filter(b=>b.atLight).length})` },
  { name: '04_danger', fn: `H.reset(); H.place(1,2,${E},0.05); for(let i=0;i<4;i++){H.fire(); H.sim(0.9);} H.draw(); ({count: __GAME.G.blobs[0].slimes.length})` },
  { name: '05_warn', fn: `H.fire(); H.sim(0.9); H.draw(1); ({warn: __GAME.G.blobs[0].warn})` },
  { name: '06_explode', fn: `H.sim(0.86); H.draw(1); ({explosions: __GAME.G.stats.explosions, rock: __GAME.G.rocks[0].alive})` },
  { name: '07_enemy', fn: `H.reset(); __GAME.G.rocks[0].alive=false; H.place(10,2,${E},-0.1); const e=__GAME.G.enemies[0]; e.x=44+7; e.z=10; e.state='rest'; e.stateTime=99; H.place(11,2,${E},-0.12); for(let i=0;i<3;i++){H.fire(); H.sim(0.6);} __GAME.G.player.yaw=${E}+0.6; __GAME.G.player.pitch=0.2; H.fire(); H.sim(1); __GAME.G.player.yaw=${E}; __GAME.G.player.pitch=-0.12; H.draw(); ({stuck: e.slimes.length})` },
  { name: '08_door', fn: `H.reset(); __GAME.G.enemies[0].alive=false; H.place(12,3,${S},0.1); __GAME.G.player.x+=1.5; H.draw(); ({})` },
  { name: '09_door_open', fn: `H.place(12,4,${S},0.25); __GAME.G.player.z-=1; H.fire(); H.sim(1.6); H.place(12,3,${S},0.1); __GAME.G.player.x+=1.5; H.draw(); ({open: __GAME.G.devices[0].open})` },
  { name: '10_bridge', fn: `H.reset(); H.place(15,8,${S},0.25); __GAME.G.player.z-=1; H.fire(); H.sim(2.5); H.place(16,7,${S},-0.35); H.draw(); ({open: __GAME.G.devices[1].open})` },
  { name: '11_pit', fn: `H.reset(); H.place(16,8,${S},-0.5); __GAME.G.player.z+=0.5; __GAME.G.player.pitch=0.1; H.fire(); H.sim(1.2); __GAME.G.player.pitch=-0.6; H.draw(); ({})` },
  { name: '12_exit', fn: `H.reset(); __GAME.G.rocks[2].alive=false; __GAME.G.enemies[2].alive=false; H.place(5,13,${W},0); H.draw(); ({})` },
  { name: '13_empty', fn: `H.reset(); H.place(1,2,${E},0.05); __GAME.G.player.ammo=0; H.draw(12); ({})` },
  { name: '14_cavern', fn: `H.reset(); __GAME.G.enemies.forEach(e=>e.alive=false); H.place(7,12,${S},0.5); H.fire(); H.sim(1); __GAME.G.player.yaw=${W}; __GAME.G.player.pitch=0.1; H.fire(); H.sim(1); __GAME.G.player.yaw=${E}; H.fire(); H.sim(1.2); H.place(8,11,${S}+0.5,0.05); H.draw(); ({blobs: __GAME.G.blobs.length})` },
];
module.exports.push(
  { name: '15_butterfly', fn: `H.reset(); __GAME.G.rocks[0].alive=false; H.place(6,2,${-Math.PI/2},0.05); __GAME.G.player.x+=0.6; H.sim(0.4); H.draw(); ({d: __GAME.G.butterflies.map(b=>b.alive).slice(0,2)})` },
  { name: '16_enemy_front', fn: `H.reset(); __GAME.G.rocks[0].alive=false; const e=__GAME.G.enemies[0]; e.state='windup'; e.stateTime=99; e.dirX=-1; e.dirZ=0; e.faceYaw=-Math.PI/2; H.place(12,3,${-Math.PI/2},-0.2); __GAME.G.player.x-=1; H.draw(); ({})` }
);
