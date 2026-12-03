// Room shell, lighting, atmosphere and doors (owner: Youssef, WP3).
// Dark "memory" gallery: near-black room, warm light for the past, cool cyan fog for the future.
import { Sparkles } from '@react-three/drei'
import { ROOM } from './layout.js'
import { useCamera } from './cameraStore.js'
import { AimedSpot } from './Exhibit.jsx'

export function RoomShell({ future, reducedMotion }) {
  const { width: W, depth: D, height: H } = ROOM
  const wall = future ? '#12303a' : '#2a2b31'
  return (
    <group>
      <color attach="background" args={[future ? '#050b0e' : '#0a0b0f']} />
      <fog attach="fog" args={[future ? '#06131a' : '#0a0b0f', future ? 5 : 9, future ? 17 : 24]} />
      <ambientLight intensity={future ? 0.5 : 0.45} color={future ? '#7fe6ff' : '#ffe9c4'} />
      <hemisphereLight args={[future ? '#3fd4ff' : '#ffd9a0', '#05070a', 0.55]} />

      {/* floor: dark, slightly glossy */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color={future ? '#071216' : '#101115'} roughness={0.32} metalness={0.35} />
      </mesh>
      {/* walls + ceiling */}
      <mesh position={[0, H / 2, -D / 2]}><planeGeometry args={[W, H]} /><meshStandardMaterial color={wall} roughness={0.9} /></mesh>
      <mesh position={[-W / 2, H / 2, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[D, H]} /><meshStandardMaterial color={wall} roughness={0.9} /></mesh>
      <mesh position={[W / 2, H / 2, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[D, H]} /><meshStandardMaterial color={wall} roughness={0.9} /></mesh>
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[W, D]} /><meshStandardMaterial color="#07080b" /></mesh>
      {/* soft wall-wash lights so the room reads as a room */}
      <pointLight position={[0, H - 0.6, -1]} intensity={future ? 18 : 22} distance={14} decay={1.4} color={future ? '#7fe6ff' : '#ffe2b0'} />
      <pointLight position={[0, H - 0.8, 3.5]} intensity={10} distance={10} decay={1.5} color={future ? '#7fe6ff' : '#ffe2b0'} />
      {/* thin light strip along the base of the back wall */}
      <mesh position={[0, 0.03, -D / 2 + 0.02]}>
        <boxGeometry args={[W, 0.04, 0.02]} />
        <meshStandardMaterial color={future ? '#5fe3ff' : '#f2c14e'} emissive={future ? '#5fe3ff' : '#f2c14e'} emissiveIntensity={0.8} />
      </mesh>

      {/* floating "memory dust" */}
      <Sparkles
        count={future ? 90 : 50}
        scale={[W - 1, H - 0.5, D - 1]}
        position={[0, H / 2, 0]}
        size={future ? 3 : 2}
        speed={reducedMotion ? 0 : future ? 0.35 : 0.2}
        opacity={0.5}
        color={future ? '#8fefff' : '#ffd99a'}
      />
    </group>
  )
}

export function Door({ id, door, label, glowColor, onActivate, subtle = false }) {
  const hoveredId = useCamera((s) => s.hoveredId)
  const setHovered = useCamera((s) => s.setHovered)
  const hovered = hoveredId === id
  const s = door.scale ?? 1
  return (
    <group position={door.position} rotation={[0, door.rotationY, 0]} scale={s}>
      <group
        onPointerOver={(e) => { e.stopPropagation(); setHovered(id); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(null); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); onActivate() }}
        name={label}
      >
        {/* frame */}
        <mesh position={[0, 0, -0.02]}><boxGeometry args={[1.35, 2.45, 0.08]} /><meshStandardMaterial color="#1f1c18" roughness={0.7} /></mesh>
        {/* panel */}
        <mesh position={[0, -0.02, 0.03]}>
          <boxGeometry args={[1.1, 2.25, 0.05]} />
          <meshStandardMaterial
            color={subtle ? '#15171c' : '#2b241d'}
            emissive={glowColor}
            emissiveIntensity={hovered ? 0.35 : subtle ? 0.0 : 0.06}
            roughness={0.6}
          />
        </mesh>
        {/* light leaking under the door */}
        {!subtle && (
          <mesh position={[0, -1.12, 0.07]}>
            <boxGeometry args={[1.0, 0.02, 0.02]} />
            <meshStandardMaterial color={glowColor} emissive={glowColor} emissiveIntensity={hovered ? 2 : 1} />
          </mesh>
        )}
      </group>
      {!subtle && (
        <AimedSpot position={[0, 2.4, 1.2]} target={door.position} angle={0.5} penumbra={0.9} intensity={hovered ? 9 : 5} distance={5} decay={1.5} color={glowColor} />
      )}
    </group>
  )
}
