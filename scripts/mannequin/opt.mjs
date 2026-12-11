// Compresse les GLB (fusion, réordonnancement, quantification, meshopt) : node opt.mjs <entrée> <sortie>
import { readdirSync, statSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization, ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, join, flatten, weld, reorder, quantize } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
const [src, dst] = process.argv.slice(2)
await MeshoptDecoder.ready; await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })
for (const f of readdirSync(src).filter((f) => f.endsWith('.glb'))) {
  const doc = await io.read(`${src}/${f}`)
  const garment = !f.startsWith('mannequin')
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const fabric = p.getMaterial()?.getName() === 'fabric'
    // UV de base inutiles au rendu ; le 2e jeu porte le bord-côte du tissu
    p.setAttribute('TEXCOORD_0', null)
    const rib = p.getAttribute('TEXCOORD_1')
    if (!fabric && rib) p.setAttribute('TEXCOORD_1', null)
  }
  await doc.transform(dedup(), flatten(), join({ keepNamed: false }), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8, quantizationVolume: 'scene' }))
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  doc.createExtension(KHRMeshQuantization).setRequired(true)
  await io.write(`${dst}/${f}`, doc)
  console.log(f, garment ? '' : '(corps)', (statSync(`${src}/${f}`).size / 1024) | 0, '->', (statSync(`${dst}/${f}`).size / 1024) | 0, 'Ko', doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).map((p) => `${p.getMaterial()?.getName()}:${p.listSemantics()}`).join(' | '))
}
