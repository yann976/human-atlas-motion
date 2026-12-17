# Anatomy data attribution

Human Atlas Motion is independently maintained by yann976. The model package is generated from the BodyParts3D sources below using the project's own [build tools](https://github.com/yann976/human-atlas-motion/tree/main/scripts/models). The default whole-body atlas (#atlas) adds Chinese search terms, organ shortcuts based on source concept membership, revised system assignments and approximate regional display levels. Code notices are in [LICENSE](/LICENSE).

### BodyParts3D 4.0 and 3.0 archives

BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

- License: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html (updated 2025-02-27)
- Dataset: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- License terms: https://creativecommons.org/licenses/by/4.0/
- Source geometry: `isa_BP3D_4.0_obj_99.zip`, BodyParts3D 4.0.
- English names and relationships: OBJ headers and the `isa_element_parts.txt` and `partof_element_parts.txt` tables from the same archive.
- Publication: Mitsuhashi et al. (2009), BodyParts3D: 3D structure database for anatomical concepts. https://doi.org/10.1093/nar/gkn613

Adaptations: axes and units converted from millimeters/Z-up to meters/Y-up; translated to rest at the stage; geometry simplified using meshoptimizer with 0.2% relative error limit per structure; normals quantized to signed 16-bit; packed into binary chunks; curated display system groupings and colors. The source contains 2,234 individual OBJ meshes; all remain represented. The combined hierarchy contains 3,432 named FMA concepts, which may reference multiple meshes. Original source identity is preserved in the manifest.

The additional `muscles-3.bin` (also distributed as gzip) uses 24 paired OBJ files from the [3.0 archive](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/BodyParts3D_3.0_obj_99.zip). The mesh IDs are the original FMA filenames. These are the left and right masseter layers, temporalis, medial pterygoid, both heads of lateral pterygoid, latissimus dorsi, rectus abdominis, internal oblique, transversus abdominis, quadratus lumborum and multifidus. Alignment is approximate: mandible-based scaling for jaw muscles, thoracic and pelvic alignment for the trunk, local adjustment at the pubic end of rectus abdominis and removal of contralateral fragments. Geometry is simplified and packed as above.

### Supplemental BodyParts3D 4.3 data

BodyParts3D, © The Database Center for Life Science. The `neuro-43.bin` supplement, its gzip copy and corresponding 4.3 records in `atlas.json` are shared under [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). Source: [BodyParts3D 4.3 / Anatomography, archived by Oliver Case](https://github.com/olivercase/body_parts_3d_api/tree/fd527e6f4daf732fd814314d9257df5877b844bc/meshes). The 116 selected OBJ files retain their FJ identifiers and embedded FMA references. Changes: coordinate conversion to the 4.0 display frame, normal quantization, binary packaging, Chinese labels, search and regional grouping. Coverage is asymmetric; upper-limb nerve meshes are predominantly left-sided. No right-sided copies were inferred.

### Display and educational adaptations

BodyParts3D represents an adult male reference anatomy based on TARO MRI and anatomical illustration refinements. It is not a complete model of every possible human anatomical structure or variation. This interface is educational and is not a clinical tool.

The motion player in this adaptation adds illustrative joint transforms, muscle deformation and role-based colors at runtime. Hand lumbricals and interossei are separated from grouped meshes using connected components and spatial proximity. The original packed geometry is retained.

The motion player includes procedural teaching reconstructions of selected attachment segments in the neck, back, shoulder girdle, thoracic wall, hand and foot. These use approximate landmarks on BodyParts3D, including T1–T6 for semispinalis capitis. The added profiles, attachment areas and motion are illustrative, not measured or supplied by DBCLS. Isolated views of biceps brachii and flexor carpi ulnaris reuse distal tendon faces from the other head. The whole-body atlas retains the source meshes.

The movement library also reposes BodyParts3D bones and muscle surfaces for multi-axis and linked movement demonstrations. Regional skeletons include source craniofacial, dental, costal cartilage and intervertebral disc meshes. Contralateral limbs in the linked skeleton are reflected copies. The first seven pairs of costal cartilages use source meshes; pairs 8–10 are procedural teaching reconstructions of the costal margins. Rib movement and cartilage deformation are approximated using atlas landmarks. The authored keyframes, timing, muscle associations and illustrative deformation are not motion capture data from DBCLS.

The whole-body education view (`#rehab`) highlights approximate regions on the source skin and uses the corresponding left or right muscle meshes for static inspection. Left-sided animations reflect the teaching rig. The region boundaries, associations and referred-pain illustrations are original educational overlays, not clinical measurements or data from DBCLS. The overlays interpret text descriptions ([anterior shoulder](https://pubmed.ncbi.nlm.nih.gov/28266871/), [lateral shoulder](https://pmc.ncbi.nlm.nih.gov/articles/PMC3146907/), [arm and hand](https://pmc.ncbi.nlm.nih.gov/articles/PMC5608664/), [supraspinatus](https://pmc.ncbi.nlm.nih.gov/articles/PMC12804044/), [pectoralis minor](https://pmc.ncbi.nlm.nih.gov/articles/PMC9848332/), [teres major and minor](https://pmc.ncbi.nlm.nih.gov/articles/PMC10606948/), [neck and back](https://musculoskeletalkey.com/management-of-muscle-injury-and-myofascial-pain-syndromes/), [sternocleidomastoid](https://musculoskeletalkey.com/myofascial-trigger-point-treatment/), [gluteus minimus](https://pmc.ncbi.nlm.nih.gov/articles/PMC4363707/), [posterior heel](https://pmc.ncbi.nlm.nih.gov/articles/PMC8550527/)), not published diagrams.

## Historical assets (not included in the current release)

Earlier repository revisions included female reference anatomy: Kristen Browne and Heidi Schlehlein, Human Reference Atlas / HuBMAP, *3D Reference Organ Set for Female v1.5* (2023). CC BY 4.0. Geometry adapted for this viewer.

- Source DOI: https://doi.org/10.48539/HBM352.BTSQ.586
- Dataset: https://lod.humanatlas.io/ref-organ/united-female/v1.5
- Original GLB: https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.5/assets/3d-vh-f-united.glb
- License: https://creativecommons.org/licenses/by/4.0/

Adaptations: translated native meter/Y-up coordinates onto the stage, coincident vertices welded and source normals averaged, geometry simplified with a 0.2% per-structure relative error bound, and normals quantized. Colors and display systems are curated for this interface. All 888 source meshes are represented, with 1,073 source nodes available as selectable individual or compound concepts.

This is a reference assembly with whole-body surface and selected organs, including female reproductive anatomy. Its skeleton and muscle coverage is partial. It is not a complete model of every human structure or a single-person scan. Eight placenta/umbilical structures are classified under Pregnancy reference and hidden by default.
