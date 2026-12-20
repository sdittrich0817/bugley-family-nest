import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireKidOrParentAuth } from './kid-device-auth';
import { requireParentDevice } from './parent-device.functions';
import { familyHasAccess } from './billing.functions';
import { BLANKS, comboKey, DOODLE_TURNS, doodlePoints, doodleTarget, initialPlayState, normalizeWord, PLAY_KEYS, playSeconds, playAllowed, type PlayState } from './play';
import { drawDoodleWords, savedDoodleWords } from './doodle-words';
import { caseSchema, dashSchema, defaultDash, firstGuess, SECRETS } from './play-extra';
import { STARTER_CREATURES, STARTER_STICKERS } from './stickers';
import { acceptStoryWord, drawStoryPicks, savedStoryPicks, storyWorld } from './story-blanks';
const id = z.string().uuid();
const environment = z.enum(['sandbox','live']);
const admin = async () => (await import('@/integrations/supabase/client.server')).supabaseAdmin;
async function child(ctx: any, childId: string, env: 'sandbox'|'live') { if(!(await familyHasAccess(ctx.supabase,ctx.userId,env))) throw new Error('Ask a grown-up to wake Bugley up.'); const { loadChild } = await import('./studio.server'); return loadChild(ctx.supabase,ctx.userId,childId); }
async function safe(ctx:any,kid:any,text:string) { const { guardChildText } = await import('./studio.server'); const result=await guardChildText(ctx.supabase,ctx.userId,kid,text,'play');if(result.decision!=='allowed')throw new Error(result.reply??'Let’s use a different idea.'); }
async function stickerFor(ctx:any,kid:any,word:string,make:boolean,creature=false) {
  const base=[...STARTER_STICKERS,...STARTER_CREATURES].find(s=>s.key===word||s.key===normalizeWord(word)||s.synonyms.includes(normalizeWord(word)));
  if(base)return {key:base.key,name:base.name,power:base.power??'',rare:base.rare??false};
  const a=await admin(); const key=`${creature?word:normalizeWord(word)}`;
  const {data:rows}=await a.from('game_stickers').select('*').eq('active',true).or(`owner_parent.is.null,owner_parent.eq.${ctx.userId}`).or(`key.eq.${key.replace(/[^a-z0-9 +]/g,'')},synonyms.cs.{${normalizeWord(word)}}`).limit(1);
  if(rows?.[0])return {key:rows[0].key,name:rows[0].name,power:rows[0].power,rare:rows[0].rare};
  if(!make)throw new Error('NEW_STICKER');
  // Share only the checked object concept, never a child’s original message or identity.
  const {generateImage}=await import('./images.server');
  const {data:style}=await a.from('art_styles').select('key').eq('active',true).order('position').limit(1);
  if(!style?.[0])throw new Error('Bugley’s paintbrush isn’t ready.');
  const result=await generateImage(ctx.supabase,ctx.userId,{childId:kid.id,description:creature?`One friendly original cartoon creature combining ${word.split('+').join(' and ')}. White background, whole creature visible.`:`One cartoon ${key}, isolated on plain white background. No people, no names, no scenery.`,styleKey:style[0].key,mode:'sketch',characterIds:[]});
  if(!result.ok)throw new Error(result.reply);
  const row={owner_parent:ctx.userId as string,key,name:creature?`${word.split('+').join(' ')} buddy`:key,synonyms:[],image_path:result.path,creature,power:creature?'Makes wonderfully silly surprises!':'',rare:false};
  // Family-made stickers live only in this family's row (unique per owner_parent + key); never touch shared rows.
  const {error}=await a.from('game_stickers').insert(row);
  if(error){
    if(error.code!=='23505')throw new Error('The sticker couldn’t be saved.');
    const {data:own}=await a.from('game_stickers').select('key,name,power,rare').eq('owner_parent',ctx.userId).eq('key',key).maybeSingle();
    if(!own)throw new Error('The sticker couldn’t be saved.');
    return {key:own.key,name:own.name,power:own.power,rare:own.rare};
  }
  return {key,name:row.name,power:row.power,rare:false};
}
export const getPlayHome=createServerFn({method:'POST'}).middleware([requireKidOrParentAuth]).inputValidator((i:unknown)=>z.object({childId:id,environment}).parse(i)).handler(async({data,context})=>{
  await child(context,data.childId,data.environment);
  const [{data:rounds},{data:progress},{data:badges},{data:dex},{data:stickers},{data:kids}]=await Promise.all([
    context.supabase.from('play_sessions').select('child_id,game,score,bonus,finished_at').eq('parent_id',context.userId).not('finished_at','is',null).order('finished_at',{ascending:false}).limit(1000),
    context.supabase.from('game_progress').select('child_id,sparks').eq('parent_id',context.userId),context.supabase.from('game_badges').select('badge').eq('child_id',data.childId),context.supabase.from('bugdex').select('sticker_key').eq('child_id',data.childId),context.supabase.from('game_stickers').select('*').eq('active',true).limit(2000),context.supabase.from('children').select('id,nickname').eq('parent_id',context.userId),
  ]);
  const {signPaths}=await import('./images.server');const urls=await signPaths((stickers??[]).map(s=>s.image_path));
  return {rounds:rounds??[],stars:(progress??[]).filter(p=>p.child_id===data.childId).reduce((n,p)=>n+p.sparks,0),badges:badges??[],dex:(dex??[]).map(d=>d.sticker_key),stickers:(stickers??[]).map((s,i)=>({key:s.key,name:s.name,synonyms:s.synonyms,url:urls[i]??'',creature:s.creature,power:s.power,rare:s.rare})),players:kids??[]};
});
export const startPlay=createServerFn({method:'POST'}).middleware([requireKidOrParentAuth]).inputValidator((i:unknown)=>z.object({childId:id,game:z.enum(PLAY_KEYS),environment,dash:dashSchema.optional(),heroId:id.optional(),remixId:id.optional()}).parse(i)).handler(async({data,context})=>{
  const kid=await child(context,data.childId,data.environment);if(!playAllowed(data.game,kid.age_band as any))throw new Error('Pick another game for your age.');
  const a=await admin(),state=initialPlayState();let hidden:Record<string,unknown>={},heroUrl='';
  if(data.game==='doodle_duel'){
   // The server alone chooses this round's words and saves them with the round; nothing the browser sends can pick or change them.
   const {data:recent}=await a.from('play_sessions').select('state').eq('parent_id',context.userId).eq('child_id',kid.id).eq('game','doodle_duel').order('started_at',{ascending:false}).limit(3);
   const seen=(recent??[]).flatMap((r:{state:unknown})=>savedDoodleWords((r.state as {doodleWords?:unknown}|null)?.doodleWords,DOODLE_TURNS)??[]);
   state.doodleWords=drawDoodleWords(kid.age_band as any,seen);
  }
  if(data.game==='story_blanks'){
   // The server alone chooses which sentences this round uses and saves them with the round; the child still picks the world and every word.
   const {data:recent}=await a.from('play_sessions').select('state').eq('parent_id',context.userId).eq('child_id',kid.id).eq('game','story_blanks').order('started_at',{ascending:false}).limit(3);
   state.storyPicks=drawStoryPicks((recent??[]).flatMap((r:{state:unknown})=>{const p=savedStoryPicks((r.state as {storyPicks?:unknown}|null)?.storyPicks);return p?[p]:[];}));
  }
  if(data.game==='bugley_guesses'){state.guess=firstGuess();hidden['secret']=SECRETS[Math.floor(Math.random()*SECRETS.length)];}
  if(data.game==='mystery_manor'){const {data:cases}=await a.from('manor_cases').select('content').eq('active',true).limit(100);const row=cases?.[Math.floor(Math.random()*(cases?.length??0))];if(!row)throw new Error('New mysteries are coming soon. Pick another game!');const c=caseSchema.parse(row.content);state.manor={title:c.title,intro:c.intro,rooms:c.rooms};state.visited=[];hidden['case']=c;}
  if(data.game==='glow_dash'){
   state.dash=data.dash??defaultDash();let heroId=data.heroId;
   if(data.remixId){const {data:remix}=await context.supabase.from('dash_remixes').select('*').eq('id',data.remixId).eq('parent_id',context.userId).maybeSingle();if(!remix||(!remix.shared&&remix.child_id!==kid.id))throw new Error('That remix isn’t shared.');state.dash=dashSchema.parse(remix.config);state.remixId=remix.id;heroId=remix.hero_id??undefined;}
   const allowed=[...STARTER_STICKERS].some(s=>s.key===state.dash?.object);if(!allowed){const {data:s}=await context.supabase.from('game_stickers').select('key').eq('key',state.dash.object).eq('active',true).maybeSingle();if(!s)throw new Error('Pick a library sticker.');}
   if(heroId){let q=context.supabase.from('studio_creations').select('images').eq('id',heroId).eq('parent_id',context.userId).eq('kind','character').is('deleted_at',null);if(!data.remixId)q=q.eq('child_id',kid.id);const {data:h}=await q.maybeSingle();if(!h)throw new Error('Choose one of your heroes.');const {signPaths}=await import('./images.server');heroUrl=(await signPaths(h.images))?.[0]??'';hidden['heroId']=heroId;}
  }
  const {data:r,error}=await a.from('play_sessions').insert({parent_id:context.userId,child_id:kid.id,game:data.game,state:state as any,private_state:hidden as any}).select('id,started_at,state').single();if(error||!r)throw new Error('The game couldn’t start.');
  return {id:r.id,endsAt:new Date(new Date(r.started_at).getTime()+playSeconds(data.game)*1000).toISOString(),state:r.state as unknown as PlayState,heroUrl,heroId:typeof hidden['heroId']==='string'?hidden['heroId']:undefined};
});
export const playMove=createServerFn({method:'POST'}).middleware([requireKidOrParentAuth]).inputValidator((i:unknown)=>z.object({childId:id,sessionId:id,environment,storyWorld:z.enum(['dragon','space','school']).optional(),text:z.string().trim().max(120).optional(),second:z.string().trim().max(60).optional(),make:z.boolean().default(false),next:z.boolean().default(false),strokes:z.array(z.object({color:z.number().int().min(0).max(3),points:z.array(z.tuple([z.number().min(0).max(1),z.number().min(0).max(1)])).max(1000)})).max(80).optional()}).parse(i)).handler(async({data,context})=>{
  const kid=await child(context,data.childId,data.environment),a=await admin();
  const {data:r}=await a.from('play_sessions').select('*').eq('id',data.sessionId).eq('parent_id',context.userId).eq('child_id',kid.id).maybeSingle();if(!r||r.finished_at)throw new Error('This round has ended.');if(!['creature_lab','story_blanks','doodle_duel'].includes(r.game))throw new Error('Pick the matching game controls.');if(Date.now()>new Date(r.started_at).getTime()+playSeconds(r.game as any)*1000)return {expired:true,state:r.state as unknown as PlayState};
  const {data:claim}=await a.from('play_sessions').update({busy:true}).eq('id',r.id).eq('version',r.version).eq('busy',false).select('id');if(!claim?.length)throw new Error('Wait for Bugley’s current move.');
  let state=r.state as unknown as PlayState,score=r.score;
  try {
    const maxTurns=r.game==='creature_lab'?3:r.game==='story_blanks'?3:r.game==='doodle_duel'?DOODLE_TURNS:4;
    if(state.turn>=maxTurns)throw new Error('This round is ready for results!');
    if(data.storyWorld) { if(r.game!=='story_blanks'||state.words.length||state.storyWorld)throw new Error('Your story has already started.');state={...state,storyWorld:data.storyWorld}; }
    else if(data.next) { if(!state.feedback||state.turn>=maxTurns-1)throw new Error('See your stars!');state={...state,turn:state.turn+1,feedback:undefined,stickerKey:undefined,solved:undefined,drawGuesses:0,drawingGuessed:false,doodle:undefined,doodleTried:[]}; }
    else if(r.game==='doodle_duel') {
      if(!data.strokes?.some(s=>s.points.length>1)||state.drawingGuessed|| (state.drawGuesses??0)>=6)throw new Error('Try the next turn!');
      const {renderDoodle}=await import('./doodle.server');const {aiObject}=await import('./studio-ai.server');
      const image=renderDoodle(data.strokes);
      const check=await aiObject(z.object({safe:z.boolean(),personal:z.boolean()}),'Check this in-app child drawing. safe=false for sexual, hateful, violent, or harmful content. personal=true for names, addresses, contact details or other personal information.','Check this drawing before guessing.',image);
      if(!check?.safe||check.personal){await a.from('studio_events').insert({parent_id:context.userId,child_id:kid.id,source:'doodle',decision:'unsafe',input:'[in-app drawing blocked]',reply:'Try a friendly object.'});throw new Error('Let’s draw a friendly object instead.');}
      const target=doodleTarget(state);
      const verdict=await aiObject(z.object({guesses:z.array(z.object({name:z.string().max(30),pct:z.number().min(0).max(100)})).min(1).max(3),noticed:z.array(z.string().max(40)).max(3),matches:z.boolean(),tip:z.string().max(80)}),'You are Bugley, a friendly firefly guessing a child\'s doodle. Think like a simple picture-recognizing AI. Return up to 3 short kid-safe object names you think it could be, most likely first, with confidence percentages adding to about 100. noticed: up to 3 tiny phrases (max 5 words) describing the shapes you actually see, e.g. "a big circle", "lines sticking out". matches=true only if your top guess reasonably is the target. tip: if not matching, one short friendly idea of a shape to add that would help you see the target, without naming the target; otherwise empty. Never personal names.','Target: '+target+(state.doodleTried?.length?'. Already guessed wrong (do not repeat these as your top guess unless nothing else fits): '+state.doodleTried.join(', '):''),image);if(!verdict)throw new Error('I couldn’t see that doodle right now.');
      await safe(context,kid,[...verdict.guesses.map(g=>g.name),...verdict.noticed,verdict.tip].join(' '));
      const tried:string[]=state.doodleTried??[];const norm=(x:string)=>normalizeWord(x).replace(/s$/,'');
      const hit=verdict.guesses.find(g=>norm(g.name)===norm(target));if(hit){verdict.matches=true;verdict.guesses=[hit,...verdict.guesses.filter(g=>g!==hit)];}
      else if(!verdict.matches){const fresh=verdict.guesses.filter(g=>!tried.some(t=>norm(t)===norm(g.name)));if(fresh.length)verdict.guesses=[...fresh,...verdict.guesses.filter(g=>!fresh.includes(g))];}
      const n=(state.drawGuesses??0)+1,top=verdict.guesses[0]?.name??'something';
      const doodle={guesses:verdict.guesses.map(g=>({name:g.name,pct:Math.round(g.pct)})),noticed:verdict.noticed,tip:verdict.matches?undefined:verdict.tip||undefined};
      state={...state,drawGuesses:n,drawingGuessed:verdict.matches,doodle,doodleTried:[...tried,top],feedback:verdict.matches?`It's a ${top}! I got it!`:`Hmm… is it a ${top}?`};if(verdict.matches)score+=doodlePoints(n);
    } else {
      if(!data.text)throw new Error('Pick or say an idea first.');if(state.feedback)throw new Error('Go to the next turn first.');
      await safe(context,kid,[data.text,data.second].filter(Boolean).join(' and '));
      if(r.game==='creature_lab') {
        if(!data.second)throw new Error('Pick two things!');
        const canonical=(w:string)=>STARTER_STICKERS.find(s=>s.key===normalizeWord(w)||s.synonyms.includes(normalizeWord(w)))?.key??normalizeWord(w);
        const key=comboKey(canonical(data.text),canonical(data.second));const s=await stickerFor(context,kid,key,data.make,true);
        const {error}=await a.from('bugdex').upsert({child_id:kid.id,parent_id:context.userId,sticker_key:s.key},{onConflict:'child_id,sticker_key',ignoreDuplicates:true});if(error)throw new Error('Your creature couldn’t join the Bugdex.');state={...state,stickerKey:s.key,name:s.name,power:s.power,rare:s.rare,feedback:`Meet ${s.name}!`,solved:true};score+=s.rare?3:2;
      }else if(r.game==='story_blanks') {
        if(!state.storyWorld)throw new Error('Pick your story first.');
        const next=acceptStoryWord(storyWorld(state.storyWorld,state.storyPicks),state.words,data.text);
        state={...state,...next,feedback:'Your word is in the story!',solved:true};score+=1;
      }else {const word=doodleTarget(state);const correct=normalizeWord(data.text)===word;state={...state,feedback:correct?'You guessed it!':`It was a ${word}!`,solved:correct};if(correct)score+=2;}
      state={...state,moves:state.moves+1};
    }
    const {error}=await a.from('play_sessions').update({state:JSON.parse(JSON.stringify(state)),score,version:r.version+1,busy:false}).eq('id',r.id).eq('version',r.version);if(error)throw new Error('Your move couldn’t save.');
    return {expired:false,state};
  }catch(e){await a.from('play_sessions').update({busy:false}).eq('id',r.id).eq('version',r.version);throw e;}
});
export const finishPlay=createServerFn({method:'POST'}).middleware([requireKidOrParentAuth]).inputValidator((i:unknown)=>z.object({childId:id,sessionId:id,environment}).parse(i)).handler(async({data,context})=>{
  await child(context,data.childId,data.environment);const a=await admin();const {data:r}=await a.from('play_sessions').select('id').eq('id',data.sessionId).eq('child_id',data.childId).eq('parent_id',context.userId).maybeSingle();if(!r)throw new Error('Game not found.');const {data:result,error}=await a.rpc('finish_play_session',{_session:r.id,_parent:context.userId});if(error)throw new Error('Your results couldn’t save yet.');return result as {score:number;bonus:number};
});
export const manageStickers=createServerFn({method:'POST'}).middleware([requireParentDevice]).inputValidator((i:unknown)=>z.object({action:z.enum(['list','toggle','generate','tag']),key:z.string().max(100).optional(),active:z.boolean().optional(),synonyms:z.array(z.string().trim().min(1).max(60)).max(30).optional(),childId:id.optional(),words:z.array(z.string().trim().min(1).max(60)).max(10).optional()}).parse(i)).handler(async({data,context})=>{
  const {data:ok}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(!ok)throw new Error('Admins only.');
  if(data.action==='toggle'&&data.key){const {error}=await context.supabase.from('game_stickers').update({active:data.active??false}).eq('key',data.key);if(error)throw new Error('Couldn’t save.');}
  if(data.action==='tag'&&data.key){const {error}=await context.supabase.from('game_stickers').update({synonyms:(data.synonyms??[]).map(normalizeWord)}).eq('key',data.key);if(error)throw new Error('Couldn’t save tags.');}
  if(data.action==='generate'){if(!data.childId)throw new Error('Select a family player to use glow for the batch.');const {loadChild}=await import('./studio.server');const kid=await loadChild(context.supabase,context.userId,data.childId);for(const word of data.words??[]){await safe(context,kid,word);await stickerFor(context,kid,word,true);}}
  const {data:rows,error}=await context.supabase.from('game_stickers').select('*').order('created_at',{ascending:false}).limit(2000);if(error)throw new Error('Couldn’t load stickers.');const {signPaths}=await import('./images.server');const urls=await signPaths((rows??[]).map(s=>s.image_path));return (rows??[]).map((s,i)=>({...s,url:urls[i]??''}));
});