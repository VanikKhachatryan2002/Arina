// Optional offline build only. Run from the project root with Chrome and
// playwright-core available to Node. Place these files in node_modules/vanik-fit/
//   @mediapipe/tasks-vision@0.10.22-rc.20250304: vision_bundle.mjs,
//   wasm/vision_wasm_internal.{js,wasm} (copy both into that same folder)
//   https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
// node tools/build-vanik-head.mjs
// The checked-in GLB is sufficient for development and production builds.
export async function detect(){
  const {chromium}=await import("playwright-core");
  const photos=["photos/album/07/vanik-smile.webp","photos/album/07/Vanik-.webp",
    "photos/album/05/Vanik-first-image.webp"];
  const files=["vision_bundle.mjs","vision_wasm_internal.js","vision_wasm_internal.wasm","face_landmarker.task"];
  const browser=await chromium.launch({channel:"chrome"});
  try{
    const page=await browser.newPage({serviceWorkers:"block"});
    // All requests, including the page itself, are fulfilled from disk.
    const origin="http://127.0.0.1/";
    await page.route("**/*",route=>{
      const url=route.request().url();
      if(url===origin)return route.fulfill({contentType:"text/html",body:"<!doctype html>"});
      if(!url.startsWith(origin))return route.abort();
      const key=url.slice(origin.length);
      if(photos.includes(key))return route.fulfill({path:key});
      if(!files.includes(key))return route.abort();
      const contentType=key.endsWith("js")?"text/javascript":
        key.endsWith("wasm")?"application/wasm":"application/octet-stream";
      return route.fulfill({path:"node_modules/vanik-fit/"+key,contentType});
    });
    await page.goto(origin);
    return await page.evaluate(async photos=>{
      const {FaceLandmarker,FilesetResolver}=await import("/vision_bundle.mjs");
      const vision=await FilesetResolver.forVisionTasks(location.origin);
      const detector=await FaceLandmarker.createFromOptions(vision,{
        baseOptions:{modelAssetPath:"/face_landmarker.task"},
        numFaces:1,outputFacialTransformationMatrixes:true
      });
      const output=[];
      for(const photo of photos){
        const image=new Image();
        image.src="/"+photo;
        await image.decode();
        const result=detector.detect(image);
        const {width,height}=image;
        const points=result.faceLandmarks[0];
        if(points?.length!==478)throw Error("Missing facial landmarks for "+photo);
        output.push({size:[width,height],data:points.map(p=>[p.x*width,p.y*height,p.z*width]),
          mat:result.facialTransformationMatrixes[0].data});
      }
      detector.close();
      return {output,tris:FaceLandmarker.FACE_LANDMARKS_TESSELATION,oval:FaceLandmarker.FACE_LANDMARKS_FACE_OVAL};
    },photos);
  }finally{await browser.close()}
}
