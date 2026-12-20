import { cleanup, fireEvent, render, screen, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PlayStudio } from './PlayStudio';

const calls=vi.hoisted(()=>({move:vi.fn(),start:vi.fn(),finish:vi.fn()}));
vi.mock('@/lib/stripe',()=>({getStripeEnvironment:()=> 'sandbox'}));
vi.mock('@/lib/play.functions',()=>({getPlayHome:vi.fn(async()=>({stickers:[],badges:[],dex:[],rounds:[],players:[]})),startPlay:calls.start,playMove:calls.move,finishPlay:calls.finish}));
vi.mock('@/lib/play-extra.functions',()=>({getDashShelf:vi.fn(async()=>({heroes:[],remixes:[]}))}));
vi.mock('@/components/studio/Sidekick',()=>({speak:vi.fn(),useVoiceInput:()=>({supported:false})}));
vi.mock('./ExtraRound',()=>({ExtraRound:()=>null}));
vi.mock('./DoodleCanvas',()=>({DoodleCanvas:({onChange}:{onChange:(s:unknown[])=>void})=><button onClick={()=>onChange([{color:0,points:[[0.2,0.2],[0.4,0.4]]}])}>Draw test line</button>}));

describe('Doodle guessing control',()=>{
 afterEach(()=>{cleanup();vi.useRealTimers();vi.clearAllMocks();});
 it('waits for the child to request a guess, then sends their strokes',async()=>{
  const state={turn:0,moves:0,words:[]};
  calls.start.mockResolvedValue({id:'round',endsAt:new Date(Date.now()+240000).toISOString(),state});
  calls.move.mockResolvedValue({expired:false,state:{...state,drawGuesses:1,drawingGuessed:true,feedback:"It's a sun! I got it!",doodle:{guesses:[{name:'sun',pct:80}],noticed:['a circle']}}});
  const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const child={id:'child',nickname:'Player',age_band:'explorers',bugley_stage:'scout'};
  render(<QueryClientProvider client={qc}><PlayStudio child={child as any} family={[child as any]} start="doodle_duel"/></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button',{name:'Let’s play!'}));
  await screen.findByRole('button',{name:'Draw test line'});
  expect(screen.getByRole('button',{name:'Guess my doodle!'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Draw test line'}));
  vi.useFakeTimers();
  await act(async()=>{vi.advanceTimersByTime(16000);});
  expect(calls.move).not.toHaveBeenCalled();
  await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Guess my doodle!'}));});
  expect(calls.move).toHaveBeenCalledTimes(1);
  expect(calls.move.mock.calls[0]?.[0].data.strokes).toEqual([{color:0,points:[[0.2,0.2],[0.4,0.4]]}]);
  expect(screen.getByText('I got it!',{exact:false})).toBeInTheDocument();
 });
});

describe('Doodle words come from the round',()=>{
 afterEach(()=>{cleanup();vi.clearAllMocks();});
 it('shows the word the server saved for this turn and says a real AI is looking',async()=>{
  const state={turn:1,moves:0,words:[],doodleWords:['owl','umbrella','tent']};
  calls.start.mockResolvedValue({id:'round',endsAt:new Date(Date.now()+240000).toISOString(),state});
  const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const child={id:'child',nickname:'Player',age_band:'explorers',bugley_stage:'scout'};
  render(<QueryClientProvider client={qc}><PlayStudio child={child as any} family={[child as any]} start="doodle_duel"/></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button',{name:'Let’s play!'}));
  expect(await screen.findByText('Draw: umbrella')).toBeInTheDocument();
  expect(screen.getByText('Draw this: umbrella!')).toBeInTheDocument();
  expect(screen.getByText(/picture 2 of 3/)).toBeInTheDocument();
  expect(screen.getByText(/a real AI helper looks at your drawing/)).toBeInTheDocument();
  expect(calls.start.mock.calls[0]?.[0].data).toEqual({childId:'child',game:'doodle_duel',environment:'sandbox',dash:undefined,heroId:undefined,remixId:undefined});
 });
});

describe('Replay and exit',()=>{
 afterEach(()=>{cleanup();vi.clearAllMocks();});
 it('offers Play again on the same game and All games to exit',async()=>{
  const state={turn:0,moves:0,words:[]};
  calls.start.mockResolvedValue({id:'round',endsAt:new Date(Date.now()+240000).toISOString(),state});
  calls.finish.mockResolvedValue({score:2,bonus:0});
  const onExit=vi.fn();
  const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const child={id:'child',nickname:'Player',age_band:'explorers',bugley_stage:'scout'};
  render(<QueryClientProvider client={qc}><PlayStudio child={child as any} family={[child as any]} start="doodle_duel" onExit={onExit}/></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button',{name:'Let’s play!'}));
  await screen.findByRole('button',{name:'Finish round'});
  fireEvent.click(screen.getByRole('button',{name:'Finish round'}));
  await screen.findByText('That was awesome!');
  expect(screen.getByRole('button',{name:'Play again'})).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'All games'})).toBeInTheDocument();
  // The one game that uses real AI says so on its finish screen.
  expect(screen.getByText('Real AI')).toBeInTheDocument();expect(screen.queryByText('Pretend AI')).toBeNull();
  fireEvent.click(screen.getByRole('button',{name:'Play again'}));
  expect(await screen.findByRole('button',{name:'Let’s play!'})).toBeInTheDocument();
  expect(onExit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button',{name:'All games'}));
  expect(onExit).toHaveBeenCalledTimes(1);
 });
});