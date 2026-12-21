import { beforeEach, describe, expect, it, vi } from 'vitest';
// Exercise the existing real kid middleware with synthetic auth/device/clock answers. No Cloud or provider call.
let run:(args:{data:unknown;next:(x:any)=>any})=>Promise<unknown>;
const marker={};
const attached:unknown[][]=[];
vi.mock('@tanstack/react-start',()=>({
 createMiddleware:()=>{const c:any={inputValidator:()=>c,server:(fn:any)=>{run=fn;return marker;}};return c;},
 createServerFn:()=>{let input=(v:unknown)=>v;let mw:unknown[]=[];const c:any={middleware:(m:unknown[])=>{mw=m;return c;},inputValidator:(v:any)=>{input=v;return c;},handler:()=>{attached.push(mw);return (args:any)=>input(args.data);}};return c;}
}));
vi.mock('@/lib/parent-device.functions',()=>({requireParentDevice:{parent:true}}));
vi.mock('@/lib/spend.server',()=>({spendScope:(_:unknown,f:()=>unknown)=>f()}));
let device:any=null,stale=false,time=true,claims=true,active=true,token=true,owned=true;
const db={from:()=>{const q:any={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:owned?{id:CHILD}:null})};return q;},rpc:async(fn:string)=>({data:fn==='tick_kid_time'?time:active,error:null}),auth:{getClaims:async()=>({data:claims?{claims:{sub:PARENT}}:null,error:claims?null:{bad:true}})}};
vi.mock('@/lib/kid-device.server',()=>({resolveDevice:async()=>device,cookie:()=>stale?'expired-cookie':null,admin:async()=>db}));
vi.mock('@supabase/supabase-js',()=>({createClient:()=>db}));
vi.mock('@tanstack/react-start/server',()=>({getRequest:()=>({headers:new Headers(token?{authorization:'Bearer synthetic'}:{})})}));
vi.mock('@/lib/billing.functions',()=>({familyHasAccess:async()=>true}));
const PARENT='11111111-1111-4111-8111-111111111111',CHILD='77777777-7777-4777-8777-777777777778',OTHER='77777777-7777-4777-8777-777777777779';
async function enter(){await import('@/lib/kid-device-auth');const next=vi.fn((x)=>x);const out=await run({data:{childId:CHILD},next}).catch(e=>e);return{out,next};}
beforeEach(()=>{device=null;stale=false;time=true;claims=true;active=true;token=true;owned=true;vi.stubEnv('SUPABASE_URL','http://synthetic');vi.stubEnv('SUPABASE_PUBLISHABLE_KEY','synthetic');});
describe('C1 keeps the existing account/device/time door',()=>{
 it('all child lesson handlers attach the existing restricted middleware and parent reads/writes attach the parent door',async()=>{
  const f=await import('@/lib/curriculum.functions');expect(attached).toHaveLength(8);expect(attached.filter(m=>m.includes(marker))).toHaveLength(6);expect(attached.filter(m=>(m[0] as any)?.parent)).toHaveLength(2);
  expect(()=>f.answerLesson({data:{childId:CHILD,sessionId:OTHER,activityId:OTHER,input:{kind:'choice',choice:99}}})).toThrow();
 });
 it('stops daily-time expiry before any lesson action runs',async()=>{time=false;const{out,next}=await enter();expect(out).toBeInstanceOf(Error);expect((out as Error).message).toContain('Time for a break!');expect(next).not.toHaveBeenCalled();});
 it('stops expired parent sessions before any lesson action runs',async()=>{claims=false;const{out,next}=await enter();expect((out as Error).message).toBe('Please sign in again.');expect(next).not.toHaveBeenCalled();});
 it('stops missing credentials',async()=>{token=false;const{out,next}=await enter();expect(out).toBeInstanceOf(Error);expect(next).not.toHaveBeenCalled();});
 it('stops a stale device rather than falling back to parent credentials',async()=>{stale=true;const{out,next}=await enter();expect((out as Error).message).toBe('Ask your grown-up to set up this device again.');expect(next).not.toHaveBeenCalled();});
 it('stops a different selected child on a trusted device',async()=>{device={id:'synthetic',parent_id:PARENT,child_id:OTHER,child_verified_at:'2026-12-20'};const{out,next}=await enter();expect((out as Error).message).toContain('Pick your avatar');expect(next).not.toHaveBeenCalled();});
 it('stops an unverified adult',async()=>{active=false;const{out,next}=await enter();expect((out as Error).message).toBe('A verified parent account is required.');expect(next).not.toHaveBeenCalled();});
 it('allows a valid synthetic adult through the unchanged door',async()=>{const{out,next}=await enter();expect(next).toHaveBeenCalledTimes(1);expect((out as any).context.userId).toBe(PARENT);});
});
