import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireKidOrParentAuth } from "./kid-device-auth";
import { requireParentDevice } from './parent-device.functions';
import type { LessonView, QuestStep } from "./curriculum.server";

export type { LessonView, QuestStep };
const uuid = z.string().uuid();
type Ctx = { supabase: any; userId: string };
// The rules live in curriculum.server.ts; each handler only checks its input and hands over the caller's family.
async function rules(context: Ctx) { const [api, { storeFor }] = await Promise.all([import("./curriculum.server"), import("./curriculum-store.server")]); return { api, store: await storeFor(context) }; }

export const getFamilyCurriculum = createServerFn({ method: "GET" }).middleware([requireParentDevice]).handler(async ({ context }) => { const { api, store } = await rules(context); return api.familyCurriculum(store); });
export const familyCurriculumOptions = queryOptions({ queryKey: ["curriculum", "family"], queryFn: () => getFamilyCurriculum() });

export const getChildMission = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: uuid }).parse(i)).handler(async ({ data, context }) => { const { api, store } = await rules(context); return api.childMission(store, data.childId); });
export const getQuestMap = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: uuid }).parse(i)).handler(async ({ data, context }) => { const { api, store } = await rules(context); return api.questMap(store, data.childId); });
export const getQuestChapter = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: uuid, sessionId: uuid }).parse(i)).handler(async ({ data, context }) => { const { api, store } = await rules(context); return api.questChapter(store, data); });

export const answerQuest = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth])
  .inputValidator((i: unknown) => z.object({ childId: uuid, sessionId: uuid, activityId: uuid, choice: z.number().int().min(0).max(5).optional(), text: z.string().trim().min(1).max(300).optional() }).parse(i))
  .handler(async ({ data, context }) => { const { api, store } = await rules(context); return api.answerQuest(store, data); });

const lessonInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("story") }), z.object({ kind: z.literal("make") }), z.object({ kind: z.literal("connect") }),
  z.object({ kind: z.literal("sort"), card: z.string().min(1).max(20), bin: z.string().min(1).max(20) }),
  z.object({ kind: z.literal("choice"), choice: z.number().int().min(0).max(3) }),
  z.object({ kind: z.literal("reflect"), starter: z.number().int().min(0).max(3), text: z.string().trim().max(200).optional() }),
]);
/** One move in a Curriculum 2.0 lesson step: graded and recorded on the server. */
export const answerLesson = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth])
  .inputValidator((i: unknown) => z.object({ childId: uuid, sessionId: uuid, activityId: uuid, input: lessonInput }).parse(i))
  .handler(async ({ data, context }) => { const { api, store } = await rules(context); return api.answerLesson(store, data); });

/** Older checklist activities: marks one done for the child. */
export const completeActivity = createServerFn({ method: "POST" }).middleware([requireKidOrParentAuth]).inputValidator((i: unknown) => z.object({ childId: uuid, activityId: uuid }).parse(i)).handler(async ({ data, context }) => { const { api, store } = await rules(context); return api.completeActivity(store, data); });

/** Family Table finish: a signed-in parent records who took part. */
export const completeFamilySession = createServerFn({ method: "POST" }).middleware([requireParentDevice]).inputValidator((i: unknown) => z.object({ sessionId: z.string().uuid(), childIds: z.array(z.string().uuid()).min(1).max(5) }).parse(i)).handler(async ({ data, context }) => { const { api, store } = await rules(context); return api.completeFamilySession(store, data); });
