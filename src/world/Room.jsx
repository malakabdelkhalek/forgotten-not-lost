// The museum room (owner: Youssef, WP3): museum_room.glb (built by blender/build_museum.py)
// + lighting, atmosphere and the interactive parts (door leaves, secret panel).
// Past rooms: warm gallery light. Future rooms: the same room in a cold cyan mist.
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles, useGLTF } from '@react-three/drei'
import { MODELS, ROOM } from './layout.js'
import { useCamera } from './cameraStore.js'

const PAST = { light: '#ffe6c4', sky: '#fff0da', ground: '#3b2a1f', glow: '#ffd38f', fog: '#140e0b', bg: '#0b0806', dust: '#ffd99a', sky_emit: '#fff4e0' }
const FUTURE = { light: '#a6ebff', sky: '#c4f4ff', ground: '#05202a', glow: '#5fe3ff', fog: '#0a2830', bg: '#03161c', dust: '#8fefff', sky_emit: '#bdf3ff' }
const SECRET = '#c48bff'
const OPEN_ANGLE = 1.4 // radians the door leaves swing (into the corridor)

const DOOR_OF = { DoorNext_L: 'next', DoorNext_R: 'next', DoorPrev_L: 'prev', DoorPrev_R: 'prev', SecretPanel: 'secret' }

/** Walk up from the mesh that was hit to the named part of the room it belongs to. */
function partOf(object) {
  for (let o = object; o; o = o.parent) if (DOOR_OF[o.name]) return DOOR_OF[o.name]
  return null
}

// Future rooms: the same architecture, re-tinted like a cold, fading memory.
const FUTURE_TINT = {
  WallRed: { color: '#173f49', dropMap: true }, WallRedDark: { color: '#10313a', dropMap: true },
  MarbleWhite: { color: '#c4eef6' }, MarbleCream: { color: '#b6e4ee' }, MarbleDark: { color: '#9fd6e2' },
  Gold: { color: '#a6dce6' }, Wood: { color: '#5f9aa6' }, Ceiling: { color: '#9fd0da' },
}
function tintForFuture(root, future) {
  root.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    const tint = FUTURE_TINT[m.name]
    if (!tint) return
    if (!m.userData.base) m.userData.base = { color: m.color.clone(), map: m.map }
    const base = m.userData.base
    const wantMap = future && tint.dropMap ? null : base.map
    if (m.map !== wantMap) { m.map = wantMap; m.needsUpdate = true }
    if (future) m.color.set(tint.color)
    else m.color.copy(base.color)
  })
}

function ownMaterials(root) {
  root?.traverse((o) => { if (o.isMesh) o.material = o.material.clone() })
}
function setEmissive(root, color, intensity) {
  root?.traverse((o) => {
    if (!o.isMesh) return
    o.material.emissive.set(color)
    o.material.emissiveIntensity = intensity
  })
}

