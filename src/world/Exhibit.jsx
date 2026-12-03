// One exhibit in a slot (owner: Youssef, WP3).
// The STAND depends on the event kind and comes from museum_props.glb (Blender):
//   discovery → gilded Frame · crisis → cracked bronze Plaque · invention → Pedestal · human → round Plinth.
// The OBJECT on it is the event's own model (`event.model`, a GLB in public/models/) or a grey placeholder.
// Future events not yet remembered are drawn as a translucent cyan "hologram" (revealable).
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { MeshStandardMaterial } from 'three'
import { useCamera } from './cameraStore.js'
import { MODELS, STAND_NODE, STAND_TOP } from './layout.js'

const GOLD = '#f2c14e'
const CYAN = '#5fe3ff'
const GHOST_MAT = new MeshStandardMaterial({
  color: '#1d6a7a', emissive: CYAN, emissiveIntensity: 0.55, roughness: 0.4,
  transparent: true, opacity: 0.45, depthWrite: false,
})

/** Spotlight aimed at a point (three's SpotLight target must be updated manually). */
export function AimedSpot({ target, ...props }) {
  const ref = useRef()
  useLayoutEffect(() => {
    ref.current.target.position.set(...target)
    ref.current.target.updateMatrixWorld()
  }, [target])
  return <spotLight ref={ref} {...props} />
}

function Stand({ kind, ghost }) {
  const { nodes } = useGLTF(MODELS.props)
  const object = useMemo(() => {
    const c = nodes[STAND_NODE[kind]].clone(true)
    c.position.set(0, 0, 0)
    if (ghost) c.traverse((o) => { if (o.isMesh) o.material = GHOST_MAT })
    return c
  }, [nodes, kind, ghost])
  return <primitive object={object} />
}

function CustomModel({ url }) {
  const { scene } = useGLTF(url)
  const object = useMemo(() => scene.clone(true), [scene])
  return <primitive object={object} />
}

/** Grey stand-in until the event's own Blender object exists (local coordinates of the stand). */
function Placeholder({ kind, children }) {
  if (kind === 'discovery') return <mesh position={[0, 0, 0.03]}><planeGeometry args={[1.5, 1.0]} />{children}</mesh>
  if (kind === 'crisis') return null // the cracked plaque is already the exhibit
  const top = STAND_TOP[kind]
  if (kind === 'invention') return <mesh position={[0, top + 0.3, 0]}><icosahedronGeometry args={[0.24, 0]} />{children}</mesh>
  return (
    <group position={[0, top, 0]}>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.16, 0.24, 0.5, 24]} />{children}</mesh>
      <mesh position={[0, 0.68, 0]}><sphereGeometry args={[0.17, 24, 16]} />{children}</mesh>
    </group>
  )
}

export default function Exhibit({ event, slot, state, title, onActivate, reducedMotion }) {
  const ghost = state === 'revealable'
  const isWall = slot.type === 'wall'
  const hovered = useCamera((s) => s.hoveredId === event.id)
  const focused = useCamera((s) => s.focus?.id === event.id)
  const setHovered = useCamera((s) => s.setHovered)
  const objRef = useRef()
  const [phase] = useState(() => Math.random() * Math.PI * 2)
  const lit = hovered || focused

  useFrame(({ clock }) => {
    if (!objRef.current || reducedMotion) return
    const t = clock.elapsedTime
    if (!isWall) objRef.current.rotation.y = t * (focused ? 0.35 : 0.12) // slow turntable on stands
    if (ghost) objRef.current.position.y = Math.sin(t * 1.2 + phase) * 0.03 // holograms float
  })

  const [x, y, z] = slot.position
  const [nx, , nz] = slot.normal
  const reach = isWall ? 2.6 : 1.8
  const lightPos = [x + nx * reach, 5.9, z + nz * reach]
  const aim = isWall ? [x, y, z] : [x, (STAND_TOP[event.kind] ?? 1) + 0.3, z]

  const placeholderMat = ghost ? (
    <meshStandardMaterial color="#1d6a7a" emissive={CYAN} emissiveIntensity={lit ? 0.9 : 0.5}
      transparent opacity={0.55} depthWrite={false} roughness={0.4} />
  ) : (
    <meshStandardMaterial color="#bdb6a6" emissive={GOLD} emissiveIntensity={lit ? 0.22 : 0.02} roughness={0.5} metalness={0.1} />
  )

  return (
    <group>
      <AimedSpot
        position={lightPos} target={aim}
        angle={isWall ? 0.34 : 0.3} penumbra={0.8} distance={12} decay={1.6}
        intensity={(ghost ? 22 : 70) * (lit ? 1.35 : 1)}
        color={ghost ? '#8fefff' : '#ffe2b8'}
      />
      <group
        position={slot.position}
        rotation={[0, slot.rotationY, 0]}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(event.id); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); onActivate() }}
        name={title || undefined}
      >
        <Stand kind={event.kind} ghost={ghost} />
        <group ref={objRef}>
          {event.model && !ghost ? (
            <Suspense fallback={<Placeholder kind={event.kind}>{placeholderMat}</Placeholder>}>
              <group position={isWall ? [0, 0, 0.06] : [0, STAND_TOP[event.kind] ?? 1, 0]}>
                <CustomModel url={event.model} />
              </group>
            </Suspense>
          ) : (
            <Placeholder kind={event.kind}>{placeholderMat}</Placeholder>
          )}
        </group>
      </group>
    </group>
  )
}

useGLTF.preload(MODELS.props)
