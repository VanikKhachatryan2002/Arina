# Ереван · поездка вдвоём

Open `birthday-2026.html` and choose «Ереван» or enter the cottage and choose «Куда пойти?» → «Поездка по Еревану». Pick a car, tap the time of day to change it, and press «Поехали». The city opens at night in Republic Square. The optional automatic light cycle lasts five minutes. The tree, seasonal lights and snow are generated locally. Reduced motion disables snowfall and twinkling lights.

The showroom opens with seven vehicles. Drag to orbit, pinch or scroll to zoom, and switch models with the carousel or arrow keys. «Классика» opens the original trio. «Студия» and «На улице» change preview lighting independently of the city clock. Return via ☰ → «Сменить машину».

Vehicle IDs in `src/pages/vehicles.mjs` follow array order, with the original three first. Keep IDs stable when adding cars. Deploy the updated room Worker for exact multiplayer model selection. When the server omits vehicleCount, players send the nearest classic body type to maintain compatibility.

Use the arrow keys or WASD to steer, accelerate and reverse. Hold Shift while steering above 20 km/h to drift. On touchscreens accelerate first, then hold «Дрифт» with a steering button. It supplies throttle during the slide. Release and straighten the steering to recover. Space brakes, C changes camera, F gets out or back in. The on-screen pedals and steering buttons accept simultaneous touches. Drag to look around. Hold the accelerator with steering assistance on to circle Republic Square. Steer manually onto a side street, or use «На улицу Абовяна» in the menu to drive back into the square. «К ёлке» returns to the starting position. The gold star and distance display indicate the tree in a straight line. You can walk on the streets, pavements and the central island around the tree. This is a game, not a navigation aid. Lighting, traffic, scenery, road widths and turns are approximate. Some streets stop at the edge of the playable area. The mapped route is flat and two-way in the game.

For multiplayer use the same two codes as the cottage. Each player enters the city, selects a car and starts driving. Stop both cars and choose «Пригласить». The recipient can accept, decline or let the invitation expire. Both can end the ride. During a shared ride the passenger sees the driver's vehicle and can switch camera. The cabin and seated passengers are not modeled. Outside the mapped main route a passenger can return to the original parked car. The walking reactions remain in the cottage and garden.

Local multiplayer requires `npm run dev:room` and `npm run dev`. Run `node --test tools/test-yerevan.mjs tools/test-visit-room.mjs` and `npm run check`. For production publish both the Worker from `wrangler.toml` on the existing sendemail account and the Pages build. The new client detects older Workers and leaves driving available solo.

## Map data

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived database in [yerevan-map.json](src/pages/yerevan-map.json) is available under the same licence. All route rendering and driving logic run locally without map network requests.

- The main approach is the central section of Abovyan Street from the OSRM route, trimmed to the local street network.
- Local roads, square perimeter and buildings from the [OSM map extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=44.506,40.173,44.519,40.182). The data was filtered for named streets and building outlines near Republic Square, simplified to whole metres and projected into local game coordinates. X is (44.51255 − longitude) × 85150, Z is (latitude − 40.17768) × 111100.
- The source path ends at Abovyan Street, followed by the loop around Republic Square. Heights without mapped floor counts, facade textures and landscape are generated locally. The mountain skyline and the square's architecture are artistic approximations.

## Republic Square and Abovyan

This entry is JSX and native JavaScript modules. The city shares the existing React Three Fiber camera, controls, physics and room messages. It opens through the birthday page. In the driving menu, «Графика» cycles through four local presets. Low caps DPR at 1 and uses a shorter fog range without the asphalt normal map. Medium and High extend visibility and restore normals. Ultra adds a moving 1024 px directional shadow map. Contact shading, procedural lamps, holiday halos, fog and time switching work on all four.

The detailed area covers the square, the way into Abovyan, Pavstos Buzand and Aram, with a margin for the adjoining blocks. One world unit equals one metre. The route retains the original centreline and collision envelope. The visual street profile matches nearby OSM segments by heading and distance, uses width tags where present, and otherwise assumes a 3.25 metre lane plus margins. Paved shoulders fill spare driving clearance. The square keeps its game width. Kerbs, maintenance covers, fountains, traffic signal states and parking are visual. The game uses the existing road and vehicle collision system. Most pavement heights and ramp locations are estimates.

