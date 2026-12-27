// =====================================================================
// 発光スライムの洞窟（試作） 描画・音・操作部
// ロジック部（G）の状態を読んで、Three.js で絵にする。ルールはここでは変えない。
// =====================================================================

// ブラウザの中だけで動かす（node での検証時はこの関数を呼ばない）
function bootBrowser() {
  const params = new URLSearchParams(location.search);
  // 検証用の切り替え。?test=1 は自動で回さず外から1コマずつ進める。?debug=1 は数値を画面に出す
  const TEST_MODE = params.get('test') === '1';
  const DEBUG_MODE = params.get('debug') === '1';

  // -------------------------------------------------------------------
  // 描画の土台
  // -------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, VIEW.MAX_PIXEL_RATIO));
  renderer.setSize(window.innerWidth, window.innerHeight);
  // 明るい光が白飛びせず、暗い所がつぶれにくい映画風の色変換を使う
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = VIEW.EXPOSURE;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.insertBefore(renderer.domElement, document.body.firstChild);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  // 遠くを闇に沈める霧
  scene.fog = new THREE.FogExp2(0x000000, VIEW.FOG_DENSITY);
  // 真っ暗すぎて何も分からなくなるのを防ぐ、ごく弱い全体の明かり
  scene.add(new THREE.AmbientLight(0xffffff, VIEW.AMBIENT_INTENSITY));

  const camera = new THREE.PerspectiveCamera(VIEW.FOV_DEG, window.innerWidth / window.innerHeight, VIEW.CAM_NEAR, VIEW.CAM_FAR);
  // 左右の向き→上下の向きの順に回す（一人称視点の定番の順）
  camera.rotation.order = 'YXZ';
  // カメラに手元のタンクと光をぶら下げるので、カメラ自体も場面に入れる
  scene.add(camera);

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // -------------------------------------------------------------------
  // 岩肌の凸凹を作る疑似乱数（場所だけで決まるので、隣の面とぴったり繋がる）
  // -------------------------------------------------------------------

  // 格子点ごとの 0〜1 の決まった値
  function latticeValue(ix, iy, iz) {
    const s = Math.sin(ix * VIEW.NOISE_A + iy * VIEW.NOISE_B + iz * VIEW.NOISE_C) * VIEW.NOISE_D;
    return s - Math.floor(s);
  }

  // なめらかに 0→1 へ変わる補間の重み
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  // 2つの値の間を重み t で混ぜる
  function mix(a, b, t) {
    return a + (b - a) * t;
  }

  // 3次元のなめらかな疑似乱数（0〜1）。格子点の値を周り8点から混ぜる
  function noise3(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = smooth(x - ix);
    const fy = smooth(y - iy);
    const fz = smooth(z - iz);
    const a = mix(latticeValue(ix, iy, iz), latticeValue(ix + 1, iy, iz), fx);
    const b = mix(latticeValue(ix, iy + 1, iz), latticeValue(ix + 1, iy + 1, iz), fx);
    const c = mix(latticeValue(ix, iy, iz + 1), latticeValue(ix + 1, iy, iz + 1), fx);
    const d = mix(latticeValue(ix, iy + 1, iz + 1), latticeValue(ix + 1, iy + 1, iz + 1), fx);
    return mix(mix(a, b, fy), mix(c, d, fy), fz);
  }

  // 1つの軸のずれ量。大きなうねりと細かい凸凹を足す（-1〜1 に直してから深さを掛ける）
  function bumpAxis(x, y, z) {
    const big = (noise3(x * VIEW.ROCK_BUMP_BIG_FREQ, y * VIEW.ROCK_BUMP_BIG_FREQ, z * VIEW.ROCK_BUMP_BIG_FREQ) * 2 - 1) * VIEW.ROCK_BUMP_BIG;
    const small = (noise3(x * VIEW.ROCK_BUMP_SMALL_FREQ, y * VIEW.ROCK_BUMP_SMALL_FREQ, z * VIEW.ROCK_BUMP_SMALL_FREQ) * 2 - 1) * VIEW.ROCK_BUMP_SMALL;
    return big + small;
  }

  // 頂点を凸凹にずらした位置を out に入れる。3つの軸で別の模様になるよう、入力をずらして使う
  function displace(x, y, z, out) {
    out.x = x + bumpAxis(x, y, z);
    out.y = y + bumpAxis(x + VIEW.NOISE_OFFSET_Y, y + VIEW.NOISE_OFFSET_Y, z);
    out.z = z + bumpAxis(x, y + VIEW.NOISE_OFFSET_Z, z + VIEW.NOISE_OFFSET_Z);
  }

  // -------------------------------------------------------------------
  // 洞窟の岩肌を作る
  // -------------------------------------------------------------------
  const rockBase = new THREE.Color(VIEW.ROCK_COLOR);
  const tmpP = { x: 0, y: 0, z: 0 };

  // 頂点を1つ、凸凹と色むらを付けて配列に足す
  function pushVertex(pos, col, x, y, z, shade) {
    displace(x, y, z, tmpP);
    pos.push(tmpP.x, tmpP.y, tmpP.z);
    // 色むら。場所ごとに明るさを少し変えて、のっぺりさせない
    const n = noise3(x * VIEW.ROCK_COLOR_FREQ, y * VIEW.ROCK_COLOR_FREQ, z * VIEW.ROCK_COLOR_FREQ);
    const k = shade * (1 - VIEW.ROCK_COLOR_VARY / 2 + VIEW.ROCK_COLOR_VARY * n);
    col.push(rockBase.r * k, rockBase.g * k, rockBase.b * k);
  }

  // 四角い面を細かく割って足す。o は角、u と v は辺の向き（単位ベクトル）と長さ、
  // n は面が向くべき方向（洞窟の内側）。表裏が正しくなるよう、三角形の頂点の順を合わせる
  function pushQuad(pos, col, o, u, uLen, v, vLen, n, shade) {
    const nu = Math.max(1, Math.round(uLen / VIEW.ROCK_SEG));
    const nv = Math.max(1, Math.round(vLen / VIEW.ROCK_SEG));
    const du = uLen / nu;
    const dv = vLen / nv;
    // u×v が n と同じ向きなら、そのままの順で表が内側を向く
    const cx = u.y * v.z - u.z * v.y;
    const cy = u.z * v.x - u.x * v.z;
    const cz = u.x * v.y - u.y * v.x;
    const sameDir = (cx * n.x + cy * n.y + cz * n.z) > 0;
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        // 小さな四角の4隅
        const corners = [];
        const steps = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        for (let s = 0; s < steps.length; s++) {
          const a = steps[s][0] * du;
          const b = steps[s][1] * dv;
          corners.push([o.x + u.x * a + v.x * b, o.y + u.y * a + v.y * b, o.z + u.z * a + v.z * b]);
        }
        // 三角形2枚。向きに合わせて頂点の順を選ぶ
        let order = [0, 2, 1, 0, 3, 2];
        if (sameDir) { order = [0, 1, 2, 0, 2, 3]; }
        for (let s = 0; s < order.length; s++) {
          const c = corners[order[s]];
          pushVertex(pos, col, c[0], c[1], c[2], shade);
        }
      }
    }
  }

  // マスの「開いている高さの範囲」。岩壁（と地図の外）は null
  function openRange(cx, cz) {
    const c = getCell(cx, cz);
    if (c === null || c.type === '#') { return null; }
    let f = 0;
    // 穴は、足場の有無に関係なく形としては深い
    if (c.type === 'P') { f = -CONFIG.PIT_DEPTH; }
    return { f: f, c: c.ceil };
  }

  const AXIS_X = { x: 1, y: 0, z: 0 };
  const AXIS_Y = { x: 0, y: 1, z: 0 };
  const AXIS_Z = { x: 0, y: 0, z: 1 };

  // 地図全体から、床・天井・壁の面を集めて1つの形にする
  function buildCaveMesh() {
    const pos = [];
    const col = [];
    const S = CONFIG.CELL;
    for (let cz = 0; cz < G.mapH; cz++) {
      for (let cx = 0; cx < G.mapW; cx++) {
        const me = openRange(cx, cz);
        if (me === null) { continue; }
        const x0 = cx * S;
        const z0 = cz * S;
        // 床（上向き）と天井（下向き）
        pushQuad(pos, col, { x: x0, y: me.f, z: z0 }, AXIS_X, S, AXIS_Z, S, { x: 0, y: 1, z: 0 }, VIEW.FLOOR_SHADE);
        pushQuad(pos, col, { x: x0, y: me.c, z: z0 }, AXIS_X, S, AXIS_Z, S, { x: 0, y: -1, z: 0 }, 1);
        // 4方向の壁。隣が岩なら床から天井まで全部、隣も開いているなら高さが食い違う部分だけ張る
        const sides = [
          { dx: -1, dz: 0, o: { x: x0, z: z0 }, u: AXIS_Z, n: { x: 1, y: 0, z: 0 } },
          { dx: 1, dz: 0, o: { x: x0 + S, z: z0 }, u: AXIS_Z, n: { x: -1, y: 0, z: 0 } },
          { dx: 0, dz: -1, o: { x: x0, z: z0 }, u: AXIS_X, n: { x: 0, y: 0, z: 1 } },
          { dx: 0, dz: 1, o: { x: x0, z: z0 + S }, u: AXIS_X, n: { x: 0, y: 0, z: -1 } },
        ];
        for (let s = 0; s < sides.length; s++) {
          const sd = sides[s];
          const nb = openRange(cx + sd.dx, cz + sd.dz);
          const spans = [];
          if (nb === null) {
            spans.push([me.f, me.c]);
          } else {
            // 隣の床のほうが高い：その段差の壁
            if (nb.f > me.f) { spans.push([me.f, Math.min(me.c, nb.f)]); }
            // 隣の天井のほうが低い：その上の壁
            if (nb.c < me.c) { spans.push([Math.max(me.f, nb.c), me.c]); }
          }
          for (let k = 0; k < spans.length; k++) {
            const ya = spans[k][0];
            const yb = spans[k][1];
            pushQuad(pos, col, { x: sd.o.x, y: ya, z: sd.o.z }, sd.u, S, AXIS_Y, yb - ya, sd.n, 1);
          }
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    // 面ごとに角ばった陰影にして、削れた岩らしく見せる
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: VIEW.ROCK_ROUGHNESS, metalness: 0, flatShading: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  const caveMesh = buildCaveMesh();
  scene.add(caveMesh);

  // スライムを見た目の岩肌に合わせる時に、光線を当てる相手の一覧
  const snapTargets = [caveMesh];

  // -------------------------------------------------------------------
  // 壊せる岩・扉・足場・結晶・出口
  // -------------------------------------------------------------------

  // 箱の形の頂点を凸凹にずらす（壊せる岩用）
  function roughenBox(geo, amount) {
    const p = geo.attributes.position;
    const f = VIEW.BREAK_ROCK_BUMP_FREQ;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      // 同じ場所の頂点は同じだけずれるよう、場所から決まる値を使う（面の継ぎ目が割れないように）
      p.setXYZ(i,
        x + (noise3(x * f + VIEW.NOISE_OFFSET_Y, y * f, z * f) * 2 - 1) * amount,
        y + (noise3(x * f, y * f + VIEW.NOISE_OFFSET_Y, z * f) * 2 - 1) * amount,
        z + (noise3(x * f, y * f, z * f + VIEW.NOISE_OFFSET_Z) * 2 - 1) * amount);
    }
    geo.computeVertexNormals();
  }

  // 壊せる岩。マスをぴったり塞ぐ、ごつごつした塊
  const rockViews = [];
  const breakRockMat = new THREE.MeshStandardMaterial({ color: VIEW.BREAK_ROCK_COLOR, roughness: VIEW.ROCK_ROUGHNESS, flatShading: true });
  for (let i = 0; i < G.rocks.length; i++) {
    const r = G.rocks[i];
    const geo = new THREE.BoxGeometry(CONFIG.CELL, CONFIG.GATE_CEIL, CONFIG.CELL, VIEW.BREAK_ROCK_SEGS, VIEW.BREAK_ROCK_SEGS, VIEW.BREAK_ROCK_SEGS);
    roughenBox(geo, VIEW.BREAK_ROCK_BUMP);
    const m = new THREE.Mesh(geo, breakRockMat);
    m.position.set(cellCenter(r.cx), CONFIG.GATE_CEIL / 2, cellCenter(r.cz));
    // 周りの岩肌は凸凹なので、ぴったりの大きさだと隙間が見える。通路をふさぐ向き（幅と上下）だけ広げて岩にめり込ませる。
    // 通路の向き（奥行き）は広げない（当たり判定より手前に出て、カメラがめり込むのを防ぐ）
    const openWE = !isCellSolid(r.cx - 1, r.cz) || !isCellSolid(r.cx + 1, r.cz);
    if (openWE) {
      m.scale.set(1, VIEW.BREAK_ROCK_WIDEN, VIEW.BREAK_ROCK_WIDEN);
    } else {
      m.scale.set(VIEW.BREAK_ROCK_WIDEN, VIEW.BREAK_ROCK_WIDEN, 1);
    }
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    rockViews.push(m);
    snapTargets.push(m);
  }

  // 仕掛けの石と、光る模様の材質
  const deviceStoneMat = new THREE.MeshStandardMaterial({ color: VIEW.DEVICE_STONE_COLOR, roughness: VIEW.DEVICE_STONE_ROUGHNESS, metalness: VIEW.DEVICE_STONE_METALNESS });

  // 扉や足場の表面に付ける、光る線の材質を作る（仕掛けごとに明るさを変えるので個別に作る）
  function makeLineMat() {
    return new THREE.MeshStandardMaterial({ color: 0x000000, emissive: VIEW.COLOR_YELLOW, emissiveIntensity: VIEW.SENSOR_DIM });
  }

  // 仕掛けの見た目を作る
  const deviceViews = [];
  for (let i = 0; i < G.devices.length; i++) {
    const d = G.devices[i];
    const view = { onMix: 0, movers: [], lineMat: makeLineMat(), crystal: null, crystalMat: null, glow: null, baseY: 0, minX: 0, minZ: 0, lenX: 0, lenZ: 0 };
    if (d.kind === 'door') {
      // 扉はマスをぴったり塞ぐ石の塊。開くと床の下へ沈む
      for (let k = 0; k < d.cells.length; k++) {
        const cx = d.cells[k][0];
        const cz = d.cells[k][1];
        const block = new THREE.Mesh(new THREE.BoxGeometry(CONFIG.CELL, CONFIG.GATE_CEIL, CONFIG.CELL), deviceStoneMat);
        block.position.set(cellCenter(cx), CONFIG.GATE_CEIL / 2, cellCenter(cz));
        block.castShadow = true;
        block.receiveShadow = true;
        // 光る模様：4つの側面に、ふちから内側へ寄せた四角い枠を付ける
        const half = CONFIG.CELL / 2;
        const frameW = CONFIG.CELL - VIEW.DOOR_LINE_INSET * 2;
        const frameH = CONFIG.GATE_CEIL - VIEW.DOOR_LINE_INSET * 2;
        const lw = VIEW.DOOR_LINE_WIDTH;
        for (let f = 0; f < 4; f++) {
          const face = new THREE.Group();
          // 枠の4辺（上下の横線と左右の縦線）。面から少しだけ浮かせて、面と重なってちらつくのを防ぐ
          const bars = [
            { w: frameW, h: lw, x: 0, y: frameH / 2 },
            { w: frameW, h: lw, x: 0, y: -frameH / 2 },
            { w: lw, h: frameH, x: -frameW / 2, y: 0 },
            { w: lw, h: frameH, x: frameW / 2, y: 0 },
          ];
          for (let b = 0; b < bars.length; b++) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(bars[b].w, bars[b].h, lw), view.lineMat);
            bar.position.set(bars[b].x, bars[b].y, half);
            face.add(bar);
          }
          face.rotation.y = f * Math.PI / 2;
          block.add(face);
        }
        scene.add(block);
        view.movers.push(block);
        snapTargets.push(block);
      }
      view.baseY = CONFIG.GATE_CEIL / 2;
    } else {
      // 足場は穴のマスを全部覆う1枚の石の板。北（または西）の端から伸びる
      let minCx = Infinity;
      let minCz = Infinity;
      let maxCx = -Infinity;
      let maxCz = -Infinity;
      for (let k = 0; k < d.cells.length; k++) {
        minCx = Math.min(minCx, d.cells[k][0]);
        maxCx = Math.max(maxCx, d.cells[k][0]);
        minCz = Math.min(minCz, d.cells[k][1]);
        maxCz = Math.max(maxCz, d.cells[k][1]);
      }
      view.minX = minCx * CONFIG.CELL;
      view.minZ = minCz * CONFIG.CELL;
      view.lenX = (maxCx - minCx + 1) * CONFIG.CELL;
      view.lenZ = (maxCz - minCz + 1) * CONFIG.CELL;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(view.lenX, VIEW.BRIDGE_THICK, view.lenZ), deviceStoneMat);
      slab.castShadow = true;
      slab.receiveShadow = true;
      // 板の上面の両脇に光る線を付ける
      const lineLen = Math.max(view.lenX, view.lenZ);
      for (let sgn = -1; sgn <= 1; sgn += 2) {
        let line = null;
        if (view.lenZ >= view.lenX) {
          line = new THREE.Mesh(new THREE.BoxGeometry(VIEW.DOOR_LINE_WIDTH, VIEW.DOOR_LINE_WIDTH, lineLen), view.lineMat);
          line.position.set(sgn * (view.lenX / 2 - VIEW.DOOR_LINE_INSET), VIEW.BRIDGE_THICK / 2, 0);
        } else {
          line = new THREE.Mesh(new THREE.BoxGeometry(lineLen, VIEW.DOOR_LINE_WIDTH, VIEW.DOOR_LINE_WIDTH), view.lineMat);
          line.position.set(0, VIEW.BRIDGE_THICK / 2, sgn * (view.lenZ / 2 - VIEW.DOOR_LINE_INSET));
        }
        slab.add(line);
      }
      scene.add(slab);
      view.movers.push(slab);
      snapTargets.push(slab);
    }
    // 結晶（光に反応する装置）
    view.crystalMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: VIEW.COLOR_YELLOW, emissiveIntensity: VIEW.SENSOR_DIM, roughness: VIEW.CRYSTAL_ROUGHNESS, flatShading: true });
    view.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(VIEW.SENSOR_SIZE), view.crystalMat);
    view.crystal.position.set(d.sensorPos.x, d.sensorPos.y, d.sensorPos.z);
    scene.add(view.crystal);
    deviceViews.push(view);
  }

  // 光のにじみ用の画像（中心が明るく、外へ向けて消える丸）を作る
  function makeGlowTexture() {
    const size = VIEW.GLOW_TEX_SIZE;
    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    // 中心からの距離（0〜1）ごとの濃さを、調整値の表から設定する
    for (let i = 0; i < VIEW.GLOW_STOPS.length; i++) {
      grad.addColorStop(VIEW.GLOW_STOPS[i][0], 'rgba(255,255,255,' + VIEW.GLOW_STOPS[i][1] + ')');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  const glowTex = makeGlowTexture();

  // にじみの板（いつもカメラを向く）を1枚作る
  function makeGlow(colorHex, size, opacity) {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: colorHex, transparent: true, opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(size, size, 1);
    return sp;
  }

  // 結晶のにじみ
  for (let i = 0; i < deviceViews.length; i++) {
    const d = G.devices[i];
    const glow = makeGlow(VIEW.COLOR_YELLOW, VIEW.GLOW_SIZE, VIEW.SWITCH_GLOW_OPACITY);
    glow.position.set(d.sensorPos.x + d.sensorNormal.x * VIEW.GLOW_OFFSET, d.sensorPos.y, d.sensorPos.z + d.sensorNormal.z * VIEW.GLOW_OFFSET);
    scene.add(glow);
    deviceViews[i].glow = glow;
  }

  // 出口。外の光が差し込む、青白く光る面と光源を置く
  for (let cz = 0; cz < G.mapH; cz++) {
    for (let cx = 0; cx < G.mapW; cx++) {
      if (G.cells[cz][cx].type !== 'E') { continue; }
      const light = new THREE.PointLight(VIEW.EXIT_COLOR, VIEW.EXIT_LIGHT_INTENSITY, VIEW.EXIT_LIGHT_RANGE, 2);
      light.position.set(cellCenter(cx), CONFIG.EYE_HEIGHT, cellCenter(cz));
      scene.add(light);
      // 通路が続いている側の反対の壁に、光る面を付ける
      const names = ['N', 'S', 'W', 'E'];
      for (let s = 0; s < names.length; s++) {
        const dir = SIDE_DIRS[names[s]];
        const back = getCell(cx - dir.dx, cz - dir.dz);
        if (back === null || back.type === '#') { continue; }
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(VIEW.EXIT_GLOW_W, VIEW.EXIT_GLOW_H), new THREE.MeshBasicMaterial({ color: VIEW.EXIT_COLOR, fog: false }));
        const reach = CONFIG.CELL / 2 - CONFIG.SENSOR_INSET;
        plane.position.set(cellCenter(cx) + dir.dx * reach, VIEW.EXIT_GLOW_H / 2, cellCenter(cz) + dir.dz * reach);
        // 面を通路のほうへ向ける
        plane.lookAt(cellCenter(cx), VIEW.EXIT_GLOW_H / 2, cellCenter(cz));
        scene.add(plane);
      }
    }
  }

  // -------------------------------------------------------------------
  // 回復の泉（壁の割れ目から流れ落ちて、床に溜まるドロドロのスライム）
  // -------------------------------------------------------------------
  const springMat = new THREE.MeshStandardMaterial({ color: VIEW.COLOR_YELLOW, emissive: VIEW.COLOR_YELLOW, emissiveIntensity: VIEW.SPRING_EMISSIVE, roughness: VIEW.SLIME_ROUGHNESS });
  const springBall = new THREE.SphereGeometry(1, VIEW.SPHERE_SEGS_W, VIEW.SPHERE_SEGS_H);
  const springViews = [];
  for (let i = 0; i < G.springs.length; i++) {
    const sp = G.springs[i];
    // 壁沿いの横向き（壁の向きを90度回したもの）。かたまりを左右にずらすのに使う
    const sideX = -sp.nz;
    const sideZ = sp.nx;
    // 流れの本体：壁に沿った縦長の丸い柱。壁に半分めり込ませて、岩肌の凸凹の隙間を見せない
    const flow = new THREE.Mesh(springBall, springMat);
    flow.scale.set(
      VIEW.SPRING_FLOW_WIDTH / 2 * Math.abs(sideX) + VIEW.SPRING_FLOW_THICK * Math.abs(sp.nx),
      VIEW.SPRING_FLOW_HEIGHT / 2,
      VIEW.SPRING_FLOW_WIDTH / 2 * Math.abs(sideZ) + VIEW.SPRING_FLOW_THICK * Math.abs(sp.nz));
    flow.position.set(sp.wallX, VIEW.SPRING_FLOW_HEIGHT / 2, sp.wallZ);
    scene.add(flow);
    // 床の溜まり：平たくつぶした球
    const pool = new THREE.Mesh(springBall, springMat);
    pool.scale.set(VIEW.SPRING_POOL_RADIUS, VIEW.SPRING_POOL_RADIUS * VIEW.SPRING_POOL_THICK, VIEW.SPRING_POOL_RADIUS);
    pool.position.set(sp.x, 0, sp.z);
    scene.add(pool);
    // 流れの中をゆっくり落ちていくかたまり（位置は毎フレーム動かす）
    const drips = [];
    for (let k = 0; k < VIEW.SPRING_DRIP_COUNT; k++) {
      const drip = new THREE.Mesh(springBall, springMat);
      scene.add(drip);
      drips.push(drip);
    }
    // 泉の光。スライム用の光とは別枠で、影は落とさない
    const light = new THREE.PointLight(VIEW.COLOR_YELLOW, VIEW.SPRING_LIGHT_INTENSITY, VIEW.SPRING_LIGHT_RANGE, 2);
    light.position.set(sp.x, VIEW.SPRING_LIGHT_HEIGHT, sp.z);
    scene.add(light);
    const glow = makeGlow(VIEW.COLOR_YELLOW, VIEW.SPRING_GLOW_SIZE, VIEW.GLOW_OPACITY);
    glow.position.set(sp.x, VIEW.SPRING_LIGHT_HEIGHT, sp.z);
    scene.add(glow);
    springViews.push({ drips: drips, sideX: sideX, sideZ: sideZ });
  }

  // 泉の流れを動かす。かたまりが上から下へ落ち、下に着いたら上へ戻る、を繰り返す
  function syncSprings() {
    for (let i = 0; i < G.springs.length; i++) {
      const sp = G.springs[i];
      const v = springViews[i];
      for (let k = 0; k < v.drips.length; k++) {
        // 0（上）〜1（下）の進み具合。かたまりごとに等間隔でずらす
        const raw = G.time * VIEW.SPRING_FLOW_SPEED / VIEW.SPRING_FLOW_HEIGHT + k / v.drips.length;
        const t = raw - Math.floor(raw);
        // 左右のずれは、かたまりごとに決まった値（毎回同じ並びになる）
        const sway = (hash2(k, i) * 2 - 1) * VIEW.SPRING_DRIP_SWAY;
        // 下へ行くほど縦に伸ばして、どろっと垂れる感じを出す
        const size = VIEW.SPRING_DRIP_SIZE / 2;
        v.drips[k].scale.set(size, size * (1 + t), size);
        v.drips[k].position.set(
          sp.wallX + v.sideX * sway + sp.nx * VIEW.SPRING_FLOW_THICK * (1 + t),
          VIEW.SPRING_FLOW_HEIGHT * (1 - t),
          sp.wallZ + v.sideZ * sway + sp.nz * VIEW.SPRING_FLOW_THICK * (1 + t));
      }
    }
  }

  // -------------------------------------------------------------------
  // スライムを見た目の岩肌に合わせる（ロジック部から呼ばれる）
  // -------------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const rayOrigin = new THREE.Vector3();
  const rayDir = new THREE.Vector3();
  // 光線を出し始める位置を面から離す量と、探す長さ（凸凹の深さより十分長くする）
  const SNAP_BACK = (VIEW.ROCK_BUMP_BIG + VIEW.ROCK_BUMP_SMALL + VIEW.BREAK_ROCK_BUMP) * 2;
  G.hooks.snapToSurface = function (x, y, z, nx, ny, nz) {
    rayOrigin.set(x + nx * SNAP_BACK, y + ny * SNAP_BACK, z + nz * SNAP_BACK);
    rayDir.set(-nx, -ny, -nz);
    raycaster.set(rayOrigin, rayDir);
    raycaster.far = SNAP_BACK * 2;
    const hits = raycaster.intersectObjects(snapTargets, false);
    if (hits.length === 0) { return null; }
    return { x: hits[0].point.x, y: hits[0].point.y, z: hits[0].point.z };
  };

  // -------------------------------------------------------------------
  // 光の割り当て（本物の光源は数に限りがあるので、近いスライムから順に回す）
  // -------------------------------------------------------------------
  const lightPool = [];
  for (let i = 0; i < VIEW.LIGHT_POOL_SIZE; i++) {
    const light = new THREE.PointLight(VIEW.COLOR_YELLOW, 0, VIEW.SLIME_LIGHT_RANGE, 2);
    // 先頭の数個だけ影を落とす（全部に影を付けると重いため）
    if (i < VIEW.SHADOW_LIGHT_COUNT) {
      light.castShadow = true;
      light.shadow.mapSize.set(VIEW.SHADOW_MAP_SIZE, VIEW.SHADOW_MAP_SIZE);
      light.shadow.camera.near = VIEW.SHADOW_NEAR;
      light.shadow.camera.far = VIEW.SLIME_LIGHT_RANGE;
      light.shadow.bias = VIEW.SHADOW_BIAS;
    }
    scene.add(light);
    lightPool.push({ light: light, key: null, target: 0 });
  }

  // 爆発の閃光用の光（1つを使い回す）
  const flashLight = new THREE.PointLight(VIEW.COLOR_WHITE, 0, VIEW.EXPLOSION_LIGHT_RANGE, 2);
  scene.add(flashLight);
  let flashTime = 0;

  // 自分の周りの光（タンクの光）。カメラに付いて動く
  const playerLight = new THREE.PointLight(VIEW.COLOR_YELLOW, VIEW.PLAYER_LIGHT_INTENSITY, VIEW.PLAYER_LIGHT_RANGE, 2);
  // 手元のタンクのすぐそばに置くと手元だけが白く飛ぶので、頭の少し上・後ろに置く
  playerLight.position.set(0, VIEW.PLAYER_LIGHT_UP, VIEW.PLAYER_LIGHT_BACK);
  camera.add(playerLight);

  const dangerColors = [VIEW.COLOR_YELLOW, VIEW.COLOR_ORANGE, VIEW.COLOR_RED, VIEW.COLOR_WHITE];

  // 危険の段階と点滅から、いまの色を決める。爆発直前は白と赤を交互に出す
  function slimeColorHex(count, limit, warn) {
    const level = dangerLevel(count, limit, warn >= 0);
    if (level === 3) {
      const blinkOn = Math.floor(G.time * CONFIG.WARN_BLINK_HZ * 2) % 2 === 0;
      if (blinkOn) { return VIEW.COLOR_WHITE; }
      return VIEW.COLOR_RED;
    }
    return dangerColors[level];
  }

  // いま光っている物を全部集める（かたまり・飛んでいる弾・スライムが付いた敵）
  function collectLightSources() {
    const list = [];
    for (let i = 0; i < G.blobs.length; i++) {
      const b = G.blobs[i];
      // 明るさは「強さ」の平方根に比例させる（溶け始めても急には暗くならず、だんだん弱まる）
      let intensity = VIEW.SLIME_LIGHT_INTENSITY * Math.sqrt(slimeStrength(b.slimes));
      if (b.warn >= 0) { intensity *= VIEW.WARN_LIGHT_BOOST; }
      list.push({
        key: 'b' + b.id,
        x: b.vx + b.nx * VIEW.SLIME_LIGHT_OFFSET, y: b.vy + b.ny * VIEW.SLIME_LIGHT_OFFSET, z: b.vz + b.nz * VIEW.SLIME_LIGHT_OFFSET,
        color: slimeColorHex(b.slimes.length, CONFIG.SLIME_EXPLODE_COUNT, b.warn), intensity: intensity, dist: 0,
      });
    }
    for (let i = 0; i < G.shots.length; i++) {
      const s = G.shots[i];
      list.push({ key: 's' + s.id, x: s.x, y: s.y, z: s.z, color: VIEW.COLOR_YELLOW, intensity: VIEW.SHOT_LIGHT_INTENSITY, dist: 0 });
    }
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      if (!e.alive || e.slimes.length === 0) { continue; }
      let intensity = VIEW.SLIME_LIGHT_INTENSITY * Math.sqrt(slimeStrength(e.slimes));
      if (e.warn >= 0) { intensity *= VIEW.WARN_LIGHT_BOOST; }
      list.push({
        key: 'e' + e.id, x: e.x, y: CONFIG.ENEMY_RADIUS * 2 + VIEW.SLIME_LIGHT_OFFSET, z: e.z,
        color: slimeColorHex(e.slimes.length, CONFIG.ENEMY_EXPLODE_COUNT, e.warn), intensity: intensity, dist: 0,
      });
    }
    return list;
  }

  // 光源の割り当てを更新する。一度割り当てた光は、その相手が遠ざかるまで付け替えない（ちらつき防止）
  function updateLightPool(dt) {
    const sources = collectLightSources();
    for (let i = 0; i < sources.length; i++) {
      sources[i].dist = dist3(sources[i].x, sources[i].y, sources[i].z, camera.position.x, camera.position.y, camera.position.z);
    }
    // 近い順に並べて、光の数だけ選ぶ
    sources.sort(function (a, b) { return a.dist - b.dist; });
    const wanted = sources.slice(0, VIEW.LIGHT_POOL_SIZE);
    const taken = {};
    // すでに割り当て済みの光：相手がまだ選ばれていれば追従、外れていれば消していく
    for (let i = 0; i < lightPool.length; i++) {
      const slot = lightPool[i];
      slot.target = 0;
      if (slot.key === null) { continue; }
      for (let k = 0; k < wanted.length; k++) {
        if (wanted[k].key === slot.key) {
          slot.light.position.set(wanted[k].x, wanted[k].y, wanted[k].z);
          slot.light.color.setHex(wanted[k].color);
          slot.target = wanted[k].intensity;
          taken[slot.key] = true;
        }
      }
      // 消えきった光は、別の相手に回せるよう空きに戻す
      if (slot.target === 0 && slot.light.intensity < VIEW.LIGHT_FREE_EPSILON) { slot.key = null; }
    }
    // まだ光が無い相手に、空いている光を割り当てる
    for (let k = 0; k < wanted.length; k++) {
      if (taken[wanted[k].key]) { continue; }
      for (let i = 0; i < lightPool.length; i++) {
        const slot = lightPool[i];
        if (slot.key !== null) { continue; }
        slot.key = wanted[k].key;
        slot.light.position.set(wanted[k].x, wanted[k].y, wanted[k].z);
        slot.light.color.setHex(wanted[k].color);
        slot.light.intensity = 0;
        slot.target = wanted[k].intensity;
        break;
      }
    }
    // 明るさは目標へなめらかに近づける（急に点いたり消えたりしないように）
    const rate = Math.min(1, VIEW.LIGHT_FADE_RATE * dt);
    for (let i = 0; i < lightPool.length; i++) {
      const slot = lightPool[i];
      slot.light.intensity += (slot.target - slot.light.intensity) * rate;
    }
  }

  // -------------------------------------------------------------------
  // かたまり・弾の見た目
  // -------------------------------------------------------------------
  const sphereGeo = new THREE.SphereGeometry(1, VIEW.SPHERE_SEGS_W, VIEW.SPHERE_SEGS_H);
  const blobViews = {};   // かたまりの番号 → 見た目
  const shotViews = {};   // 弾の番号 → 見た目
  const UP = new THREE.Vector3(0, 1, 0);
  const tmpV = new THREE.Vector3();

  // かたまりの見た目を作る
  function makeBlobView(b) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: VIEW.COLOR_YELLOW, emissive: VIEW.COLOR_YELLOW, emissiveIntensity: VIEW.BLOB_EMISSIVE, roughness: VIEW.SLIME_ROUGHNESS });
    // 本体。面に押しつぶされた形にする（面の向きが group の上方向）
    const body = new THREE.Mesh(sphereGeo, mat);
    body.scale.set(1, VIEW.BLOB_FLATTEN, 1);
    group.add(body);
    // 周りに小さな粒を付けて、どろっと飛び散った感じにする。位置は番号から決まった角度で散らす
    for (let i = 0; i < VIEW.BLOB_DRIP_COUNT; i++) {
      const ang = hash2(b.id, i) * Math.PI * 2;
      const drip = new THREE.Mesh(sphereGeo, mat);
      const size = VIEW.BLOB_DRIP_SIZE * (1 - VIEW.BLOB_DRIP_SIZE_VARY * hash2(i, b.id));
      drip.scale.set(size, size * VIEW.BLOB_FLATTEN, size);
      drip.position.set(Math.cos(ang) * VIEW.BLOB_DRIP_SPREAD, 0, Math.sin(ang) * VIEW.BLOB_DRIP_SPREAD);
      group.add(drip);
    }
    group.position.set(b.vx, b.vy, b.vz);
    // 面の向きに合わせて回す
    tmpV.set(b.nx, b.ny, b.nz);
    group.quaternion.setFromUnitVectors(UP, tmpV);
    const glow = makeGlow(VIEW.COLOR_YELLOW, VIEW.GLOW_SIZE, VIEW.GLOW_OPACITY);
    glow.position.set(b.vx + b.nx * VIEW.GLOW_OFFSET, b.vy + b.ny * VIEW.GLOW_OFFSET, b.vz + b.nz * VIEW.GLOW_OFFSET);
    scene.add(group);
    scene.add(glow);
    return { group: group, mat: mat, glow: glow };
  }

  // 見た目を場面から外して、材質を片付ける
  function disposeView(v) {
    scene.remove(v.group);
    scene.remove(v.glow);
    v.mat.dispose();
    v.glow.material.dispose();
  }

  // かたまりの見た目を、いまの状態に合わせる
  function syncBlobs(dt) {
    const alive = {};
    for (let i = 0; i < G.blobs.length; i++) {
      const b = G.blobs[i];
      alive[b.id] = true;
      if (!blobViews[b.id]) { blobViews[b.id] = makeBlobView(b); }
      const v = blobViews[b.id];
      // 大きさは「強さ」の3乗根（体積のイメージ）。溶けると小さくなるが、下限より小さくはしない
      const strength = slimeStrength(b.slimes);
      let scale = VIEW.BLOB_RADIUS * Math.max(VIEW.BLOB_MIN_SCALE, Math.cbrt(strength));
      // 着弾直後のぷるん
      b.pop = Math.max(0, b.pop - VIEW.BLOB_POP_RATE * dt);
      scale *= 1 + VIEW.BLOB_POP_SCALE * b.pop;
      // 爆発直前は、残り時間に合わせて膨らませる
      if (b.warn >= 0) {
        const t = 1 - b.warn / CONFIG.EXPLODE_WARN_SEC;
        scale *= 1 + (CONFIG.WARN_SWELL_SCALE - 1) * t;
      }
      v.group.scale.setScalar(scale);
      const hex = slimeColorHex(b.slimes.length, CONFIG.SLIME_EXPLODE_COUNT, b.warn);
      v.mat.color.setHex(hex);
      v.mat.emissive.setHex(hex);
      v.glow.material.color.setHex(hex);
      // にじみは、溶けるにつれて薄くする
      v.glow.material.opacity = VIEW.GLOW_OPACITY * Math.min(1, Math.sqrt(strength));
    }
    // 無くなったかたまりの見た目を消す
    for (const id in blobViews) {
      if (!alive[id]) {
        disposeView(blobViews[id]);
        delete blobViews[id];
      }
    }
  }

  // 飛んでいる弾の見た目を、いまの状態に合わせる
  function syncShots() {
    const alive = {};
    for (let i = 0; i < G.shots.length; i++) {
      const s = G.shots[i];
      alive[s.id] = true;
      if (!shotViews[s.id]) {
        const mat = new THREE.MeshBasicMaterial({ color: VIEW.COLOR_YELLOW });
        const mesh = new THREE.Mesh(sphereGeo, mat);
        mesh.scale.setScalar(CONFIG.SHOT_RADIUS);
        const glow = makeGlow(VIEW.COLOR_YELLOW, VIEW.SHOT_GLOW_SIZE, VIEW.GLOW_OPACITY);
        scene.add(mesh);
        scene.add(glow);
        shotViews[s.id] = { group: mesh, mat: mat, glow: glow };
      }
      const v = shotViews[s.id];
      v.group.position.set(s.x, s.y, s.z);
      v.glow.position.set(s.x, s.y, s.z);
    }
    for (const id in shotViews) {
      if (!alive[id]) {
        disposeView(shotViews[id]);
        delete shotViews[id];
      }
    }
  }

  // -------------------------------------------------------------------
  // 敵の見た目
  // -------------------------------------------------------------------
  const enemyViews = [];
  const enemyMat = new THREE.MeshStandardMaterial({ color: VIEW.ENEMY_COLOR, roughness: VIEW.ENEMY_ROUGHNESS });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: VIEW.ENEMY_EYE_COLOR, emissiveIntensity: VIEW.ENEMY_EYE_EMISSIVE });
  for (let i = 0; i < G.enemies.length; i++) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(sphereGeo, enemyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    // 目を2つ、体の前面（+z 側）に付ける
    for (let sgn = -1; sgn <= 1; sgn += 2) {
      const eye = new THREE.Mesh(sphereGeo, eyeMat);
      eye.scale.setScalar(VIEW.ENEMY_EYE_SIZE / CONFIG.ENEMY_RADIUS);
      // 体は半径1の球を拡大して描くので、目の位置も半径1の球の表面に乗るように正規化する
      tmpV.set(sgn * VIEW.ENEMY_EYE_GAP, VIEW.ENEMY_EYE_HEIGHT, CONFIG.ENEMY_RADIUS).normalize();
      eye.position.copy(tmpV);
      group.add(eye);
    }
    // くっついたスライムの粒（最大数ぶん先に作って、付いた数だけ見せる）
    const slimeMat = new THREE.MeshStandardMaterial({ color: VIEW.COLOR_YELLOW, emissive: VIEW.COLOR_YELLOW, emissiveIntensity: VIEW.BLOB_EMISSIVE, roughness: VIEW.SLIME_ROUGHNESS });
    const bits = [];
    for (let k = 0; k < CONFIG.ENEMY_EXPLODE_COUNT; k++) {
      const bit = new THREE.Mesh(sphereGeo, slimeMat);
      bit.scale.setScalar(VIEW.ENEMY_SLIME_SIZE / CONFIG.ENEMY_RADIUS);
      // 体の上半分に、決まった角度の刻みでぐるっと散らす
      const ang = k * VIEW.ENEMY_SLIME_SPREAD;
      const up = VIEW.ENEMY_SLIME_UP_MIN + VIEW.ENEMY_SLIME_UP_VARY * hash2(k, i);
      tmpV.set(Math.cos(ang), up, Math.sin(ang)).normalize();
      bit.position.copy(tmpV);
      bit.visible = false;
      group.add(bit);
      bits.push(bit);
    }
    const glow = makeGlow(VIEW.COLOR_YELLOW, VIEW.GLOW_SIZE, 0);
    scene.add(group);
    scene.add(glow);
    enemyViews.push({ group: group, bits: bits, slimeMat: slimeMat, glow: glow });
  }

  // 敵の見た目を、いまの状態に合わせる
  function syncEnemies() {
    for (let i = 0; i < G.enemies.length; i++) {
      const e = G.enemies[i];
      const v = enemyViews[i];
      v.group.visible = e.alive;
      v.glow.visible = e.alive;
      if (!e.alive) { continue; }
      // 歩いている間は上下に揺らす。構えの間は縮み、爆発直前は膨らむ
      let sy = VIEW.ENEMY_SQUASH_Y;
      let sxz = 1;
      let bob = Math.sin(G.time * VIEW.ENEMY_BOB_SPEED + i) * VIEW.ENEMY_BOB;
      if (e.state === 'windup') {
        sy -= VIEW.ENEMY_WINDUP_SQUASH;
        sxz += VIEW.ENEMY_WINDUP_SQUASH;
        bob = 0;
      }
      if (e.warn >= 0) {
        const t = 1 - e.warn / CONFIG.EXPLODE_WARN_SEC;
        const swell = 1 + (CONFIG.WARN_SWELL_SCALE - 1) * t * VIEW.ENEMY_SWELL_RATIO;
        sy *= swell;
        sxz *= swell;
      }
      v.group.scale.set(CONFIG.ENEMY_RADIUS * sxz, CONFIG.ENEMY_RADIUS * sy, CONFIG.ENEMY_RADIUS * sxz);
      v.group.position.set(e.x, CONFIG.ENEMY_RADIUS * sy + bob + VIEW.ENEMY_BOB, e.z);
      v.group.rotation.y = e.faceYaw;
      // 付いたスライムの数だけ粒を見せて、危険の段階の色にする
      const hex = slimeColorHex(e.slimes.length, CONFIG.ENEMY_EXPLODE_COUNT, e.warn);
      v.slimeMat.color.setHex(hex);
      v.slimeMat.emissive.setHex(hex);
      for (let k = 0; k < v.bits.length; k++) {
        v.bits[k].visible = k < e.slimes.length;
      }
      v.glow.position.set(e.x, CONFIG.ENEMY_RADIUS * 2, e.z);
      v.glow.material.color.setHex(hex);
      v.glow.material.opacity = VIEW.GLOW_OPACITY * Math.min(1, Math.sqrt(slimeStrength(e.slimes)));
    }
  }

  // -------------------------------------------------------------------
  // 蝶の見た目
  // -------------------------------------------------------------------
  // 羽1枚の形（付け根が原点の三角形）
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, VIEW.BUTTERFLY_WING_WIDTH / 2,
    0, 0, -VIEW.BUTTERFLY_WING_WIDTH / 2,
    VIEW.BUTTERFLY_WING_LEN, 0, 0,
  ], 3));
  const butterflyColor = new THREE.Color(VIEW.BUTTERFLY_COLOR).multiplyScalar(VIEW.BUTTERFLY_BRIGHT);
  const wingMat = new THREE.MeshBasicMaterial({ color: butterflyColor, side: THREE.DoubleSide });
  const butterflyViews = [];
  for (let i = 0; i < G.butterflies.length; i++) {
    const group = new THREE.Group();
    // 向き→傾きの順に回す
    group.rotation.order = 'YXZ';
    const left = new THREE.Mesh(wingGeo, wingMat);
    const right = new THREE.Mesh(wingGeo, wingMat);
    // 右の羽は左右を反転して付ける
    right.scale.x = -1;
    group.add(left);
    group.add(right);
    const glow = makeGlow(VIEW.BUTTERFLY_COLOR, VIEW.BUTTERFLY_GLOW_SIZE, VIEW.BUTTERFLY_GLOW_OPACITY);
    scene.add(group);
    scene.add(glow);
    butterflyViews.push({ group: group, left: left, right: right, glow: glow });
  }

  // 蝶の見た目を、いまの状態に合わせる
  function syncButterflies() {
    for (let i = 0; i < G.butterflies.length; i++) {
      const b = G.butterflies[i];
      const v = butterflyViews[i];
      v.group.visible = b.alive;
      v.glow.visible = b.alive;
      if (!b.alive) { continue; }
      v.group.position.set(b.x, b.y, b.z);
      v.glow.position.set(b.x, b.y, b.z);
      // 進んでいる向きへ体を向ける
      v.group.rotation.y = Math.atan2(b.vx, b.vz);
      // 体を起こして、羽の面が横からも見えるようにする（水平のままだと線にしか見えないため）
      v.group.rotation.x = -VIEW.BUTTERFLY_TILT;
      // 羽ばたき。左右の羽を逆向きに振る
      // 羽は持ち上げた角度を中心に振る（水平を中心にすると、横から見た時に線にしか見えないため）
      const flap = VIEW.BUTTERFLY_FLAP_BASE + Math.sin(G.time * VIEW.BUTTERFLY_FLAP_SPEED + b.phase) * VIEW.BUTTERFLY_FLAP_ANGLE;
      v.left.rotation.z = flap;
      v.right.rotation.z = -flap;
    }
  }

  // -------------------------------------------------------------------
  // 粒の演出（着弾・爆発・回収・破片）
  // -------------------------------------------------------------------
  const particles = [];
  const particlePos = new Float32Array(VIEW.PARTICLE_MAX * 3);
  const particleCol = new Float32Array(VIEW.PARTICLE_MAX * 3);
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePos, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(particleCol, 3));
  const particleMat = new THREE.PointsMaterial({ size: VIEW.PARTICLE_SIZE, map: glowTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const particlePoints = new THREE.Points(particleGeo, particleMat);
  // 粒は広い範囲に散るので、画面外判定で消されないようにする
  particlePoints.frustumCulled = false;
  scene.add(particlePoints);
  const tmpColor = new THREE.Color();

  // 粒をまとめて出す。四方八方へ、速さに少しばらつきを付けて飛ばす
  function spawnBurst(x, y, z, count, speed, colorHex, life) {
    tmpColor.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      if (particles.length >= VIEW.PARTICLE_MAX) { return; }
      // 球面上のばらけた向き（演出なので本物の乱数を使う。ルールには影響しない）
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const sp = speed * (1 - VIEW.PARTICLE_SPEED_VARY * Math.random());
      particles.push({
        x: x, y: y, z: z,
        vx: Math.cos(a) * r * sp, vy: u * sp, vz: Math.sin(a) * r * sp,
        life: life * (1 - VIEW.PARTICLE_LIFE_VARY * Math.random()), maxLife: life,
        r: tmpColor.r, g: tmpColor.g, b: tmpColor.b,
      });
    }
  }

  // 粒を進めて、描画用の配列に書き込む
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy -= VIEW.PARTICLE_GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
    for (let i = 0; i < VIEW.PARTICLE_MAX; i++) {
      const o = i * 3;
      if (i < particles.length) {
        const p = particles[i];
        // 残り寿命に合わせて暗くする（加算合成なので、色を暗くすると消えて見える）
        const k = p.life / p.maxLife;
        particlePos[o] = p.x;
        particlePos[o + 1] = p.y;
        particlePos[o + 2] = p.z;
        particleCol[o] = p.r * k;
        particleCol[o + 1] = p.g * k;
        particleCol[o + 2] = p.b * k;
      } else {
        // 使っていない粒は黒（加算合成では見えない）にしておく
        particleCol[o] = 0;
        particleCol[o + 1] = 0;
        particleCol[o + 2] = 0;
      }
    }
    particleGeo.attributes.position.needsUpdate = true;
    particleGeo.attributes.color.needsUpdate = true;
  }

  // -------------------------------------------------------------------
  // 手元のタンク
  // -------------------------------------------------------------------
  const gun = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({ color: VIEW.GUN_METAL_COLOR, roughness: VIEW.GUN_ROUGHNESS, metalness: VIEW.GUN_METALNESS });
  // 筒（前へ向ける）
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(VIEW.GUN_BARREL_RADIUS, VIEW.GUN_BARREL_RADIUS, VIEW.GUN_BARREL_LEN, VIEW.CYLINDER_SEGS), gunMetal);
  barrel.rotation.x = Math.PI / 2;
  gun.add(barrel);
  // タンクのガラス（筒の上に、筒と同じ向きで寝かせて載せる）
  const tankY = VIEW.GUN_BARREL_RADIUS + VIEW.GUN_TANK_RADIUS; // タンクの中心の高さ（筒の上に接する位置）
  const tankGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(VIEW.GUN_TANK_RADIUS, VIEW.GUN_TANK_RADIUS, VIEW.GUN_TANK_LEN, VIEW.CYLINDER_SEGS),
    new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: VIEW.GUN_GLASS_OPACITY, roughness: VIEW.GUN_GLASS_ROUGHNESS, depthWrite: false }));
  tankGlass.rotation.x = Math.PI / 2;
  tankGlass.position.set(0, tankY, 0);
  gun.add(tankGlass);
  // タンクの中のスライム。残量に合わせて長さを変える（ガラスより少し細くして中に収める）
  const liquidMat = new THREE.MeshStandardMaterial({ color: VIEW.COLOR_YELLOW, emissive: VIEW.COLOR_YELLOW, emissiveIntensity: VIEW.GUN_LIQUID_BRIGHT, roughness: VIEW.SLIME_ROUGHNESS });
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(VIEW.GUN_TANK_RADIUS * VIEW.GUN_LIQUID_FIT, VIEW.GUN_TANK_RADIUS * VIEW.GUN_LIQUID_FIT, VIEW.GUN_TANK_LEN, VIEW.CYLINDER_SEGS), liquidMat);
  liquid.rotation.x = Math.PI / 2;
  gun.add(liquid);
  gun.position.set(VIEW.GUN_POS_X, VIEW.GUN_POS_Y, VIEW.GUN_POS_Z);
  camera.add(gun);
  let gunKick = 0;   // 撃った反動の残り（0〜1）
  let walkPhase = 0; // 歩きの揺れの進み具合

  // 手元のタンクを、残量と反動に合わせる
  function syncGun(dt, moving) {
    const frac = G.player.ammo / CONFIG.TANK_MAX;
    // 中身は手前（後ろの端）から溜まって見えるよう、長さを縮めて後ろへ寄せる
    liquid.visible = frac > 0;
    liquid.scale.y = Math.max(frac, VIEW.GUN_LIQUID_MIN);
    liquid.position.set(0, tankY, VIEW.GUN_TANK_LEN * (1 - frac) / 2);
    gunKick = Math.max(0, gunKick - VIEW.GUN_RECOIL_RATE * dt);
    if (moving) { walkPhase += VIEW.GUN_SWAY_SPEED * dt; }
    gun.position.set(
      VIEW.GUN_POS_X + Math.cos(walkPhase) * VIEW.GUN_SWAY,
      VIEW.GUN_POS_Y + Math.abs(Math.sin(walkPhase)) * VIEW.GUN_SWAY,
      VIEW.GUN_POS_Z + gunKick * VIEW.GUN_RECOIL);
  }

  // -------------------------------------------------------------------
  // 音（短い効果音をその場で合成する。音声ファイルは使わない）
  // -------------------------------------------------------------------
  let audioCtx = null;

  // 音の準備。ブラウザの決まりで、最初の操作の後でないと鳴らせない
  function initAudio() {
    if (!VIEW.SOUND_ENABLED || audioCtx !== null) { return; }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) { return; }
    audioCtx = new Ctor();
  }

  // 高さが変わっていく単純な音を鳴らす
  function tone(type, freqFrom, freqTo, sec, vol) {
    if (audioCtx === null) { return; }
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(freqTo, t + sec);
    gain.gain.setValueAtTime(vol * VIEW.SOUND_VOLUME, t);
    gain.gain.exponentialRampToValueAtTime(VIEW.SOUND_SILENCE, t + sec);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + sec);
  }

  // ざーっという雑音を鳴らす（爆発や着弾用）。cutoff を下げるとこもった低い音になる
  function noiseBurst(sec, vol, cutoff) {
    if (audioCtx === null) { return; }
    const t = audioCtx.currentTime;
    const len = Math.floor(audioCtx.sampleRate * sec);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) { data[i] = Math.random() * 2 - 1; }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol * VIEW.SOUND_VOLUME, t);
    gain.gain.exponentialRampToValueAtTime(VIEW.SOUND_SILENCE, t + sec);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    src.start(t);
  }

  // 名前で効果音を鳴らす。音の中身（高さ・長さ・音量）は調整値の表 VIEW.SOUNDS にある
  function playSound(name) {
    const parts = VIEW.SOUNDS[name];
    for (let i = 0; i < parts.length; i++) {
      const s = parts[i];
      if (s.kind === 'noise') {
        noiseBurst(s.sec, s.vol, s.cutoff);
      } else {
        tone(s.kind, s.from, s.to, s.sec, s.vol);
      }
    }
  }

  // -------------------------------------------------------------------
  // 出来事に合わせた演出（ロジック部が記録した出来事を読んで、粒・音・揺れを出す）
  // -------------------------------------------------------------------
  let shake = 0;      // 画面の揺れの大きさ（m）
  let hurtFlash = 0;  // 赤いふちの濃さ（0〜1）

  function handleEvents() {
    for (let i = 0; i < G.events.length; i++) {
      const ev = G.events[i];
      if (ev.type === 'shot') {
        gunKick = 1;
        playSound('shot');
      } else if (ev.type === 'splat') {
        spawnBurst(ev.x, ev.y, ev.z, VIEW.SPLAT_COUNT, VIEW.SPLAT_SPEED, VIEW.COLOR_YELLOW, VIEW.SPLAT_LIFE);
        playSound('splat');
      } else if (ev.type === 'warn') {
        playSound('warn');
      } else if (ev.type === 'explode') {
        spawnBurst(ev.x, ev.y, ev.z, VIEW.EXPLOSION_COUNT, VIEW.EXPLOSION_SPEED, VIEW.COLOR_YELLOW, VIEW.EXPLOSION_LIFE);
        flashLight.position.set(ev.x, ev.y, ev.z);
        flashTime = VIEW.EXPLOSION_LIGHT_SEC;
        // 揺れは、爆発が遠いほど弱くする
        const d = dist3(ev.x, ev.y, ev.z, camera.position.x, camera.position.y, camera.position.z);
        shake = Math.max(shake, VIEW.SHAKE_EXPLOSION * Math.max(0, 1 - d / VIEW.SHAKE_RANGE));
        playSound('explode');
      } else if (ev.type === 'rockBreak') {
        spawnBurst(ev.x, ev.y, ev.z, VIEW.DEBRIS_COUNT, VIEW.DEBRIS_SPEED, VIEW.DEBRIS_COLOR, VIEW.DEBRIS_LIFE);
        playSound('rockBreak');
      } else if (ev.type === 'enemyDie') {
        spawnBurst(ev.x, ev.y, ev.z, VIEW.DEBRIS_COUNT, VIEW.DEBRIS_SPEED, VIEW.ENEMY_DIE_COLOR, VIEW.DEBRIS_LIFE);
        playSound('enemyDie');
      } else if (ev.type === 'collect') {
        spawnBurst(ev.x, ev.y, ev.z, VIEW.COLLECT_COUNT, VIEW.COLLECT_SPEED, VIEW.BUTTERFLY_COLOR, VIEW.COLLECT_LIFE);
        playSound('collect');
      } else if (ev.type === 'hurt') {
        hurtFlash = 1;
        shake = Math.max(shake, VIEW.SHAKE_HURT);
        playSound('hurt');
      } else if (ev.type === 'empty') {
        playSound('empty');
      } else if (ev.type === 'windup') {
        playSound('windup');
      } else if (ev.type === 'device') {
        playSound('device');
      } else if (ev.type === 'spring') {
        spawnBurst(ev.x, VIEW.SPRING_LIGHT_HEIGHT, ev.z, VIEW.SPRING_BURST_COUNT, VIEW.SPRING_BURST_SPEED, VIEW.COLOR_YELLOW, VIEW.SPRING_BURST_LIFE);
        playSound('spring');
      } else if (ev.type === 'respawn') {
        playSound('respawn');
      } else if (ev.type === 'clear') {
        playSound('clear');
      }
    }
    G.events.length = 0;
  }

  // -------------------------------------------------------------------
  // 仕掛けと岩の見た目
  // -------------------------------------------------------------------
  const switchOffColor = new THREE.Color(VIEW.COLOR_YELLOW); // スイッチが入っていない時の色（スライムと同じ黄色）
  const switchOnColor = new THREE.Color(VIEW.DEVICE_COLOR);   // スイッチが入っている時の色（青）
  const switchColor = new THREE.Color();                      // いまの色（計算用）
  function syncWorld(dt) {
    for (let i = 0; i < G.rocks.length; i++) {
      rockViews[i].visible = G.rocks[i].alive;
    }
    for (let i = 0; i < G.devices.length; i++) {
      const d = G.devices[i];
      const v = deviceViews[i];
      if (d.kind === 'door') {
        // 開くほど床の下へ沈む（上へ上げると、隣の高い天井の隙間から扉が見えてしまうため）。
        // 沈みきった時に上面が床と重なってちらつかないよう、少し余分に沈める
        for (let k = 0; k < v.movers.length; k++) {
          v.movers[k].position.y = v.baseY - d.open * (CONFIG.GATE_CEIL + VIEW.DOOR_SINK_EXTRA);
        }
      } else {
        // 足場は北（または西）の端から伸びる。長いほうの軸を縮めて、端を固定する
        const slab = v.movers[0];
        const s = Math.max(d.open, VIEW.GUN_LIQUID_MIN);
        slab.visible = d.open > 0;
        if (v.lenZ >= v.lenX) {
          slab.scale.set(1, 1, s);
          slab.position.set(v.minX + v.lenX / 2, -VIEW.BRIDGE_THICK / 2, v.minZ + v.lenZ * s / 2);
        } else {
          slab.scale.set(s, 1, 1);
          slab.position.set(v.minX + v.lenX * s / 2, -VIEW.BRIDGE_THICK / 2, v.minZ + v.lenZ / 2);
        }
      }
      // スイッチと模様の色。普段はスライムと同じ黄色で、スライムが当たっている間は青になる。
      // onMix は 0（黄色）〜1（青）で、急に切り替わらないよう少しずつ寄せる
      let mixTarget = 0;
      if (d.lit) { mixTarget = 1; }
      v.onMix += (mixTarget - v.onMix) * Math.min(1, VIEW.SWITCH_COLOR_RATE * dt);
      switchColor.copy(switchOffColor).lerp(switchOnColor, v.onMix);
      // 明るさ。黄色の間は「ここに当てる」と分かるよう、ゆっくり明滅させる。青になるほど明滅を止めて強く光らせる
      const pulse = 1 - VIEW.SWITCH_PULSE_DEPTH * (0.5 + 0.5 * Math.sin(G.time * VIEW.SWITCH_PULSE_SPEED));
      const offBright = VIEW.SENSOR_DIM * pulse;
      const bright = offBright + (VIEW.SENSOR_BRIGHT - offBright) * v.onMix;
      v.crystalMat.emissive.copy(switchColor);
      v.crystalMat.emissiveIntensity = bright;
      v.lineMat.emissive.copy(switchColor);
      v.lineMat.emissiveIntensity = bright;
      v.crystal.rotation.y += VIEW.SENSOR_SPIN * dt;
      v.glow.material.color.copy(switchColor);
    }
  }

  // -------------------------------------------------------------------
  // 画面の表示（体力・タンク・ヒント・重ね画面）
  // -------------------------------------------------------------------
  const el = {
    hpFill: document.getElementById('hpFill'),
    tankFill: document.getElementById('tankFill'),
    tankNum: document.getElementById('tankNum'),
    hint: document.getElementById('hint'),
    hurt: document.getElementById('hurt'),
    overlay: document.getElementById('overlay'),
    ovTitle: document.getElementById('ovTitle'),
    ovSub: document.getElementById('ovSub'),
    ovHelp: document.getElementById('ovHelp'),
    ovGo: document.getElementById('ovGo'),
    debug: document.getElementById('debug'),
  };
  if (DEBUG_MODE) { el.debug.style.display = 'block'; }
  let paused = false;        // 一時停止中か
  let overlayKey = '';       // いま出している重ね画面の種類（同じ内容を毎フレーム書き直さないため）

  // 重ね画面の文を、ゲームの状態に合わせて出し分ける
  function syncOverlay() {
    let key = 'none';
    if (G.mode === 'title') { key = 'title'; }
    if (G.mode === 'dead') { key = 'dead'; }
    if (G.mode === 'clear') { key = 'clear'; }
    if (G.mode === 'play' && paused) { key = 'pause'; }
    if (key === overlayKey) { return; }
    overlayKey = key;
    if (key === 'none') {
      el.overlay.style.display = 'none';
      return;
    }
    el.overlay.style.display = 'flex';
    el.ovHelp.style.display = 'none';
    if (key === 'title') {
      el.ovTitle.textContent = '発光スライムの洞窟';
      el.ovSub.textContent = '試作版　暗い洞窟を照らして、出口を目指します';
      el.ovHelp.style.display = '';
      el.ovGo.textContent = 'クリック（パッドはAボタン）で開始';
    } else if (key === 'pause') {
      el.ovTitle.textContent = '一時停止';
      el.ovSub.textContent = '';
      el.ovHelp.style.display = '';
      el.ovGo.textContent = 'クリック（パッドはAボタン）で再開';
    } else if (key === 'dead') {
      el.ovTitle.textContent = '力尽きました';
      el.ovSub.textContent = '';
      el.ovGo.textContent = 'クリック（パッドはAボタン）で最初から';
    } else if (key === 'clear') {
      el.ovTitle.textContent = '出口に着きました';
      el.ovSub.textContent = '時間 ' + G.time.toFixed(1) + ' 秒\n撃った数 ' + G.stats.shots + '　爆発 ' + G.stats.explosions + '　倒した敵 ' + G.stats.kills + '　集めた蝶 ' + G.stats.collected;
      el.ovGo.textContent = 'クリック（パッドはAボタン）でもう一度';
    }
  }

  // ゲージやヒントを、いまの状態に合わせる
  function syncHud(dt) {
    const p = G.player;
    el.hpFill.style.width = (p.hp / CONFIG.HP_MAX * 100) + '%';
    el.tankFill.style.width = (p.ammo / CONFIG.TANK_MAX * 100) + '%';
    el.tankNum.textContent = String(p.ammo);
    if (G.hintTimer > 0) {
      el.hint.textContent = G.hintText;
      el.hint.style.opacity = '1';
    } else {
      el.hint.style.opacity = '0';
    }
    hurtFlash = Math.max(0, hurtFlash - VIEW.HURT_FADE * dt);
    el.hurt.style.opacity = String(hurtFlash);
    syncOverlay();
  }

  // -------------------------------------------------------------------
  // 操作（マウス＋キーボード、ゲームパッド）
  // -------------------------------------------------------------------
  const keys = {};          // 押されているキー
  let mouseDX = 0;          // 前回読んでからのマウスの横の動き（ピクセル）
  let mouseDY = 0;          // 同、縦
  let fireQueued = false;   // 撃つ操作が入ったか（1回読んだら消す）
  let padFireHeld = false;  // パッドの射撃ボタンを押し続けているか（押した瞬間だけ撃つため）
  let padStartHeld = false; // パッドの開始ボタンを押し続けているか
  let usingPadMode = false; // 最後に使ったのがパッドか（パッドなら、マウスの固定が外れても止めない）

  // パッドのボタン番号（標準配置）
  const PAD_BUTTON_A = 0;
  const PAD_BUTTON_RB = 5;
  const PAD_BUTTON_RT = 7;
  const PAD_BUTTON_START = 9;
  const PAD_TRIGGER_THRESHOLD = 0.5; // トリガーをこれ以上引いたら「押した」とする

  document.addEventListener('keydown', function (e) { keys[e.code] = true; });
  document.addEventListener('keyup', function (e) { keys[e.code] = false; });
  document.addEventListener('mousemove', function (e) {
    // マウスを画面に固定している間だけ、視点の動きとして受け取る
    if (document.pointerLockElement === renderer.domElement) {
      mouseDX += e.movementX;
      mouseDY += e.movementY;
    }
  });
  document.addEventListener('mousedown', function (e) {
    if (e.button !== 0) { return; }
    if (document.pointerLockElement === renderer.domElement && G.mode === 'play' && !paused) {
      fireQueued = true;
      usingPadMode = false;
    }
  });

  // マウスを画面に固定する。固定が外れたら一時停止にする
  function requestLock() {
    const res = renderer.domElement.requestPointerLock();
    // Esc の直後などは固定を断られることがある。その時は一時停止のままにして、もう一度のクリックを待つ
    if (res && res.catch) { res.catch(function () { /* 断られた時は何もしない（重ね画面が残る） */ }); }
  }
  document.addEventListener('pointerlockchange', function () {
    const locked = document.pointerLockElement === renderer.domElement;
    if (locked) {
      paused = false;
    } else if (G.mode === 'play' && !usingPadMode) {
      paused = true;
    }
  });

  // 開始・再開・やり直しの操作（重ね画面のクリックと、パッドのAボタンで共通）
  function pressStart(fromPad) {
    initAudio();
    usingPadMode = fromPad;
    if (G.mode === 'dead' || G.mode === 'clear') {
      // やり直し。ロジックを最初に戻す（見た目は毎フレームの同期で追従する）
      resetGame();
    }
    G.mode = 'play';
    if (fromPad) {
      paused = false;
    } else {
      // マウス操作では、固定できた時に一時停止が解ける
      paused = true;
      requestLock();
    }
  }
  el.overlay.addEventListener('click', function () { pressStart(false); });

  // スティックの遊びを取り除く（遊びの外側が 0〜1 になるよう引き伸ばす）
  function applyDeadzone(v) {
    const a = Math.abs(v);
    if (a < CONFIG.PAD_DEADZONE) { return 0; }
    return Math.sign(v) * (a - CONFIG.PAD_DEADZONE) / (1 - CONFIG.PAD_DEADZONE);
  }

  // ボタンが押されているか（トリガーは引き具合で判定）
  function padPressed(pad, index) {
    const b = pad.buttons[index];
    if (!b) { return false; }
    return b.pressed || b.value > PAD_TRIGGER_THRESHOLD;
  }

  // このフレームの操作をまとめて読む
  function readInput(dt) {
    const input = { moveX: 0, moveZ: 0, lookX: 0, lookY: 0, fire: false, usingPad: false };
    // ---- キーボード ----
    if (keys['KeyW'] || keys['ArrowUp']) { input.moveZ += 1; }
    if (keys['KeyS'] || keys['ArrowDown']) { input.moveZ -= 1; }
    if (keys['KeyD'] || keys['ArrowRight']) { input.moveX += 1; }
    if (keys['KeyA'] || keys['ArrowLeft']) { input.moveX -= 1; }
    // ---- マウス ----
    input.lookX += mouseDX * CONFIG.MOUSE_SENS;
    input.lookY += mouseDY * CONFIG.MOUSE_SENS;
    mouseDX = 0;
    mouseDY = 0;
    if (fireQueued) { input.fire = true; }
    fireQueued = false;
    // ---- ゲームパッド ----
    let pads = [];
    if (navigator.getGamepads) { pads = navigator.getGamepads(); }
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      if (!pad || !pad.connected) { continue; }
      const lx = applyDeadzone(pad.axes[0] || 0);
      const ly = applyDeadzone(pad.axes[1] || 0);
      const rx = applyDeadzone(pad.axes[2] || 0);
      const ry = applyDeadzone(pad.axes[3] || 0);
      input.moveX += lx;
      input.moveZ -= ly;
      if (rx !== 0 || ry !== 0) {
        input.lookX += rx * CONFIG.PAD_LOOK_SPEED * dt;
        input.lookY += ry * CONFIG.PAD_LOOK_SPEED * dt;
        // 狙い補助は、パッドで視点を動かしている時だけ効かせる
        input.usingPad = true;
        usingPadMode = true;
      }
      // 射撃は押した瞬間だけ（1発ずつ）
      const fireNow = padPressed(pad, PAD_BUTTON_RT) || padPressed(pad, PAD_BUTTON_RB);
      if (fireNow && !padFireHeld) {
        input.fire = true;
        usingPadMode = true;
      }
      padFireHeld = fireNow;
      // 開始・再開・一時停止
      const startNow = padPressed(pad, PAD_BUTTON_A) || padPressed(pad, PAD_BUTTON_START);
      if (startNow && !padStartHeld) {
        if (G.mode !== 'play' || paused) {
          pressStart(true);
        } else if (padPressed(pad, PAD_BUTTON_START)) {
          paused = true;
        }
      }
      padStartHeld = startNow;
      break;
    }
    return input;
  }

  // -------------------------------------------------------------------
  // 1コマぶんの処理（ルールを進めて、見た目を合わせて、描く）
  // -------------------------------------------------------------------
  function frame(dt, input) {
    if (!paused) { updateGame(dt, input); }
    handleEvents();

    // ---- カメラ ----
    const p = G.player;
    shake = Math.max(0, shake - VIEW.SHAKE_DECAY * shake * dt);
    camera.position.set(
      p.x + (Math.random() * 2 - 1) * shake,
      p.y + CONFIG.EYE_HEIGHT + (Math.random() * 2 - 1) * shake,
      p.z + (Math.random() * 2 - 1) * shake);
    camera.rotation.y = p.yaw;
    camera.rotation.x = p.pitch;

    // ---- 自分の周りの光：残量ゼロで消える ----
    let playerTarget = VIEW.PLAYER_LIGHT_INTENSITY;
    if (p.ammo <= 0) { playerTarget = 0; }
    playerLight.intensity += (playerTarget - playerLight.intensity) * Math.min(1, VIEW.LIGHT_FADE_RATE * dt);

    // ---- 爆発の閃光：時間とともに消える ----
    if (flashTime > 0) {
      flashTime = Math.max(0, flashTime - dt);
      const k = flashTime / VIEW.EXPLOSION_LIGHT_SEC;
      flashLight.intensity = VIEW.EXPLOSION_LIGHT_INTENSITY * k * k;
    } else {
      flashLight.intensity = 0;
    }

    syncWorld(dt);
    syncSprings();
    syncBlobs(dt);
    syncShots();
    syncEnemies();
    syncButterflies();
    updateLightPool(dt);
    updateParticles(dt);
    syncGun(dt, input.moveX !== 0 || input.moveZ !== 0);
    syncHud(dt);
    renderer.render(scene, camera);
  }

  // -------------------------------------------------------------------
  // 回し続ける
  // -------------------------------------------------------------------
  let lastTime = 0;
  let fpsSmooth = 60;
  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, CONFIG.MAX_DT);
    lastTime = now;
    frame(dt, readInput(dt));
    if (DEBUG_MODE && dt > 0) {
      // 検証用の数値表示
      fpsSmooth += (1 / dt - fpsSmooth) * VIEW.FPS_SMOOTH;
      el.debug.textContent = 'fps ' + fpsSmooth.toFixed(0) + '\nblobs ' + G.blobs.length + ' shots ' + G.shots.length +
        '\npos ' + G.player.x.toFixed(1) + ', ' + G.player.z.toFixed(1) + '\ntris ' + renderer.info.render.triangles;
    }
    requestAnimationFrame(loop);
  }

  // 検証用に、外から状態を見たり1コマずつ進めたりできるようにする
  window.__GAME = {
    G: G, CONFIG: CONFIG, VIEW: VIEW, frame: frame, resetGame: resetGame, renderer: renderer, camera: camera,
    lightPool: lightPool, explode: explode, addSlimeToEnemy: addSlimeToEnemy,
    setPaused: function (v) { paused = v; },
  };

  if (TEST_MODE) {
    // 検証時は自動で回さない。外から frame を呼んで、見たいコマだけ描く
    G.mode = 'play';
    paused = false;
    frame(0, { moveX: 0, moveZ: 0, lookX: 0, lookY: 0, fire: false, usingPad: false });
  } else {
    requestAnimationFrame(function (now) {
      lastTime = now;
      requestAnimationFrame(loop);
    });
  }
}

// ---------------------------------------------------------------------
// 起動
// ---------------------------------------------------------------------
resetGame();
if (typeof document !== 'undefined') {
  bootBrowser();
}
