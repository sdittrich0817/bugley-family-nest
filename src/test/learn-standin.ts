// Offline stand-in for the curriculum database: the same Store the server rules use, kept in memory.
// Used by the tests and by the offline browser walk-throughs. It holds only made-up families.
import type { Kid, Store } from "@/lib/curriculum.server";

export type StandinKid = Kid & { parent_id: string };
export type StandinState = {
  responses: { parent_id: string; child_id: string; activity_id: string; answer: string; correct: boolean | null; created_at: string }[];
  activities: { parent_id: string; child_id: string; activity_id: string; completed_at: string }[];
  sessions: { parent_id: string; child_id: string; session_id: string }[];
  badges: { parent_id: string; child_id: string; unit_id: string }[];
  writes: number; guardCalls: number;
};
export const emptyState = (): StandinState => ({ responses: [], activities: [], sessions: [], badges: [], writes: 0, guardCalls: 0 });

export function memoryStore(o: { userId: string; kids: StandinKid[]; seasons: any[]; state: StandinState; now?: () => string; guard?: (text: string) => { decision: string; reply?: string | null }; onWrite?: () => void }): Store {
  const st = o.state, owned = new Set<string>(), now = o.now ?? (() => new Date().toISOString());
  const mine = (id: string) => { if (!owned.has(id)) throw new Error("We couldn’t find that player."); };
  const wrote = () => { st.writes++; o.onWrite?.(); };
  const units = () => o.seasons.flatMap((s) => s.units as any[]);
  return {
    userId: o.userId, now,
    async tree(kind) { return o.seasons.filter((s) => s.published && s.kind === kind); },
    async child(id) { const k = o.kids.find((x) => x.id === id && x.parent_id === o.userId); if (!k) throw new Error("We couldn’t find that player."); owned.add(k.id); return k; },
    async children() { const ks = o.kids.filter((k) => k.parent_id === o.userId); for (const k of ks) owned.add(k.id); return ks; },
    async sessionRows(c) { return st.sessions.filter((r) => r.parent_id === o.userId && (!c || r.child_id === c)); },
    async activityRows(c) { return st.activities.filter((r) => r.parent_id === o.userId && (!c || r.child_id === c)); },
    async badgeRows(c) { return st.badges.filter((r) => r.parent_id === o.userId && (!c || r.child_id === c)).map((b) => ({ child_id: b.child_id, unit_id: b.unit_id, badge_name: units().find((u) => u.id === b.unit_id)?.badge_name ?? null })); },
    async responses(c, ids) { return st.responses.filter((r) => r.parent_id === o.userId && (!c || r.child_id === c) && (!ids || ids.includes(r.activity_id))).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async saveResponse(child_id, activity_id, answer, correct) { mine(child_id); const old = st.responses.find((r) => r.child_id === child_id && r.activity_id === activity_id); if (old) Object.assign(old, { answer, correct }); else st.responses.push({ parent_id: o.userId, child_id, activity_id, answer, correct, created_at: now() }); wrote(); },
    async markActivities(rows) { for (const r of rows) { mine(r.child_id); if (!st.activities.some((x) => x.child_id === r.child_id && x.activity_id === r.activity_id)) st.activities.push({ ...r, parent_id: o.userId, completed_at: now() }); } if (rows.length) wrote(); },
    async markSession(child_id, session_id) { mine(child_id); if (!st.sessions.some((x) => x.child_id === child_id && x.session_id === session_id)) st.sessions.push({ parent_id: o.userId, child_id, session_id }); wrote(); },
    async markBadge(child_id, unit_id) { mine(child_id); if (!st.badges.some((x) => x.child_id === child_id && x.unit_id === unit_id)) st.badges.push({ parent_id: o.userId, child_id, unit_id }); wrote(); },
    async sign() { return null; },
    async guard(_child, text) { st.guardCalls++; return o.guard ? o.guard(text) : { decision: "allowed" }; },
  };
}
