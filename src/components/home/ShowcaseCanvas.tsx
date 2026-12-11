import { Canvas, useFrame } from '@react-three/fiber'
import type { MotionValue } from 'framer-motion'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type * as THREE from 'three'
import { printTexture } from '@/studio/mannequin/fabric'
import { MannequinModel } from '@/studio/mannequin/MannequinModel'
import { FRAMES } from '@/studio/mannequin/models'
import { StudioLights } from '@/studio/mannequin/StudioLights'
import { loadImage } from '@/studio/useImages'

/** Un temps par étape du récit : pièce, couleur, design. */
const LOOKS = [
  { garment: 'TSHIRT', color: '#f5f5f2', logo: '/demo/studio/designs/logo-black.png' },
  { garment: 'TSHIRT', color: '#e30613', logo: '/demo/studio/designs/logo-white.png' },
  { garment: 'HOODIE', color: '#111111', logo: '/demo/studio/designs/logo-white.png' },
] as const

/** Logo posé sur la poitrine et dans le dos, dans le repère du mockup (largeur × hauteur = 5:6). */
function usePrints(step: number) {
  const { logo, garment } = LOOKS[step]!
  const [prints, setPrints] = useState<{ front: THREE.Texture; back: THREE.Texture } | null>(null)
  useEffect(() => {
    let cancelled = false
    void loadImage(logo).then((img) => {
      if (cancelled) return
      const draw = (width: number, centerY: number) => {
        const canvas = document.createElement('canvas')
        canvas.width = 1024
        canvas.height = 1229
        const w = canvas.width * width
        const h = (w * img.naturalHeight) / img.naturalWidth
        canvas.getContext('2d')!.drawImage(img, (canvas.width - w) / 2, canvas.height * centerY - h / 2, w, h)
        return printTexture(canvas)
      }
      setPrints({ front: draw(0.2, garment === 'HOODIE' ? 0.45 : 0.4), back: draw(0.27, garment === 'HOODIE' ? 0.52 : 0.42) })
    }).catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [logo, garment])
  useEffect(() => () => {
    prints?.front.dispose()
    prints?.back.dispose()
  }, [prints])
  return prints
}

export default function ShowcaseCanvas({ progress, step, active }: { progress: MotionValue<number>; step: number; active: boolean }) {
  const look = LOOKS[step]!
  const prints = usePrints(step)
  const frame = FRAMES.MALE
  const y = frame.top - frame.height * 0.46
  return (
    <Canvas
      // Hors écran : rendu suspendu
      frameloop={active ? 'always' : 'never'}
      dpr={[1, 1.75]}
      camera={{ position: [0, y, 2.75], fov: 30, near: 0.1, far: 12 }}
      onCreated={({ camera }) => camera.lookAt(0, y, 0)}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      className="!pointer-events-none"
    >
      <StudioLights />
      <Suspense fallback={null}>
        <Turntable progress={progress}>
          <MannequinModel garmentCode={look.garment} mannequin="MALE" colorHex={look.color} front={prints?.front} back={prints?.back} />
        </Turntable>
      </Suspense>
    </Canvas>
  )
}

/** Le défilement fait tourner le mannequin de deux tours ; l'inertie lisse les à-coups de la molette. */
function Turntable({ progress, children }: { progress: MotionValue<number>; children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null)
  const start = useMemo(() => -0.55, [])
  useFrame((state, delta) => {
    if (!group.current) return
    const target = start + progress.get() * Math.PI * 4
    const k = 1 - Math.exp(-Math.min(delta, 0.05) * 7)
    group.current.rotation.y += (target - group.current.rotation.y) * k
    group.current.position.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.006
  })
  return <group ref={group} rotation-y={start}>{children}</group>
}
