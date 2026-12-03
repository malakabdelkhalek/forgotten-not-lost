// One exhibit in a slot (owner: Youssef, WP3).
// The SPOT depends on the event kind (frame, cracked plaque, pedestal, statue base);
// the OBJECT on it is the event's own model (`event.model`, a GLB) or a grey placeholder.
// Future events not yet remembered are drawn as a blurred cyan "ghost" (revealable).
import { Suspense, useLayoutEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useCamera } from './cameraStore.js'

const GOLD = '#f2c14e'
const CYAN = '#5fe3ff'

/** Spotlight aimed at a point (three's SpotLight target must be updated manually). */
export function AimedSpot({ target, ...props }) {
  const ref = useRef()
  useLayoutEffect(() => {
    ref.current.target.position.set(...target)
    ref.current.target.updateMatrixWorld()
  }, [target])
  return <spotLight ref={ref} {...props} />
}

function CustomModel({ url }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene.clone()} />
}

/** Placeholder object until the event's custom GLB exists. */
function PlaceholderObject({ kind, ghost, material }) {
  if (kind === 'invention') {
    return <mesh position={[0, 1.32, 0]}><icosahedronGeometry args={[0.24, 0]} />{material}</mesh>
  }
  if (kind === 'human') {
    return (
      <group>
        <mesh position={[0, 1.15, 0]}><cylinderGeometry args={[0.16, 0.24, 0.5, 20]} />{material}</mesh>
        <mesh position={[0, 1.55, 0]}><sphereGeometry args={[0.17, 24, 16]} />{material}</mesh>
      </group>
    )
  }
  // wall exhibits: the "picture" inside the frame / plaque
  return <mesh position={[0, 0, 0.04]}><planeGeometry args={[ghost ? 1.3 : 1.35, 0.85]} />{material}</mesh>
}

function Spot({ kind, ghost }) {
  const base = { color: ghost ? '#0f2a33' : '#2a2620', roughness: 0.6, metalness: 0.15 }
  if (kind === 'discovery') {
    return <mesh><boxGeometry args={[1.6, 1.1, 0.06]} /><meshStandardMaterial {...base} color={ghost ? '#123844' : '#6d5a3a'} /></mesh>
  }
  if (kind === 'crisis') {
    // Cracked plaque: two halves slightly offset
    return (
      <group>
        <mesh position={[-0.42, 0.02, 0]} rotation={[0, 0, 0.03]}><boxGeometry args={[0.8, 1.0, 0.05]} /><meshStandardMaterial {...base} color={ghost ? '#123844' : '#4a3f3f'} /></mesh>
        <mesh position={[0.42, -0.02, 0]} rotation={[0, 0, -0.05]}><boxGeometry args={[0.8, 1.0, 0.05]} /><meshStandardMaterial {...base} color={ghost ? '#123844' : '#4a3f3f'} /></mesh>
      </group>
    )
  }
  if (kind === 'human') {
    return <mesh position={[0, 0.45, 0]}><cylinderGeometry args={[0.42, 0.48, 0.9, 32]} /><meshStandardMaterial {...base} color={ghost ? '#123844' : '#3b3833'} /></mesh>
  }
  return <mesh position={[0, 0.55, 0]}><boxGeometry args={[0.7, 1.1, 0.7]} /><meshStandardMaterial {...base} color={ghost ? '#123844' : '#34312c'} /></mesh>
}

export default function Exhibit({ event, slot, state, title, onActivate, reducedMotion }) {
  const ghost = state === 'revealable'
  const isWall = slot.type === 'wall'
  const hoveredId = useCamera((s) => s.hoveredId)
  const setHovered = useCamera((s) => s.setHovered)
  const focusedId = useCamera((s) => s.focus?.id)
  const hovered = hoveredId === event.id
  const focused = focusedId === event.id
  const objRef = useRef()
  const [pulse] = useState(() => Math.random() * Math.PI * 2)

  useFrame(({ clock }) => {
    if (!objRef.current || reducedMotion) return
    const t = clock.elapsedTime
    if (!isWall) objRef.current.rotation.y = t * (focused ? 0.35 : 0.12) // slow turntable on stands
    if (ghost) objRef.current.position.y = Math.sin(t * 1.2 + pulse) * 0.03 // ghost hovers
  })

  const glow = ghost ? CYAN : GOLD
  // One material element, rendered as a child of each placeholder mesh.
  const material = (
    <meshStandardMaterial
      color={ghost ? '#1d6a7a' : '#cfc8b8'}
      emissive={glow}
      emissiveIntensity={ghost ? (hovered || focused ? 0.9 : 0.5) : hovered || focused ? 0.25 : 0.04}
      transparent={ghost}
      opacity={ghost ? 0.55 : 1}
      roughness={0.5}
      depthWrite={!ghost}
    />
  )

  const [x, y, z] = slot.position
  const lightPos = isWall ? [x, 4.6, z + 2.4] : [x, 4.4, z + 1.6]

  return (
    <group>
      <AimedSpot
        position={lightPos}
        angle={0.42}
        penumbra={0.85}
        intensity={(ghost ? 14 : 60) * (hovered || focused ? 1.35 : 1)}
        distance={9}
        decay={1.6}
        color={ghost ? '#8fefff' : '#ffd99a'}
        target={[x, isWall ? y : 1, z]}
      />
      <group
        position={slot.position}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(event.id); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); onActivate() }}
        name={title}
      >
        <Spot kind={event.kind} ghost={ghost} />
        <group ref={objRef}>
          {event.model && !ghost ? (
            <Suspense fallback={<PlaceholderObject kind={event.kind} material={material} />}>
              <group position={[0, isWall ? 0 : 1.1, isWall ? 0.05 : 0]}><CustomModel url={event.model} /></group>
            </Suspense>
          ) : (
            <PlaceholderObject kind={event.kind} ghost={ghost} material={material} />
          )}
        </group>
      </group>
    </group>
  )
}
