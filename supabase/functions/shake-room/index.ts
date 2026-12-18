import { authenticateParticipant } from "../_shared/auth.ts";
import { broadcastRoomEvent } from "../_shared/broadcast.ts";
import { errorResponse,getServiceClient,handleOptions,jsonResponse } from "../_shared/db.ts";
Deno.serve(async req=>{
 const options=handleOptions(req);if(options)return options;
 if(req.method!=="POST")return errorResponse("method_not_allowed","",405);
 const p=await authenticateParticipant(req);
 if(!p||p.kicked||p.left_at)return errorResponse("not_a_member","参加者ではありません",403);
 const {data,error}=await getServiceClient().rpc("request_room_shake",{p_participant_id:p.id});
 if(error)return errorResponse("shake_failed","シェイクできません。最新状態をご確認ください。",409);
 try{await broadcastRoomEvent(p.room_id,"room_shaken",{});}catch(e){console.warn("shake broadcast failed",e);}
 return jsonResponse({shake:data});
});
