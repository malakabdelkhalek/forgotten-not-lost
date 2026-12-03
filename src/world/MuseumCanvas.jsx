// 3D world (owner: Youssef, WP3/WP13). PLACEHOLDER room with the 4 exhibit types
// (kind -> object, see PROJECT_BRIEF §2.3). Fixed camera viewpoint; no free walking.
// Grey placeholders until the 3D style is decided and Blender GLBs replace them.
import { Canvas } from '@react-three/fiber'
import { t } from '../i18n/index.js'

function Painting(props) {
  return (
    <group {...props}>
      <mesh><boxGeometry args={[1.6, 1.1, 0.06]} /><meshStandardMaterial color="#8a7a5a" /></mesh>
      <mesh position={[0, 0, 0.035]}><planeGeometry args={[1.4, 0.9]} /><meshStandardMaterial color="#c9c3b5" /></mesh>
    </group>
  )
}

function Pedestal(props) {
  return (
    <group {...props}>
      <mesh position={[0, 0.5, 0]}><boxGeometry args={[0.6, 1, 0.6]} /><meshStandardMaterial color="#d8d8d8" /></mesh>
      <mesh position={[0, 1.2, 0]}><icosahedronGeometry args={[0.22, 0]} /><meshStandardMaterial color="#9fb3c8" /></mesh>
    </group>
  )
}

function Statue(props) {
  return (
    <group {...props}>
      <mesh position={[0, 0.4, 0]}><cylinderGeometry args={[0.35, 0.35, 0.8, 24]} /><meshStandardMaterial color="#d0d0d0" /></mesh>
      <mesh position={[0, 1.1, 0]}><sphereGeometry args={[0.25, 24, 16]} /><meshStandardMaterial color="#bdbdbd" /></mesh>
    </group>
  )
}

function CrackedPlaque(props) {
  return (
    <group {...props}>
      <mesh rotation={[0, 0, 0.04]}><boxGeometry args={[1, 0.6, 0.05]} /><meshStandardMaterial color="#7d6e6e" /></mesh>
    </group>
  )
}

function Room() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[12, 10]} /><meshStandardMaterial color="#e9e6df" /></mesh>
      <mesh position={[0, 2.5, -5]}><planeGeometry args={[12, 5]} /><meshStandardMaterial color="#f4f2ee" /></mesh>
      <mesh position={[-6, 2.5, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[10, 5]} /><meshStandardMaterial color="#efece6" /></mesh>
      <mesh position={[6, 2.5, 0]} rotation={[0, -Math.PI / 2, 0]}><planeGeometry args={[10, 5]} /><meshStandardMaterial color="#efece6" /></mesh>
      {/* Door placeholder (branch / year navigation) */}
      <mesh position={[4.5, 1.1, -4.98]}><planeGeometry args={[1.1, 2.2]} /><meshStandardMaterial color="#6b5b4b" /></mesh>
    </group>
  )
}

export default function MuseumCanvas({ lang }) {
  return (
    <div className="canvas-wrap" role="img" aria-label={t('museum.canvasLabel', lang)}>
      <Canvas camera={{ position: [0, 1.7, 5.5], fov: 55 }} dpr={[1, 1.75]}>
        <color attach="background" args={['#f4f2ee']} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 6, 4]} intensity={1.1} />
        <Room />
        <Painting position={[-2.2, 1.8, -4.95]} />
        <Pedestal position={[-0.6, 0, -2.5]} />
        <Statue position={[1.2, 0, -2.8]} />
        <CrackedPlaque position={[2.6, 1.6, -4.95]} />
      </Canvas>
    </div>
  )
}
