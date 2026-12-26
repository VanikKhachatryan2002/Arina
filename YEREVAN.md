# Ереван · поездка вдвоём

Open `birthday-2026.html` and choose «Ереван» or enter the cottage and choose «Куда пойти?» → «Поездка по Еревану». Pick a car, tap the time of day to change it, and press «Поехали». The city opens at night in Republic Square. The optional automatic light cycle lasts five minutes. The tree, seasonal lights and snow are generated locally. Reduced motion disables snowfall, twinkling lights and the swaying garage camera.

Use the arrow keys or WASD to steer, accelerate and reverse. Space brakes, C changes camera, F gets out or back in. The on-screen pedals and steering buttons accept simultaneous touches. Drag to look around. Hold the accelerator with steering assistance on to circle Republic Square. Steer manually onto a side street, or use «На улицу Абовяна» in the menu to drive back into the square. «К ёлке» returns to the starting position. The gold star and distance display indicate the tree in a straight line. You can walk on the streets, pavements and the central island around the tree. This is a game, not a navigation aid. Lighting, traffic, scenery, road widths and turns are approximate. Some streets stop at the edge of the playable area. The mapped route is flat and two-way in the game.

For multiplayer use the same two codes as the cottage. Each player enters the city, selects a car and starts driving. Stop both cars and choose «Пригласить». The recipient can accept, decline or let the invitation expire. Both can end the ride. During a shared ride the passenger sees the driver's vehicle and can switch camera. The cabin and seated passengers are not modeled. Outside the mapped main route a passenger can return to the original parked car. The walking reactions remain in the cottage and garden.

Local multiplayer requires `npm run dev:room` and `npm run dev`. Run `node --test tools/test-yerevan.mjs tools/test-visit-room.mjs` and `npm run check`. For production publish both the Worker from `wrangler.toml` on the existing sendemail account and the Pages build. The new client detects older Workers and leaves driving available solo.

## Map data

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The derived database in [yerevan-map.json](src/pages/yerevan-map.json) is available under the same licence. All route rendering and driving logic run locally without map network requests.

- The main approach is the central section of Abovyan Street from the OSRM route, trimmed to the local street network.
- Local roads, square perimeter and buildings from the [OSM map extract](https://api.openstreetmap.org/api/0.6/map.json?bbox=44.506,40.173,44.519,40.182). The data was filtered for named streets and building outlines near Republic Square, simplified to whole metres and projected into local game coordinates. X is (44.51255 − longitude) × 85150, Z is (latitude − 40.17768) × 111100.
- The source path ends at Abovyan Street, followed by the loop around Republic Square. Heights without mapped floor counts, facade textures and landscape are generated locally. The mountain skyline and the square's architecture are artistic approximations.
