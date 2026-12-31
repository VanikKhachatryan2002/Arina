// Keep this order aligned with the stable multiplayer IDs in pages/vehicles.mjs.
// The source models face +Z. The game travels toward -Z.
export const vehicles = [
  "blue-sports-car.glb",
  "silver-sedan-car.glb",
  "mint-drivable-white-suv.glb",
  "cyberpunk-sports-car.glb", // Legacy ID 3 mirrors the new default.
  "cyberpunk-sports-car.glb",
  "electric-hypercar.glb",
  "mint-drivable-white-luxury-suv.glb",
  "mint-drivable-black-sedan-car.glb",
  "mint-drivable-white-coupe-suv.glb",
  "black-car.glb",
  "mint-drivable-1920s-vintage-touring-car.glb",
  "mint-drivable-luxury-convertible.glb",
  "mint-drivable-city-transit-bus.glb",
  "mint-drivable-futuristic-police-car.glb",
  "mint-drivable-red-fire-truck.glb",
  "mint-drivable-red-paramedic-ambulance.glb"
].map(file=>({file,reverse:true}));

// Reuse lighter textured models across traffic and parking.
export const trafficModels=[1,12,7,13,2,14,8,15];
export const modelUrl=(file:string)=>import.meta.env.BASE_URL+"models/"+encodeURIComponent(file);
