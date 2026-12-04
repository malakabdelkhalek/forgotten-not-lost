// The memory mesh in 3D (WP20, owner: Malak). Frosted-glass rooms (years) holding pastel memory cubes,
// linked by soft cause → effect curves. Used by the corner plan, its full view and the intro.
// Camera: every move is a damped "flight" to a framed goal; it stops the moment the visitor grabs the
// view, and the orbit is bounded (no flipping, no losing the mesh).
import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Edges, Html, OrbitControls, QuadraticBezierLine, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { frame } from './layout.js'

// Soft pastel palette. `ink` = the deeper tone used for outlines on a light ground.
export const PALETTE = {
  past: { fill: '#f3b98f', ink: '#cf8559', glass: '#fff1e6' },      // apricot
  future: { fill: '#c4b3f2', ink: '#8a74d4', glass: '#f2edff' },    // lavender
  blur: { fill: '#dfe5ee', ink: '#a3afc2', glass: '#f4f6fa' },      // mist
  led_to: '#e8a882', solved_by: '#86c7ad', caused: '#e597a8',       // apricot · sage · rose
}

const ROOM_R = 0.62
const ROOM_H = 0.44
const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2])
// exponential smoothing that does not depend on the frame rate
const damp = (k, dt) => 1 - Math.exp(-k * dt)

function Room({ room, theme, dim, hovered, opened, selectedYear, onHover, onPick, labels, still, mode, portal }) {
  const g = useRef()
  const col = PALETTE[room.kind]
  const phase = (room.year % 7) * 0.9
  const target = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    const float = still ? 0 : Math.sin(clock.elapsedTime * 0.6 + phase) * 0.04
    target.set(room.pos[0], room.pos[1] + float + (hovered ? 0.12 : 0), room.pos[2])
    g.current.position.lerp(target, damp(6, dt))
    const base = mode === 'branch' ? 1.6 : 1   // WP24: bigger glass rooms in the panel's branch, so it reads as 3D
    const s = (opened ? 1.85 : hovered ? 1.1 : 1) * base
    g.current.scale.lerp(target.set(s, opened ? 1.2 * base : s, s), damp(7, dt))
    const spin = still ? 0 : hovered || opened ? 0.35 : 0.06
    g.current.rotation.y += dt * spin
  })
  const edge = theme === 'light' ? col.ink : col.fill
  return (
    <group ref={g} position={room.pos}>
      <mesh
        onPointerOver={(e) => { e.stopPropagation(); onHover(room.year); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); onPick(room.year) }}
      >
        <cylinderGeometry args={[ROOM_R, ROOM_R, ROOM_H, 6]} />
        <meshPhysicalMaterial color={col.glass} transparent depthWrite={false} side={THREE.DoubleSide}
          opacity={dim ? 0.06 : hovered || opened || selectedYear === room.year ? 0.5 : 0.32}
          roughness={0.25} metalness={0} clearcoat={1} clearcoatRoughness={0.2} sheen={1} sheenColor={col.fill} />
        <Edges threshold={15} color={edge} transparent opacity={dim ? 0.15 : hovered || opened ? 1 : 0.7} />
      </mesh>
      {labels && (hovered || opened || mode === 'branch') && (
        <Html portal={portal} center position={[0, ROOM_H * 0.5 + 0.42, 0]} className={`mm-tag mm-tag-year is-${room.kind}`} pointerEvents="none">{room.year}</Html>
      )}
    </group>
  )
}

function Memory({ m, theme, dim, hovered, selected, onHover, onPick, labels, still, title, big = false, portal }) {
  const outer = useRef()
  const g = useRef()
  const ring = useRef()
  const home = useMemo(() => v3(m.pos), [m.pos])
  const [start] = useState(m.pos)   // first position only: later moves are animated, not jumped
  const col = PALETTE[m.state]
  const target = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }, dt) => {
    if (!g.current) return
    if (outer.current) outer.current.position.lerp(home, damp(6, dt))   // an opened room spreads its memories smoothly
    const bob = still ? 0 : Math.sin(clock.elapsedTime * 1.1 + m.pos[0] * 1.7) * 0.025
    target.set(0, bob + (hovered ? 0.1 : 0), 0)
    g.current.position.lerp(target, damp(7, dt))
    const s = (hovered ? 1.45 : selected ? 1.35 : 1) * (big ? 1.5 : 1)
    g.current.scale.lerp(target.set(s, s, s), damp(9, dt))
    if (!still) { g.current.rotation.x += dt * 0.25; g.current.rotation.y += dt * 0.35 }
    if (ring.current && !still) ring.current.rotation.z += dt * 1.2
  })
  const blur = m.state === 'blur'
  return (
    <group ref={outer} position={start}>
      <group ref={g}>
        <RoundedBox args={[0.24, 0.24, 0.24]} radius={0.06} smoothness={4}
          onPointerOver={(e) => { e.stopPropagation(); onHover(m.id); document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}
          onClick={(e) => { e.stopPropagation(); onPick(m) }}>
          <meshPhysicalMaterial color={col.fill} emissive={col.fill}
            emissiveIntensity={dim ? 0 : theme === 'light' ? (hovered || selected ? 0.4 : 0.18) : (hovered || selected ? 0.9 : 0.45)}
            roughness={0.35} clearcoat={0.8} transparent opacity={dim ? 0.15 : blur ? 0.6 : 1} />
          {blur && <Edges color={col.ink} transparent opacity={dim ? 0.15 : 0.8} />}
        </RoundedBox>
      </group>
      {selected && (
        <mesh ref={ring} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.26, 0.012, 8, 48]} />
          <meshBasicMaterial color={col.ink} transparent opacity={0.9} />
        </mesh>
      )}
      {labels && hovered && !selected && (
        <Html portal={portal} position={[0.2, 0.24, 0]} className={`mm-tag is-${m.state}`} pointerEvents="none">{title(m)}</Html>
      )}
    </group>
  )
}

