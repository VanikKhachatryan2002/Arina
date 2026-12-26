# Central Yerevan assets

The scene is in metres, Y up, X west and Z north. The driving map sets the origin at 40.17768 N, 44.51255 E. The OSM way's first coordinate in src/pages/yerevan-center.json is the local origin for a replacement model. Leave the root transform at identity. The building footprint, its frontage, and any attached clock tower or museum portico are replaced as a unit. The winter trim and the fountain have their own geometry.

Place a self-contained glTF 2.0 binary or embedded-data .gltf here, named after the OSM way (for example 31664493.glb). Reload Vite after adding a file. Use one model per way. A failed load retains the generated building. The model is placed directly in the same 96 m cell and uses Three.js frustum culling.

- 31664493 covers the Government House clock frontage.
- 31623413 is the museum and gallery exterior.
- 31854855 is the Armenia Marriott.
- 31624091 is the curved ministry building across the square.
- 1556397988 and 532580281 are on Abovyan near Buzand.

Use metres, triangulated geometry, a level base at Y=0 and baked transforms. Aim for at most 30,000 visible triangles and 2–4 materials per building. Prefer a single 1024–2048 px atlas, with sRGB colour and linear roughness, normal and AO channels. Export with EXT_meshopt_compression and KHR_texture_basisu for embedded KTX2. Use UASTC for normal maps. Verify cornice alignment, curb clearance and the ground floor from both traffic directions before publishing.

Record the source, author, permission, attribution and edits here before adding a model. Keep raw videos and full-resolution photos outside the website. For a texture, rectify the perspective, remove baked shadows and identifying details, and export the cropped surface. The atlas generator is in src/pages/yerevan/facade.mjs. For surveyed replacement heights and material choices use the landmarks table in buildings.mjs. Keep those edits separate from the OSM extract.