export default function Room({ future, nextFuture, hasPrev, hasNext, hasSecret, onDoor, reducedMotion }) {
  const pal = future ? FUTURE : PAST
  const { scene } = useGLTF(MODELS.room)
  const room = useMemo(() => scene.clone(true), [scene])
  const parts = useMemo(() => {
    const get = (n) => room.getObjectByName(n)
    const p = {
      next: [get('DoorNext_L'), get('DoorNext_R')], prev: [get('DoorPrev_L'), get('DoorPrev_R')],
      nextGlow: get('DoorNext_Glow'), prevGlow: get('DoorPrev_Glow'), secret: get('SecretPanel'), sky: get('Skylight'),
    }
    ownMaterials(room) // this room's own copies (tinted per era, glows recoloured)
    p.secretHome = p.secret?.position.clone()
    return p
  }, [room])

  const hoveredId = useCamera((s) => s.hoveredId)
  const setHovered = useCamera((s) => s.setHovered)

  useEffect(() => { tintForFuture(room, future) }, [room, future])

  // Door glow: warm towards the past, cyan when the next room is in the future; dark when there is no room.
  useEffect(() => {
    const k = (id) => (hoveredId === id ? 1.6 : 1)
    setEmissive(parts.nextGlow, nextFuture ? FUTURE.glow : PAST.glow, hasNext ? 2.2 * k('door-next') : 0)
    setEmissive(parts.prevGlow, future ? FUTURE.glow : PAST.glow, hasPrev ? 2.2 * k('door-prev') : 0)
    setEmissive(parts.sky, pal.sky_emit, future ? 1.6 : 2.2)
    setEmissive(parts.secret, SECRET, hasSecret && hoveredId === 'door-secret' ? 0.35 : 0)
  }, [parts, future, nextFuture, hasNext, hasPrev, hasSecret, hoveredId, pal.sky_emit])

  // Door leaves swing open / the secret panel sinks into the wall when the camera store says so.
  useFrame((_, delta) => {
    const open = useCamera.getState().openDoor
    const k = reducedMotion ? 1 : 1 - Math.exp(-delta * 3.2)
    for (const [name, leaves] of [['DoorNext', parts.next], ['DoorPrev', parts.prev]]) {
      const a = open === name ? OPEN_ANGLE : 0
      if (leaves[0]) leaves[0].rotation.y += (a - leaves[0].rotation.y) * k
      if (leaves[1]) leaves[1].rotation.y += (-a - leaves[1].rotation.y) * k
    }
    if (parts.secret && parts.secretHome) {
      const sink = open === 'SecretPanel' ? -0.09 : 0
      parts.secret.position.x += (parts.secretHome.x + sink - parts.secret.position.x) * k
    }
  })

  const usable = (part) => (part === 'next' && hasNext) || (part === 'prev' && hasPrev) || (part === 'secret' && hasSecret)
  const onMove = (e) => {
    const part = partOf(e.object)
    if (!part || !usable(part)) return
    e.stopPropagation()
    if (hoveredId !== `door-${part}`) setHovered(`door-${part}`)
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    if (hoveredId?.startsWith('door-')) setHovered(null)
    document.body.style.cursor = ''
  }
  const onClick = (e) => {
    const part = partOf(e.object)
    if (!part || !usable(part)) return
    e.stopPropagation()
    onDoor(part)
  }

  return (
    <group>
      <color attach="background" args={[pal.bg]} />
      <fog attach="fog" args={[pal.fog, future ? 3 : 16, future ? 19 : 42]} />
      <hemisphereLight args={[pal.sky, pal.ground, future ? 0.75 : 0.95]} />
      <ambientLight intensity={0.12} color={pal.light} />
      {/* daylight from the skylight + soft fill so the red walls read */}
      <directionalLight position={[0.5, 12, 1.5]} intensity={future ? 0.8 : 1.2} color={pal.light} />
      <pointLight position={[0, 5.2, 2.8]} intensity={future ? 18 : 26} distance={18} decay={1.4} color={pal.light} />
      <pointLight position={[0, 5.2, -2.8]} intensity={future ? 18 : 26} distance={18} decay={1.4} color={pal.light} />
      {/* light spilling through the open doorways */}
      {hasNext && <pointLight position={[6.2, 2.2, 0]} intensity={8} distance={6} decay={1.6} color={nextFuture ? FUTURE.glow : PAST.glow} />}
      {hasPrev && <pointLight position={[0, 2.2, 5.2]} intensity={8} distance={6} decay={1.6} color={future ? FUTURE.glow : PAST.glow} />}
      {hasSecret && hoveredId === 'door-secret' && <pointLight position={[-6.3, 1.4, 5.42]} intensity={5} distance={3} color={SECRET} />}

      {/* reflections for marble and gold (generated locally, no download) */}
      <Environment resolution={64} frames={1}>
        <Lightformer form="rect" intensity={2.5} color={pal.light} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[6, 4, 1]} />
        <Lightformer form="rect" intensity={0.5} color={future ? '#1b5a66' : '#7a241c'} position={[0, 3, -7]} scale={[14, 6, 1]} />
        <Lightformer form="rect" intensity={0.5} color={future ? '#1b5a66' : '#7a241c'} position={[-8, 3, 0]} rotation-y={Math.PI / 2} scale={[12, 6, 1]} />
        <Lightformer form="rect" intensity={0.5} color={future ? '#1b5a66' : '#7a241c'} position={[8, 3, 0]} rotation-y={-Math.PI / 2} scale={[12, 6, 1]} />
      </Environment>

      <primitive object={room} onPointerMove={onMove} onPointerOut={onOut} onClick={onClick} />

      {/* floating "memory dust" */}
      <Sparkles
        count={future ? 110 : 45}
        scale={[ROOM.width - 1, ROOM.height - 1, ROOM.depth - 1]}
        position={[0, ROOM.height / 2, 0]}
        size={future ? 3.2 : 2.2}
        speed={reducedMotion ? 0 : future ? 0.35 : 0.18}
        opacity={future ? 0.65 : 0.45}
        color={pal.dust}
      />
    </group>
  )
}

useGLTF.preload(MODELS.room)
