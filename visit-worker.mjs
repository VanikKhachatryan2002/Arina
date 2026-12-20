import notifications from "./_worker.js";
export {VisitRoom} from "./visit-room.mjs";

export default {
  fetch(request,env){
    if(new URL(request.url).pathname!=="/visit")return notifications.fetch(request,env);
    if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket"){
      return new Response("WebSocket required",{status:426});
    }
    return env.VISITS.get(env.VISITS.idFromName("birthday")).fetch(request);
  }
};
