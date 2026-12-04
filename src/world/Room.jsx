// The museum room (owner: Youssef, WP3): museum_room.glb (built by blender/build_museum.py)
// + lighting, atmosphere and the interactive parts (door leaves, secret panel).
// A bright, calm gallery. Past and future rooms are the same room: only the light is graded
// (warm past / cool future, see grade.js), like a camera filter.
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles, useGLTF } from '@react-three/drei'
import { MODELS, ROOM } from './layout.js'
import { useCamera } from './cameraStore.js'
import { gradeFor } from './grade.js'

const SECRET = '#c48bff'
const OPEN_ANGLE = 1.4 // radians the door leaves swing (into the corridor)

const DOOR_OF = { DoorNext_L: 'next', DoorNext_R: 'next', DoorPrev_L: 'prev', DoorPrev_R: 'prev', SecretPanel: 'secret' }

/** Walk up from the mesh that was hit to the named part of the room it belongs to. */
function partOf(object) {
  for (let o = object; o; o = o.parent) if (DOOR_OF[o.name]) return DOOR_OF[o.name]
  return null
}

/** Meshes of the room that use a given Blender material (e.g. the emissive window glass). */
function meshesWithMaterial(root, name) {
  const out = []
  root.traverse((o) => { if (o.isMesh && o.material.name === name) out.push(o) })
  return out
}

// Only the furniture casts shadows (walls and trim would block the window light); everything receives them.
const SHADOW_CASTERS = new Set(['Oak', 'Upholstery'])
function setupShadows(root) {
  root.traverse((o) => {
    if (!o.isMesh) return
    o.receiveShadow = true
    o.castShadow = o.parent?.name === 'Architecture' && SHADOW_CASTERS.has(o.material.name)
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
  const g = gradeFor(future)
  const { scene } = useGLTF(MODELS.room)
  const room = useMemo(() => scene.clone(true), [scene])
  const parts = useMemo(() => {
    const get = (n) => room.getObjectByName(n)
    const p = {
      next: [get('DoorNext_L'), get('DoorNext_R')], prev: [get('DoorPrev_L'), get('DoorPrev_R')],
      nextGlow: get('DoorNext_Glow'), prevGlow: get('DoorPrev_Glow'), secret: get('SecretPanel'), sky: get('Skylight'),
      windows: meshesWithMaterial(room, 'Window'),
      ceiling: meshesWithMaterial(room, 'Ceiling'),
    }
    ownMaterials(room) // this room's own copies (glows recoloured per era)
    setupShadows(room)
    p.secretHome = p.secret?.position.clone()
    return p
  }, [room])

  const hoveredId = useCamera((s) => s.hoveredId)
  const setHovered = useCamera((s) => s.setHovered)

  // Door glow follows the grade of the room it leads to; dark when there is no room.
  // Windows and the laylight glass follow this room's grade.
  useEffect(() => {
    const k = (id) => (hoveredId === id ? 1.5 : 1)
    setEmissive(parts.nextGlow, gradeFor(nextFuture).glow, hasNext ? 1.6 * k('door-next') : 0)
    setEmissive(parts.prevGlow, g.glow, hasPrev ? 1.6 * k('door-prev') : 0)
    setEmissive(parts.sky, g.window, 1.25)
    for (const w of parts.windows) setEmissive(w, g.window, 1.35)
    for (const c of parts.ceiling) setEmissive(c, g.sky, 0.32) // stand-in for light bounced off the floor and walls
    setEmissive(parts.secret, SECRET, hasSecret && hoveredId === 'door-secret' ? 0.3 : 0)
  }, [parts, g, nextFuture, hasNext, hasPrev, hasSecret, hoveredId])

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
      <color attach="background" args={[g.fog]} />
      <fog attach="fog" args={[g.fog, g.haze[0], g.haze[1]]} />
      {/* soft, even gallery light: sky + oak-floor bounce, daylight from the windows (right wall) and the laylight */}
      <hemisphereLight args={[g.sky, g.ground, 1.05]} />
      <ambientLight intensity={0.18} color={g.key} />
      <directionalLight
        position={[9, 8, 3]} intensity={0.9} color={g.key} castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10}
        shadow-camera-near={1} shadow-camera-far={30}
      />
      <directionalLight position={[-2, 12, -4]} intensity={0.45} color={g.key} />
      <pointLight position={[0, 4.2, 0]} intensity={10} distance={16} decay={1.6} color={g.key} />
      {/* light spilling through the open doorways */}
      {hasNext && <pointLight position={[7.4, 2.2, 0]} intensity={4} distance={5} decay={1.8} color={gradeFor(nextFuture).glow} />}
      {hasPrev && <pointLight position={[0, 2.2, 6.4]} intensity={4} distance={5} decay={1.8} color={g.glow} />}
      {hasSecret && hoveredId === 'door-secret' && <pointLight position={[-6.3, 1.4, 5.42]} intensity={4} distance={3} color={SECRET} />}

      {/* image-based light + reflections (oak sheen, gilding), generated locally, no download */}
      <Environment resolution={64} frames={1} environmentIntensity={0.85}>
        <Lightformer form="rect" intensity={2.2} color={g.window} position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[6, 4, 1]} />
        {/* windows: right wall + back wall */}
        <Lightformer form="rect" intensity={3} color={g.window} position={[7.5, 2.85, -3.2]} rotation-y={-Math.PI / 2} scale={[1.5, 3.8, 1]} />
        <Lightformer form="rect" intensity={3} color={g.window} position={[7.5, 2.85, 3.2]} rotation-y={-Math.PI / 2} scale={[1.5, 3.8, 1]} />
        <Lightformer form="rect" intensity={3} color={g.window} position={[-4.1, 2.85, 6.5]} rotation-y={Math.PI} scale={[1.5, 3.8, 1]} />
        <Lightformer form="rect" intensity={3} color={g.window} position={[4.1, 2.85, 6.5]} rotation-y={Math.PI} scale={[1.5, 3.8, 1]} />
        {/* the off-white walls and the honey floor, bouncing light back */}
        <Lightformer form="rect" intensity={0.55} color="#eeebe6" position={[0, 3, -7]} scale={[14, 6.5, 1]} />
        <Lightformer form="rect" intensity={0.55} color="#eeebe6" position={[-8, 3, 0]} rotation-y={Math.PI / 2} scale={[12, 6.5, 1]} />
        <Lightformer form="rect" intensity={0.4} color="#eeebe6" position={[8, 3, 0]} rotation-y={-Math.PI / 2} scale={[12, 6.5, 1]} />
        <Lightformer form="rect" intensity={0.4} color="#eeebe6" position={[0, 3, 7]} rotation-y={Math.PI} scale={[14, 6.5, 1]} />
        <Lightformer form="rect" intensity={0.5} color="#e2cdb4" position={[0, -1, 0]} rotation-x={-Math.PI / 2} scale={[14, 12, 1]} />
      </Environment>

      <primitive object={room} onPointerMove={onMove} onPointerOut={onOut} onClick={onClick} />

      {/* a few dust motes in the daylight */}
      <Sparkles
        count={28}
        scale={[ROOM.width - 1, ROOM.height - 1, ROOM.depth - 1]}
        position={[0, ROOM.height / 2, 0]}
        size={1.6}
        speed={reducedMotion ? 0 : 0.15}
        opacity={0.3}
        color={g.dust}
      />
    </group>
  )
}

useGLTF.preload(MODELS.room)