The local [district extract](src/pages/yerevan-center.json) is a derivative of [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). It includes way and node IDs for reproducibility. Rebuild from a saved OSM JSON extract with `node tools/import-yerevan-center.mjs <file>`, or omit the filename for a one-time fetch of the documented [bounding box](https://api.openstreetmap.org/api/0.6/map.json?bbox=44.506,40.173,44.519,40.182). Keep the OSM notice on the minimap and the garage screen. Verify any changed IDs in the landmark table before updating the extract. The two map caches use the same local origin. Data is loaded from the site at runtime. The OSM API is only used by the offline tool.

The game approximates façade openings, floor heights, stone colours, the portico, clock hands, fountain jets, lighting, snow, parking and retail signs. Armenian shop labels are generic art. The tuff palette uses mapped colours when available. Shape and material references include [the square](https://en.wikipedia.org/wiki/Republic_Square,_Yerevan), [Government House](https://commons.wikimedia.org/wiki/File:Yerevan_Republic_Square_Government_House_clock_tower.jpg), [the gallery](https://commons.wikimedia.org/wiki/File:The_National_Gallery_of_Armenia.jpg) and [the hotel](https://commons.wikimedia.org/wiki/File:Yerevan_Rep_square_Mariott.jpg). Textures, stone detailing, address plates and parked vehicles are generated locally. No external photographs are distributed.

### Adding another block

- Keep only geographic observations in the extract. Update the crop in tools/import-yerevan-center.mjs and use the same projection as the road layer. Check building outlines, relations with courtyards, lane widths and zebra crossings at street level. Existing playable centre lines and steering live in src/pages/yerevan-road.mjs.
- Put surveyed height estimates and landmark treatments in src/pages/yerevan/buildings.mjs. The roof and tower heights use game estimates. The gallery silhouette and portico use estimated offsets inside the footprint. The extractor handles the gallery outer member specifically. Complex holes and other multipart buildings require manual review.
- For photos, use a straight-on view of each bay plus overlapping left and right views. Record street, direction, time and any known dimension. Take a second photo from the same spot after dark for the window mask. Keep full-size originals outside the published tree. See [model and texture workflow](src/assets/yerevan/README.md).
- Each district cell batches pavement, façade and road surfaces by material, and instances repeated fixtures. The local data and CPU meshes are prepared on entry. Only nearby groups join the scene, with detail ranges for trim and street objects. Meshes are retained for return trips and disposed on exit. Use the existing winter light pools, or add fixed sources before the lighting bake. The road combines baked occlusion with view-dependent lamp highlights. Ultra shares a 512 × 320 planar reflection pass across visible road cells, limited to one update every 32 ms. Lower settings use local lamp highlights.
- Run `node --test tools/test-yerevan.mjs tools/test-yerevan-center.mjs` using a shell with glob expansion or provide the two test filenames separately. Run `npm run check`. Verify the view from the square towards the clock, from the island towards the fountains, and from Aram Street down Abovyan. Check that the driver's normal cameras, manual steering, assisted lap, car selector, third-person walk, holiday trim, entry links, and multiplayer work.

### Rendering check

Local Chrome with WebGL 2 on Intel HD Graphics 630, 1040 × 660 CSS pixels, DPR 1, High, night, holiday decorations on. Positions and targets use [x,y,z] in metres. Tests used the birthday entry in Vite, excluded HUD overlays and sampled Three.js renderer.info.render in the previous main render. The three comparisons use identical camera positions before and after the change. Traffic and flakes move. Draw calls vary with other cars. Timings are browser frame intervals, including vsync, not GPU timer queries.

| Location | Position → target | Calls before / after | Before ms | After ms |
| --- | --- | --- | --- | --- |
| Clock | [21,3,-18] → [-95,11,-25] | 224 / 199 | 17 | 16.7 |
| Gallery | [-22,3,2] → [-89,11,91] | 175 / 203 | 17 | 16.7 |
| Abovyan | [-119,3,208] → [-47,5,125] | 429 / 338 | 16 | 16.7 |

The initial samples used ten frames per view and the final samples used fifty after warm-up. The separate 46 second assisted drive with HUD and traffic recorded 2724 frame intervals, a mean of 60 fps, p95 17.9 ms and p99 25.4 ms. The detailed street view rose from 127,984 to 235,679 submitted triangles in these samples. Remeasure when importing a new block and on the target phone. Ultra has an additional reflection render and shadow pass.

### Winter reference pass

The supplied street, aerial and snow views informed the proportions of the Government House loggia, illuminated clock, entrance, arcades and the gallery pediment. The tower and portico take their orientation from square-facing edges in the local map. Window counts, clock hands, star placement, winter lighting and ornaments are artistic estimates. The ceremonial tree is retained at the game origin. The geometry, patterns, clock artwork, tricolour and light veil are generated locally. The photographs are used only for visual study.

The benchmarking table above describes the first central district pass. Remeasure after landmark edits. The holiday variants add instanced ornaments and shared light batches. The tower and museum use the same local model replacement path as the other buildings.

### Winter walk and shared museum

Use the road menu to reach **Анрапетутян × Бузанда**. The curved Tufenkian frontage uses the cached building for OSM way 224539908. The column rhythm, stair dimensions, signs, parking and winter finishes are estimates based on the supplied street views. See `yerevan/tufenkian.mjs` for the building and `yerevan/buzand.mjs` for its street furniture.

Select **К Музею истории**, stop, choose **Выйти** or F and follow **Идти ко входу** around the fountain. Manual movement cancels guidance. The central entrance opens the existing password gate with E or a tap. Both visitors sign in separately through the shared visit control. The museum synchronizes hall and avatar movement. Reading stays local. Pause to return to the square.

Publish the visit Worker and the static site together. A stopped driver can invite the other connected visitor from the house, garden or unlocked museum. The invitation expires after 20 seconds. After a shared drive, choose **Ехать отдельно** to resume independent exploration.

### Abovyan in winter

The playable approach begins at Tumanyan and passes Pushkin, Aram and Pavstos Buzand toward Republic Square. The photo references informed original geometry, colours and procedural artwork. No street-view imagery is bundled. The game retains two-way traffic. The red parking dashes, yellow edge, additional crossing, signs, window treatments and balcony details are visual interpretations. Tree and lantern positions use the cached survey with lateral adjustments and infill for the wider driving envelope. The parked cars are scenery. The Tumanyan cross street and first 88 m of Northern Avenue are partial approaches. The cinema follows the mapped entrance curve. Heights, steps, lighting, fountain jets, planters and the glass canopy are approximate.

The extension uses [© OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). To regenerate `src/pages/abovyan-north.json`, save [the map extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=44.513,40.180,44.521,40.184) locally and run `node tools/import-abovyan.mjs path/to/extract.json`. Check cinema edge indices and plaza boundaries when updating the extract. Station zero remains at Pushkin to preserve existing positions.
