// The database side of the curriculum rules. Reads use the caller's own client (so a parent sees only published
// content and their own family); every write goes through the service client after the child was checked.
import type { Kid, Store } from "./curriculum.server";

type Ctx = { supabase: any; userId: string };
const TREE = "id,number,title,kind,units(id,number,title,published,lead_strand,family_question,dinner_question,story_prompt,mission_project,badge_name,badge_description,journal_prompt,sessions(id,week_number,title,parent_primer,script,source_news_id,activities(id,position,title,strand,step,kind,offscreen,activity_versions(age_band,kid_title,instructions,minutes,choices)),printables(id,title,file_path)))";

export async function storeFor(ctx: Ctx): Promise<Store> {
  const sb = ctx.supabase, userId = ctx.userId;
  const { supabaseAdmin: admin } = await import("@/integrations/supabase/client.server");
  const { loadChild, guardChildText } = await import("./studio.server");
  const owned = new Set<string>();
  const mine = (childId: string) => { if (!owned.has(childId)) throw new Error("We couldn’t find that player."); };
  const failed = () => new Error("We couldn’t save that. Please try again.");
  return {
    userId,
    now: () => new Date().toISOString(),
    async tree(kind) { const { data, error } = await sb.from("seasons").select(TREE).eq("published", true).eq("kind", kind).order("number"); if (error) throw new Error("We couldn’t load this week’s session."); return data ?? []; },
    async child(childId) { const c = (await loadChild(sb, userId, childId)) as Kid; owned.add(c.id); return c; },
    async children() { const { data } = await sb.from("children").select("id,nickname,age,age_band,bugley_stage").eq("parent_id", userId).order("created_at"); const kids = (data ?? []) as Kid[]; for (const k of kids) owned.add(k.id); return kids; },
    async sessionRows(childId) { let q = sb.from("child_session_progress").select("child_id,session_id").eq("parent_id", userId); if (childId) q = q.eq("child_id", childId); return (await q).data ?? []; },
    async activityRows(childId) { let q = sb.from("child_activity_progress").select("child_id,activity_id,completed_at").eq("parent_id", userId); if (childId) q = q.eq("child_id", childId); return (await q).data ?? []; },
    async badgeRows(childId) { let q = sb.from("child_badges").select("child_id,unit_id,units(badge_name)").eq("parent_id", userId); if (childId) q = q.eq("child_id", childId); return ((await q).data ?? []).map((b: any) => ({ child_id: b.child_id, unit_id: b.unit_id, badge_name: b.units?.badge_name ?? null })); },
    async responses(childId, activityIds) { let q = sb.from("quest_responses").select("child_id,activity_id,answer,correct,created_at").eq("parent_id", userId).order("created_at", { ascending: false }); if (childId) q = q.eq("child_id", childId); if (activityIds) q = q.in("activity_id", activityIds); else q = q.limit(400); return (await q).data ?? []; },
    async saveResponse(childId, activityId, answer, correct) { mine(childId); const { error } = await admin.from("quest_responses").upsert({ parent_id: userId, child_id: childId, activity_id: activityId, answer, correct }, { onConflict: "child_id,activity_id" }); if (error) throw failed(); },
    async markActivities(rows) { if (!rows.length) return; for (const r of rows) mine(r.child_id); const { error } = await admin.from("child_activity_progress").upsert(rows.map((r) => ({ ...r, parent_id: userId })), { ignoreDuplicates: true }); if (error) throw failed(); },
    async markSession(childId, sessionId) { mine(childId); const { error } = await admin.from("child_session_progress").upsert({ child_id: childId, session_id: sessionId, parent_id: userId }, { ignoreDuplicates: true }); if (error) throw failed(); },
    async markBadge(childId, unitId) { mine(childId); const { error } = await admin.from("child_badges").upsert({ child_id: childId, unit_id: unitId, parent_id: userId }, { ignoreDuplicates: true }); if (error) throw failed(); },
    async sign(path) { const { data } = await sb.storage.from("printables").createSignedUrl(path, 3600, { download: true }); return data?.signedUrl ?? null; },
    async guard(child, text) { return guardChildText(sb, userId, child, text, "quest"); },
  };
}