function Link({ l, theme, dim, bright, still }) {
  const pulse = useRef()
  useFrame((_, dt) => {
    if (pulse.current?.material && !still) pulse.current.material.dashOffset -= dt * (bright ? 0.7 : 0.3)
  })
  const color = PALETTE[l.type] || PALETTE.led_to
  return (
    <>
      <QuadraticBezierLine start={l.a} end={l.b} mid={l.mid} color={color} lineWidth={bright ? 2.4 : 1.3}
        transparent opacity={dim ? 0.06 : l.blur ? 0.45 : bright ? 0.95 : 0.6} dashed={l.blur} dashSize={0.07} gapSize={0.07} />
      {!dim && !l.blur && (
        <QuadraticBezierLine ref={pulse} start={l.a} end={l.b} mid={l.mid} color={theme === 'light' ? '#ffffff' : '#fff8ef'}
          lineWidth={bright ? 3.4 : 2.2} transparent opacity={bright ? 0.95 : 0.55} dashed dashSize={0.09} gapSize={1.4} />
      )}
    </>
  )
}

/**
 * Camera director. `shot` = { key, points, distance }: each new key starts a smooth flight to frame those
 * points. Grabbing the view (OrbitControls 'start') ends the flight at once: the visitor stays in control.
 * In drift mode (intro, corner) the camera slowly orbits the framed centre.
 */
function Director({ shot, still, drift = 0, lift = 0.45 }) {
  const { camera, controls, size } = useThree()
  const goal = useRef(null)
  const flying = useRef(false)
  const angle = useRef(0)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const offset = (a, d) => new THREE.Vector3(Math.sin(a) * 0.87 + 0.2 * Math.cos(a), lift, Math.cos(a) * 0.87 - 0.2 * Math.sin(a)).multiplyScalar(d)
  useEffect(() => {
    const { center, size: s } = frame(shot.points)
    const aspect = Math.max(0.6, size.width / Math.max(1, size.height))
    const d = (s * 1.3 * (shot.distance || 1)) / Math.min(1.4, aspect)
    goal.current = { look: v3(center), d }
    flying.current = true
    if (still) {
      camera.position.copy(v3(center).add(offset(angle.current, d)))
      if (controls) { controls.target.copy(v3(center)); controls.update() } else camera.lookAt(v3(center))
      flying.current = false
    }
  }, [shot.key, size.width, size.height]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!controls) return undefined
    const stop = () => { flying.current = false }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])
  useFrame((_, dt) => {
    const g = goal.current
    if (!g || still) return
    const drifting = drift && !controls
    if (drifting) angle.current += dt * drift
    if (!flying.current && !drifting) return
    tmp.copy(g.look).add(offset(angle.current, g.d))
    camera.position.lerp(tmp, damp(drifting && !flying.current ? 5 : 2.6, dt))
    if (controls) {
      controls.target.lerp(g.look, damp(3, dt))
      controls.update()
      if (camera.position.distanceTo(tmp) < 0.02) flying.current = false
    } else {
      camera.lookAt(g.look)
      if (camera.position.distanceTo(tmp) < 0.02) flying.current = false
    }
  })
  return null
}

/**
 * mesh: from buildMesh(). focus: Set of related memory ids (null = everything).
 * mode: 'mini' (only the focused branches, drifting) | 'full' (all, rest translucent, bounded orbit, labels)
 *     | 'intro' (all, slow drift). theme: 'light' | 'dark' (outline tones).
 * shot: { key, points, distance } overrides the framing (full view: fly to a room or a memory).
 */
