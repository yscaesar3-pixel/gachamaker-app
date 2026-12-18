import { authenticateParticipant } from "./auth.ts";
import { broadcastRoomEvent } from "./broadcast.ts";
import { errorResponse, getServiceClient, handleOptions, jsonResponse } from "./db.ts";
import { normalizeCandidateText, sanitizeSingleLineInput } from "./normalize.ts";

export async function handleAdd(req: Request, single: boolean) {
  const options = handleOptions(req);
  if (options) return options;
  if (req.method !== "POST") return errorResponse("method_not_allowed", "", 405);
  const p = await authenticateParticipant(req);
  if (!p) return errorResponse("unauthorized", "認証情報が無効です", 401);
  if (p.kicked || p.left_at) return errorResponse("not_a_member", "このルームの参加者ではありません", 403);
  let body;
  try { body = await req.json(); } catch { return errorResponse("invalid_json", "入力内容を確認してください"); }
  const texts: unknown = single ? [body?.text] : body?.texts;
  if (!Array.isArray(texts) || texts.length < 1 || texts.length > 30) return errorResponse("invalid_candidate", "1〜30個の候補を入力してください");
  const clean: string[] = [];
  for (const text of texts) {
    if (typeof text !== "string") return errorResponse("invalid_candidate", "候補を確認してください");
    const result = sanitizeSingleLineInput(text,30);
    if (!result.ok) return errorResponse("invalid_candidate", "候補は30文字以内で入力してください");
    clean.push(result.value);
  }
  const db = getServiceClient();
  const { data, error } = await db.rpc("add_candidates_v2", {
    p_participant_id: p.id, p_texts: clean, p_normalized: clean.map(normalizeCandidateText)
  });
  if (error) {
    const messages: Record<string,string> = {
      invalid_candidate:"候補を確認してください",
      acceptance_closed:"候補の受付は終了しました",
      room_candidate_limit:"ルームの候補数が上限を超えます",
      per_person_limit:"1人あたりの候補数が上限を超えます",
      duplicate_candidate:"同じ候補が含まれています",
      not_a_member:"このルームの参加者ではありません",
      room_not_found:"ルームが見つかりません"
    };
    const code = error.code === "23505" ? "duplicate_candidate" : Object.keys(messages).find(k=>error.message?.includes(k));
    return code ? errorResponse(code,messages[code],code==="not_a_member"?403:code==="room_not_found"?404:409)
      : errorResponse("candidate_add_failed","送信に失敗しました",500);
  }
  const rows = (data ?? []).map((r: {candidate_id:string;candidate_text:string})=>({candidateId:r.candidate_id,text:r.candidate_text}));
  // One invalidation for the whole committed batch; no candidate text on the channel.
  // A broadcast failure after commit must not be reported as an insertion failure.
  try { await broadcastRoomEvent(p.room_id,"candidate_added",{candidateId:rows[0]?.candidateId,participantId:p.id,addedCount:rows.length}); }
  catch (err) { console.warn("candidate invalidation failed",String(err)); }
  return jsonResponse(single?rows[0]:{candidates:rows});
}
