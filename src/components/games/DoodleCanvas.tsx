import { useEffect, useId, useRef, useState } from 'react';
import { Eraser, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Stroke } from '@/lib/play';
import { cn } from '@/lib/utils';
/** With a saveKey the unfinished drawing is kept on this device for this tab only, so a reload does not wipe the board. It is never sent anywhere from here. */
export function DoodleCanvas({onChange:report,disabled,saveKey}:{onChange:(s:Stroke[])=>void;disabled:boolean;saveKey?:string|undefined}) {
  const canvas=useRef<HTMLCanvasElement>(null), drawing=useRef(false), strokes=useRef<Stroke[]>([]);
  const [color,setColor]=useState(0), [cursor,setCursor]=useState<[number,number]>([.5,.5]), [keyboard,setKeyboard]=useState(false), [inking,setInking]=useState(false);
  const keyboardInk=useRef(false), helpId=useId();
  const onChange=(list:Stroke[])=>{report(list);if(saveKey){try{if(list.length)sessionStorage.setItem(saveKey,JSON.stringify(list));else sessionStorage.removeItem(saveKey);}catch{/* storage unavailable: the drawing still works */}}};
  const emit=()=>onChange(strokes.current.map(s=>({...s,points:[...s.points]})));
  const stopInk=()=>{if(keyboardInk.current){keyboardInk.current=false;setInking(false);emit();}};
  const finishStroke=()=>{if(!drawing.current)return;drawing.current=false;onChange(strokes.current.map(s=>({...s,points:[...s.points]})));};
  const render=()=>{const c=canvas.current,ctx=c?.getContext('2d');if(!c||!ctx)return;ctx.clearRect(0,0,c.width,c.height);const colors=['--foreground','--play-coral','--sky','--primary'];for(const s of strokes.current){ctx.strokeStyle=getComputedStyle(c).getPropertyValue(colors[s.color]??'--foreground');ctx.lineWidth=6;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();s.points.forEach(([x,y],i)=>i?ctx.lineTo(x*c.width,y*c.height):ctx.moveTo(x*c.width,y*c.height));ctx.stroke();}};
  useEffect(()=>{if(saveKey){try{const saved:unknown=JSON.parse(sessionStorage.getItem(saveKey)??'[]');if(Array.isArray(saved)){const list=saved.filter((s):s is Stroke=>!!s&&typeof s==='object'&&Number.isInteger((s as Stroke).color)&&(s as Stroke).color>=0&&(s as Stroke).color<=3&&Array.isArray((s as Stroke).points)&&(s as Stroke).points.length<=1000&&(s as Stroke).points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>typeof n==='number'&&n>=0&&n<=1))).slice(0,80);if(list.length){strokes.current=list.map(s=>({color:s.color,points:s.points.map(([x,y])=>[x,y] as [number,number])}));report(strokes.current.map(s=>({...s,points:[...s.points]})));}}}catch{/* unreadable: start with an empty board */}}render();},[]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="space-y-3"><div className="relative mx-auto max-w-lg"><canvas ref={canvas} width={512} height={512} aria-label="Doodle drawing canvas" aria-describedby={helpId} aria-disabled={disabled} tabIndex={0} className="mx-auto block aspect-square w-full max-w-lg touch-none rounded-lg border-2 border-border bg-card"
    onPointerDown={e=>{stopInk();setKeyboard(false);if(disabled||strokes.current.length>=80)return;const r=e.currentTarget.getBoundingClientRect();strokes.current.push({color,points:[[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height]]});drawing.current=true;e.currentTarget.setPointerCapture(e.pointerId);}}
    onPointerMove={e=>{if(!drawing.current)return;const r=e.currentTarget.getBoundingClientRect(),s=strokes.current.at(-1);if(!s||s.points.length>=1000)return;s.points.push([Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))]);render();}}
    onPointerUp={finishStroke} onPointerCancel={finishStroke} onLostPointerCapture={finishStroke}
    onBlur={()=>{stopInk();setKeyboard(false);}}
    onKeyDown={e=>{
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','Escape'].includes(e.key))return;
      e.preventDefault();if(disabled)return;setKeyboard(true);
      if(e.key==='Escape'){stopInk();return;}
      if(e.key===' '){if(e.repeat)return;if(keyboardInk.current){stopInk();}else if(strokes.current.length<80){strokes.current.push({color,points:[[...cursor]]});keyboardInk.current=true;setInking(true);}return;}
      const next:[number,number]=[Math.max(0,Math.min(1,cursor[0]+(e.key==='ArrowRight'?.025:e.key==='ArrowLeft'?-.025:0))),Math.max(0,Math.min(1,cursor[1]+(e.key==='ArrowDown'?.025:e.key==='ArrowUp'?-.025:0)))];
      setCursor(next);if(keyboardInk.current){const s=strokes.current.at(-1);if(s&&s.points.length<1000){s.points.push(next);render();emit();}}
    }} />
    {keyboard&&<span className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-card/70" style={{left:`${cursor[0]*100}%`,top:`${cursor[1]*100}%`}} aria-hidden/>}</div>
    <p id={helpId} className="text-center text-sm text-muted-foreground">Finger or mouse: draw on the board. Keyboard: focus the board, use arrows to move, Space to start or stop a line, Escape to lift the crayon.{keyboard&&<span role="status" className="block font-bold">{inking?'Crayon drawing':'Crayon lifted'}</span>}</p>
    <div className="flex flex-wrap justify-center gap-2">{['bg-foreground','bg-play-coral','bg-sky','bg-primary'].map((c,i)=><Button key={c} size="icon" variant="outline" aria-label={['Ink crayon','Pink crayon','Blue crayon','Yellow crayon'][i]} aria-pressed={color===i} disabled={disabled} onClick={()=>setColor(i)} className={cn('rounded-full',color===i&&'ring-2 ring-ring')}><span className={cn('size-6 rounded-full',c)}/></Button>)}<Button variant="ghost" size="icon" aria-label="Undo last stroke" disabled={disabled} onClick={()=>{strokes.current.pop();render();onChange([...strokes.current]);}}><Undo2/></Button><Button variant="ghost" size="icon" aria-label="Clear drawing" disabled={disabled} onClick={()=>{strokes.current=[];render();onChange([]);}}><Eraser/></Button></div></div>;
}