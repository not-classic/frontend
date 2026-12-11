# Génération des mannequins 3D

Produit `public/models/*.glb` et les calques 2D `public/demo/studio/mannequins/*.webp` (rendus depuis les mêmes modèles,
donc un design tombe au même endroit à plat et en 3D). À relancer seulement pour changer un corps, une coupe ou un vêtement.

1. Python 3.11 avec `bpy==4.5.*` (Blender en module), `numpy`, `pillow`.
2. Sources CC0 dans `../mh/` (dossier voisin de ces scripts) : `base.obj`, `default.mhskel`, `weights.mhw` et les cibles
   `macrodetails` (dépôt makehumancommunity/makehuman), packs `shirts01` et `makehuman_system_assets`
   (files.makehumancommunity.org). Noms attendus : voir `mh.py`.
3. `python prod.py m low`, `python prod.py f low` : pantalon et chaussures posés.
4. `python prod.py <m|f> <tshirt|polo|hoodie> 2` : simulation du tissu (≈ 3 min seul, 12 min les six en parallèle).
5. `python build.py m` puis `f` : col, capuche, poche, ombrage, GLB et calques 2D dans `out/`.
   Reporter `out/m.json` et `out/f.json` (cadre, sol) dans `src/studio/mannequin/models.ts` s'ils changent.
6. `node opt.mjs out ../../public/models` : compression meshopt (@gltf-transform, meshoptimizer), ≈ −80 %.

Ajouter un vêtement : une entrée dans `prod.py` (coupe, matière) et `build.py` (détails), puis son code dans `models.ts`.
