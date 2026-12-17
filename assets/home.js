const SHADOW = 'assets/mac/shadow.webp'
const mac = document.getElementById('mac'), [n, v] = document.querySelectorAll('h1 b')
const still = matchMedia('(prefers-reduced-motion:reduce)').matches
try {
  const T = await import('three')

  const gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
  gl.toneMapping = T.NeutralToneMapping
  const scene = new T.Scene(), ROOM = 1.9, TALL = .4383
  const cam = new T.PerspectiveCamera(22, 1, .1, 10)
  cam.position.z = TALL * ROOM / 2 / Math.tan(11 * Math.PI / 180)

  gl.shadowMap.enabled = true
  gl.shadowMap.type = T.PCFSoftShadowMap

  // room
  const box = (w, h, x, y, z, c, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); return m }
  const room = new T.Scene()
  room.background = new T.Color('#e9dccd').multiplyScalar(.36)
  const pane = new T.Group()
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.75), new T.MeshBasicMaterial({ color: new T.Color('#fff0da').multiplyScalar(10), side: 2 })); m.position.set(x * .86, y * .99, 0); pane.add(m) }
  pane.position.set(-3.1, 4.9, 5); pane.lookAt(0, 0, 0)
  room.add(pane, box(3, 6, -6, 2, 2.5, '#ffe9cf', 3.2), box(2, 5, 6.4, 2, .5, '#ffdcb8', 2.6), box(12, 12, 0, -5, 0, '#fff6ea', .7), box(3, 7, 4.4, 0, 5.4, '#c9b6a4', .08), box(9, 6, 0, 1, -7, '#e0cdb8', .3))
  const pm = new T.PMREMGenerator(gl)
  scene.environment = pm.fromScene(room, .015).texture
  pm.dispose()

  // sun
  const gobo = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = gobo.getContext('2d')
  g.fillStyle = '#000'; g.fillRect(-50, -50, 620, 620)
  g.shadowColor = '#fff'; g.shadowBlur = 18; g.shadowOffsetX = 2000
  for (const [x, y] of [[40, 34], [266, 34], [40, 268], [266, 268]]) g.fillRect(x - 2000, y, 206, 214)
  const sun = new T.SpotLight('#ffdfba', 9, 0, .2, .4, 0)
  sun.map = new T.CanvasTexture(gobo); sun.map.colorSpace = T.SRGBColorSpace
  sun.position.set(-1.5, 1.25, 1.75)
  sun.target.position.set(.02, -.03, 0)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { near: 1.5, far: 4 })
  sun.shadow.radius = 4; sun.shadow.normalBias = .0008; sun.shadow.bias = -.0012
  scene.add(sun, sun.target)

  const tilt = new T.Group(), spin = new T.Group()
  tilt.position.y = -TALL * (ROOM / 2 - .45)
  tilt.add(spin); scene.add(tilt)

  const raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer
  const [file, ao, ports] = await Promise.all([fetch('assets/mac/computer.json').then(r => r.json()), ...['ao.webp', 'ports.webp'].map(f => new T.TextureLoader().loadAsync('assets/mac/' + f))])
  for (const m of [ao, ports]) { m.flipY = false; m.anisotropy = 8 }
  ao.channel = 1; ports.colorSpace = T.SRGBColorSpace
  for (const p of file.parts) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(raw(p.pos)), a => a / 65534), 3))
    geo.setAttribute('normal', new T.BufferAttribute(Float32Array.from(new Int8Array(raw(p.nor)), a => a / 127), 3))
    geo.setAttribute('uv1', new T.BufferAttribute(new Uint16Array(raw(p.uv1)), 2, true))
    if (p.uv) geo.setAttribute('uv', new T.BufferAttribute(new Uint16Array(raw(p.uv)), 2, true))
    geo.setIndex(new T.BufferAttribute(new Uint16Array(raw(p.idx)), 1))
    const mat = new T.MeshStandardMaterial({ color: p.color, roughness: p.rough, aoMap: ao, aoMapIntensity: 1.15, map: p.uv ? ports : null })
    // warm shade
    mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', T.ShaderChunk.aomap_fragment.replace('reflectedLight.indirectDiffuse *= ambientOcclusion;', 'reflectedLight.indirectDiffuse *= pow( vec3( max( ambientOcclusion, .001 ) ), vec3( .84, 1.04, 1.24 ) ); reflectedLight.directDiffuse *= mix( 1., ambientOcclusion, .55 );')) }
    const mesh = new T.Mesh(geo, mat)
    mesh.castShadow = mesh.receiveShadow = true
    spin.add(mesh)
  }

  // glass
  const bulge = new T.PlaneGeometry(.244, .2, 32, 32), q = bulge.attributes.position
  for (let i = 0; i < q.count; i++) q.setZ(i, .012 * (1 - (q.getX(i) / .122) ** 2 * .6 - (q.getY(i) / .1) ** 2 * .4))
  bulge.computeVertexNormals()
  const glass = new T.Mesh(bulge, new T.MeshPhysicalMaterial({ color: '#151413', roughness: .42, clearcoat: 1, clearcoatRoughness: .03 }))
  glass.position.set(.141, .313, 0)
  glass.rotation.y = Math.PI / 2
  glass.receiveShadow = true
  spin.add(glass)

  const floor = new T.Mesh(new T.PlaneGeometry(.92, .92), new T.MeshBasicMaterial({ map: new T.TextureLoader().load(SHADOW, () => wake()), transparent: true, opacity: .7, depthWrite: false, toneMapped: false }))
  floor.rotation.x = -Math.PI / 2
  spin.add(floor)

  // motion
  const REST = -Math.PI / 2 - .46
  let yaw = REST, vel = 0, lean = .13, held = 0, idle = 9, look = 0, nod = 0, facing = 0, open = 0, size = 0, raf = 0, last = 0, seen = true
  const near = a => a + Math.round((yaw - a) / (2 * Math.PI)) * 2 * Math.PI
  const wide = a => (Math.abs(Math.sin(a)) * .298 + Math.abs(Math.cos(a)) * .364) / TALL * size
  const fit = () => {
    size = mac.offsetHeight
    const px = Math.round(size * ROOM)
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(px, px)
    gl.domElement.style.transform = `translate(-50%,${size * .385}px)`
    wake()
  }
  const skin = () => {
    const dark = getComputedStyle(document.body).backgroundColor !== 'rgb(255, 255, 255)'
    scene.environmentIntensity = dark ? .4 : 1.12
    sun.intensity = dark ? 2.3 : 1.95
    floor.visible = !dark
    wake()
  }
  const tick = t => {
    raf = 0
    const dt = Math.min(.033, (t - last) / 1000 || .016); last = t
    let busy = held
    if (!held) {
      idle += dt; yaw += vel * dt; vel *= Math.exp(-dt * 2.1)
      if (idle > 1.1 || Math.abs(vel) < .4) {
        const to = near(REST + facing * .34 + look * .2), pull = Math.min(1, idle / 1.2)
        vel += ((to - yaw) * 26 - vel * 7) * dt * pull
        if (Math.abs(to - yaw) > .0008 || Math.abs(vel) > .004) busy = 1
      } else busy = 1
      const l = .13 + nod * .07
      lean += (l - lean) * (1 - Math.exp(-dt * 7))
      if (Math.abs(l - lean) > .0006) busy = 1
    }
    if (open < 1) { open = still ? 1 : Math.min(1, open + dt / 1.15); busy = 1 }
    const o = 1 - (1 - open) ** 4
    spin.rotation.y = yaw - (1 - o) * 4.2
    tilt.rotation.x = lean
    tilt.scale.setScalar(Math.max(.001, o))
    const slot = mac.offsetWidth, gap = (wide(spin.rotation.y) * o - slot) / 2 * 1.03 + size * .045 * o
    n.style.transform = `translateX(${-gap}px)`; v.style.transform = `translateX(${gap}px)`
    gl.render(scene, cam)
    if (busy) wake()
  }
  const wake = () => { if (!raf && seen && size) raf = requestAnimationFrame(tick) }

  let px, py
  mac.addEventListener('pointerdown', e => { if (e.button) return; mac.setPointerCapture(e.pointerId); held = 1; vel = 0; px = e.clientX; py = e.clientY; last = performance.now(); mac.classList.add('held'); wake() })
  mac.addEventListener('pointermove', e => {
    if (!held) return
    const dx = e.clientX - px, dy = e.clientY - py, k = 3.4 / size
    px = e.clientX; py = e.clientY
    yaw += dx * k; lean = Math.max(-.12, Math.min(.85, lean + dy * k * .6))
    vel = vel * .6 + dx * k * 60 * .4; idle = 0
  })
  const drop = () => { if (!held) return; held = 0; idle = 0; vel = Math.max(-22, Math.min(22, vel)); mac.classList.remove('held'); wake() }
  mac.addEventListener('pointerup', drop); mac.addEventListener('pointercancel', drop)
  mac.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); vel += d * 5; idle = 0; wake() } })
  if (!still) addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { look = e.clientX / innerWidth * 2 - 1; nod = e.clientY / innerHeight * 2 - 1; wake() } })

  for (const a of document.querySelectorAll('.links a')) for (const [k, f] of [['mouseenter', 1], ['focus', 1], ['mouseleave', 0], ['blur', 0]]) a.addEventListener(k, () => { facing = f; wake() })

  mac.append(gl.domElement)
  fit(); skin()
  const ro = new ResizeObserver(fit); ro.observe(mac)
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() }); io.observe(mac)
  const mo = new MutationObserver(skin); mo.observe(document.documentElement, { attributeFilter: ['data-theme'] })
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', skin)
} catch (err) {
  console.warn('no 3d here, using a plain a', err)
  mac.className = 'flat'; mac.textContent = 'a'; mac.removeAttribute('tabindex')
  n.style.transform = v.style.transform = ''
}
