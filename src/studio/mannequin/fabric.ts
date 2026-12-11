import * as THREE from 'three'
import type { Frame } from './models'

/**
 * Tissu du vêtement : coton mat satiné, bord-côte, trame, et impression des designs projetée DANS la matière (elle
 * suit les plis, la lumière et les ombres), sans géométrie supplémentaire.
 */
export interface Fabric {
  material: THREE.MeshPhysicalMaterial
  setColor: (hex: string) => void
  setPrints: (front: THREE.Texture | null, back: THREE.Texture | null) => void
  /** À appeler avant chaque rendu : repère du mannequin, pour que l'impression tourne avec lui. */
  follow: (mannequin: THREE.Object3D) => void
  dispose: () => void
}

const VERTEX_HEAD = /* glsl */ `
  attribute vec2 uv1;
  uniform mat4 uToMannequin;
  varying vec3 vPrintPos;
  varying vec3 vPrintNormal;
  varying vec2 vRib;
`
const VERTEX_BODY = /* glsl */ `
  #include <begin_vertex>
  mat4 toMannequin = uToMannequin * modelMatrix;
  vPrintPos = (toMannequin * vec4(position, 1.0)).xyz;
  vPrintNormal = mat3(toMannequin) * normal;
  vRib = vec2(uv1.x, 1.0 - uv1.y);
`
const FRAGMENT_HEAD = /* glsl */ `
  uniform sampler2D uFront;
  uniform sampler2D uBack;
  uniform vec4 uFrame;
  varying vec3 vPrintPos;
  varying vec3 vPrintNormal;
  varying vec2 vRib;
`
const FRAGMENT_BODY = /* glsl */ `
  #include <color_fragment>
  #ifdef USE_COLOR
    // Ombres cuites : plancher pour que les replis ne virent jamais au noir
    diffuseColor.rgb *= max(vColor.r, 0.5) / max(vColor.r, 0.02);
  #endif
  // Trame fine du jersey, estompée avec la distance pour ne jamais scintiller
  vec2 knit = vPrintPos.xy * 1500.0;
  float knitFade = 1.0 - smoothstep(0.6, 2.2, max(fwidth(knit.x), fwidth(knit.y)));
  diffuseColor.rgb *= 1.0 - 0.07 * knitFade * (0.5 - 0.5 * sin(knit.x) * sin(knit.y));
  // Bord-côte (encolure, poignets, bas)
  float ribCoord = vRib.x * 1450.0;
  float ribFade = 1.0 - smoothstep(0.8, 2.6, fwidth(ribCoord));
  diffuseColor.rgb *= 1.0 - vRib.y * (0.05 + 0.2 * ribFade * (0.5 - 0.5 * sin(ribCoord)));
  if (gl_FrontFacing) {
    vec3 pn = normalize(vPrintNormal);
    vec2 at = vec2((vPrintPos.x - uFrame.x) / uFrame.z, 1.0 - (uFrame.y - vPrintPos.y) / uFrame.w);
    vec4 ink = texture2D(uFront, at) * smoothstep(0.1, 0.28, pn.z)
             + texture2D(uBack, vec2(1.0 - at.x, at.y)) * smoothstep(0.1, 0.28, -pn.z);
    float shade = 1.0;
    #ifdef USE_COLOR
      shade = vColor.r;
    #endif
    diffuseColor.rgb = diffuseColor.rgb * (1.0 - ink.a) + ink.rgb * shade;
  } else {
    diffuseColor.rgb *= 0.85;
  }
`

const EMPTY = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1)
EMPTY.needsUpdate = true

/** Un noir pur en 3D perd tous ses plis : on remonte légèrement les teintes très sombres, comme en photo. */
export function displayColor(hex: string): THREE.Color {
  const color = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  color.getHSL(hsl)
  return hsl.l < 0.018 ? color.lerp(new THREE.Color('#3a3a3c'), 0.45) : color
}

export function createFabric(frame: Frame): Fabric {
  const uniforms = {
    uFront: { value: EMPTY as THREE.Texture },
    uBack: { value: EMPTY as THREE.Texture },
    uFrame: { value: new THREE.Vector4(frame.x, frame.top, frame.width, frame.height) },
    uToMannequin: { value: new THREE.Matrix4() },
  }
  const material = new THREE.MeshPhysicalMaterial({
    roughness: 0.92,
    sheen: 0.45,
    sheenRoughness: 0.7,
    side: THREE.DoubleSide,
    vertexColors: true,
  })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader.replace('#include <begin_vertex>', VERTEX_BODY)
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader.replace('#include <color_fragment>', FRAGMENT_BODY)
  }
  material.customProgramCacheKey = () => 'nc-fabric'

  return {
    material,
    setColor: (hex) => {
      material.color.copy(displayColor(hex))
      // Reflet dans la teinte du tissu (un reflet blanc ferait virer le noir au gris)
      material.sheenColor.copy(material.color).lerp(new THREE.Color('#ffffff'), 0.12)
    },
    setPrints: (front, back) => {
      uniforms.uFront.value = front ?? EMPTY
      uniforms.uBack.value = back ?? EMPTY
    },
    follow: (mannequin) => {
      uniforms.uToMannequin.value.copy(mannequin.matrixWorld).invert()
    },
    dispose: () => material.dispose(),
  }
}

/** Texture d'impression à partir d'un canvas (bords nets, filtrage anisotrope). */
export function printTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
