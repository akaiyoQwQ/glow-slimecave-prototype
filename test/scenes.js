// 画像で確かめる場面。ロジックは描かずに進めて、見たいコマだけ描く
function helpers() {
  const T = window.__GAME, G = T.G, C = T.CONFIG;
  const no = () => ({ moveX: 0, moveZ: 0, lookX: 0, lookY: 0, fire: false, usingPad: false });
  window.H = {
    no,
    reset() { T.resetGame(); G.mode = 'play'; G.hints.forEach(h => { h.shown = true; }); },
    place(cx, cz, yaw, pitch) { G.player.x = (cx + 0.5) * C.CELL; G.player.z = (cz + 0.5) * C.CELL; G.player.yaw = yaw; G.player.pitch = pitch || 0; },
    sim(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n; i++) { updateGame(1 / 60, no()); G.events.length = 0; } },
    fire() { const i = no(); i.fire = true; updateGame(1 / 60, i); },
    draw(n) { for (let i = 0; i < (n || 6); i++) { T.frame(0.1, no()); } },
  };
}
const E = -Math.PI / 2, S = Math.PI, W = Math.PI / 2, N = 0;
module.exports = [
  { name: '01_start', fn: `(${helpers})(); H.reset(); H.draw(); ({ammo: __GAME.G.player.ammo})` },
  { name: '02_spring', fn: `H.reset(); H.place(2,2,${N},0.05); __GAME.G.player.z+=1; H.draw(); ({springs: __GAME.G.springs.length})` },
  { name: '03_spring_dark', fn: `H.reset(); H.place(2,3,${N},0.0); __GAME.G.player.ammo=0; __GAME.G.player.z+=1.5; H.draw(12); ({})` },
  { name: '04_corridor', fn: `H.reset(); H.place(4,8,${E},0.1); __GAME.G.player.yaw=${E}+0.5; H.fire(); H.sim(0.8); __GAME.G.player.yaw=${E}-0.4; H.fire(); H.sim(0.8); __GAME.G.player.yaw=${E}; H.fire(); H.sim(1); H.draw(); ({blobs: __GAME.G.blobs.length})` },
  { name: '05_switch_yellow', fn: `H.reset(); __GAME.G.rocks[0].alive=false; __GAME.G.enemies[0].alive=false; H.place(10,7,${S},0.08); __GAME.G.player.x+=1.2; H.draw(); ({lit: __GAME.G.devices[0].lit})` },
  { name: '06_switch_blue', fn: `H.place(10,9,${S},0.25); __GAME.G.player.z-=1; H.fire(); H.sim(0.5); H.place(10,7,${S},0.08); __GAME.G.player.x+=1.2; H.draw(10); ({lit: __GAME.G.devices[0].lit, open: __GAME.G.devices[0].open})` },
  { name: '07_room_square', fn: `H.reset(); __GAME.G.rocks[0].alive=false; H.place(8,8,${E},0.0); const e=__GAME.G.enemies[0]; e.state='rest'; e.stateTime=99; __GAME.G.player.yaw=${E}+0.5; __GAME.G.player.pitch=0.3; H.fire(); H.sim(1); __GAME.G.player.yaw=${E}-0.5; H.fire(); H.sim(1); __GAME.G.player.yaw=${E}; __GAME.G.player.pitch=0; H.draw(); ({})` },
  { name: '08_spring_b', fn: `H.reset(); H.place(11,12,${N}-0.9,0.05); H.draw(); ({})` },
  { name: '09_bridge', fn: `H.reset(); H.place(11,13,${S},0.25); __GAME.G.player.z-=1; H.fire(); H.sim(2.5); H.place(12,12,${S},-0.3); H.draw(10); ({open: __GAME.G.devices[1].open})` },
  { name: '10_exit', fn: `H.reset(); __GAME.G.rocks[1].alive=false; __GAME.G.enemies[2].alive=false; H.place(5,18,${W},0); H.draw(); ({})` },
];