export default function MeshScene({ mesh, focus = null, mode = 'full', theme = 'light', still = false, openYear = null,
  selectedId = null, shot = null, onPickMemory, onPickRoom, onEmpty, title }) {
  const [hoverRoom, setHoverRoom] = useState(null)
  const wrap = useRef(null)   // labels live in this div, not inside the canvas' own container
  const [hoverMem, setHoverMem] = useState(null)
  const only = (mode === 'mini' || mode === 'branch') && focus   // branch = an exhibit's own branch, in its panel
  const show = (id) => !only || focus.has(id)
  const isDim = (id) => Boolean(focus) && !focus.has(id)
  const memories = mesh.memories.filter((m) => show(m.id))
  const rooms = mesh.rooms.filter((r) => !only || r.ids.some((id) => focus.has(id)))
  const links = mesh.links.filter((l) => show(l.from) && show(l.to))
  const active = hoverMem || selectedId
  const lit = new Set(active ? mesh.links.filter((l) => l.from === active || l.to === active).map((l) => l.from + l.to) : [])
  const selectedYear = mesh.memories.find((m) => m.id === selectedId)?.year ?? null
  const labels = mode === 'full' || mode === 'branch'

  const defaultShot = useMemo(() => {
    const pts = focus && mode !== 'intro' ? mesh.memories.filter((m) => focus.has(m.id)).map((m) => m.pos) : mesh.memories.map((m) => m.pos)
    return { key: `${mode}:${[...(focus || [])].sort().join(',')}`, points: pts, distance: mode === 'intro' ? 0.82 : mode === 'mini' ? 0.7 : mode === 'branch' ? 0.85 : 1.1 }
  }, [mesh, focus, mode])
  const ground = (mode === 'branch' && memories.length ? memories : mesh.memories).map((m) => m.pos)
  const minY = Math.min(...ground.map((p) => p[1])) - 0.9
  const center = frame(ground).center

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0 }}>
    <Canvas dpr={[1, mode === 'mini' ? 1.5 : 2]} camera={{ fov: 40, position: [0, 8, 26], near: 0.1, far: 200 }}
      gl={{ antialias: true, alpha: true }} frameloop={still && mode !== 'full' ? 'demand' : 'always'}
      aria-hidden="true" onPointerMissed={() => onEmpty?.()}>
      <hemisphereLight args={[theme === 'light' ? '#fffaf4' : '#fff1e6', theme === 'light' ? '#e7e1f2' : '#2a2540', 1.6]} />
      <directionalLight position={[6, 12, 8]} intensity={1.2} color="#fff6ea" />
      <directionalLight position={[-10, 4, -6]} intensity={0.6} color="#e5dcff" />
      {links.map((l) => (
        <Link key={l.from + l.to} l={l} theme={theme} dim={isDim(l.from) || isDim(l.to)} still={still}
          bright={lit.has(l.from + l.to) || Boolean(focus && focus.has(l.from) && focus.has(l.to) && mode !== 'intro')} />
      ))}
      {rooms.map((r) => (
        <Room key={r.year} room={r} theme={theme} dim={Boolean(focus) && !r.ids.some((id) => focus.has(id))}
          hovered={hoverRoom === r.year} opened={openYear === r.year} selectedYear={selectedYear}
          onHover={labels ? setHoverRoom : () => {}} onPick={(y) => onPickRoom?.(y)} labels={labels} still={still} mode={mode} portal={wrap} />
      ))}
      {memories.map((m) => (
        <Memory key={m.id} m={m} theme={theme} dim={isDim(m.id)} hovered={hoverMem === m.id} selected={selectedId === m.id}
          onHover={labels ? setHoverMem : () => {}} onPick={(x) => onPickMemory?.(x)} labels={labels} still={still} title={title} big={mode === 'branch'} portal={wrap} />
      ))}
      {(mode === 'full' || mode === 'intro' || mode === 'branch') && (
        <ContactShadows position={[center[0], minY, center[2]]} scale={mode === 'branch' ? 18 : 44} blur={2.8} far={8}
          opacity={theme === 'light' ? 0.22 : 0.35} color={theme === 'light' ? '#8f7bd6' : '#000000'} />
      )}
      {mode === 'full' && (
        <OrbitControls makeDefault enablePan={false} enableDamping dampingFactor={0.07} rotateSpeed={0.45} zoomSpeed={0.6}
          minDistance={2.5} maxDistance={48} minPolarAngle={0.25} maxPolarAngle={1.42} />
      )}
      {mode === 'branch' && (
        <OrbitControls makeDefault enablePan={false} enableZoom={false} enableDamping dampingFactor={0.08} rotateSpeed={0.4}
          minPolarAngle={0.5} maxPolarAngle={1.35} autoRotate={!still} autoRotateSpeed={0.7} />
      )}
      <Director shot={shot || defaultShot} still={still} drift={mode === 'intro' ? 0.045 : mode === 'mini' ? 0.025 : 0} lift={mode === 'branch' ? 0.8 : 0.45} />
    </Canvas>
    </div>
  )
}
