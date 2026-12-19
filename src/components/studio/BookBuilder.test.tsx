import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_BIBLE } from "@/lib/book";

// Genuine book screen, synthetic responses only. No account, database, drawing or Glow is reachable.
vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: unknown) => fn,
  createServerFn: () => { const c: any = { middleware: () => c, inputValidator: () => c, handler: () => vi.fn() }; return c; },
  createMiddleware: () => { const c: any = { middleware: () => c, inputValidator: () => c, server: () => c }; return c; },
}));
const load = vi.fn(), start = vi.fn(), edit = vi.fn();
vi.mock("@/lib/book.functions", () => ({ getBook: (...a: unknown[]) => load(...a), startChapter: (...a: unknown[]) => start(...a), editBook: (...a: unknown[]) => edit(...a), createBook: vi.fn(), bookFromOneShot: vi.fn() }));
vi.mock("@/lib/images.functions", () => ({ listCast: async () => [], stylesOptions: { queryKey: ["styles"], queryFn: async () => [] }, makePicture: vi.fn(), upgradePicture: vi.fn(), heroIdeaCheck: vi.fn(), makeHeroOptions: vi.fn(), saveHero: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ getStripeEnvironment: () => "sandbox" }));
vi.mock("./Sidekick", () => ({ speak: vi.fn(), useVoiceInput: () => ({ supported: false }) }));
vi.mock("@/lib/scroll", () => ({ useScrollTopOn: vi.fn() }));
vi.mock("./Makers", () => ({ StylePicker: () => null }));
vi.mock("./ComicMaker", () => ({ PageGrid: () => null }));
import { BookBuilder } from "./BookBuilder";

const bookId = "11111111-1111-4111-8111-111111111111", chapterId = "22222222-2222-4222-8222-222222222222", childId = "33333333-3333-4333-8333-333333333333";
const fakeBook = { id: bookId, title: "The Windy Hill", updatedAt: "t1", childId, data: { format: "story", genre: "Adventure", styleKey: "cartoon", characterIds: [], bible: EMPTY_BIBLE, absorbed: [], chapterIds: [], author: "Ada", authorStatus: "approved", dedication: "", cover: null }, urls: {}, chapters: [], castNames: {} };
afterEach(cleanup);
beforeEach(() => { load.mockReset().mockResolvedValue(structuredClone(fakeBook)); start.mockReset().mockResolvedValue({ chapterId, kind: "story", recap: 'Last time, you finished "The Windy Hill". What happens next?' }); edit.mockReset(); });
function show(age: number) {
  const opened = vi.fn();
  const child = { id: childId, nickname: "Ada", age_band: age === 6 ? "sprouts" : age === 8 ? "explorers" : "builders", bugley_stage: "scout" };
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><BookBuilder child={child as never} chat={{ say: vi.fn() } as never} bookId={bookId} onBook={vi.fn()} onOpenChapter={opened} /></QueryClientProvider>);
  return opened;
}
describe.each([6, 8, 11])("book entry at age %i while microphones are off", (age) => {
  it("keeps the title typing box open and never offers a button that hides it", async () => {
    show(age);
    const box = await screen.findByRole("textbox", { name: "Chapter title" });
    expect(screen.queryByRole("button", { name: "Type chapter title" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Say chapter title" })).toBeNull();
    fireEvent.change(box, { target: { value: "The Big Storm" } });
    expect(box).toHaveValue("The Big Storm");
    expect(start).not.toHaveBeenCalled(); expect(edit).not.toHaveBeenCalled();
  });
  it("opens the new linked chapter with the existing recap, only after the child chooses Start", async () => {
    const opened = show(age);
    fireEvent.change(await screen.findByRole("textbox", { name: "Chapter title" }), { target: { value: "The Big Storm" } });
    fireEvent.click(screen.getByRole("button", { name: "Start chapter" }));
    await waitFor(() => expect(opened).toHaveBeenCalledWith("story", chapterId, 'Last time, you finished "The Windy Hill". What happens next?'));
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith({ data: { childId, bookId, title: "The Big Storm", newCharacterIds: [], environment: "sandbox" } });
    expect(edit).not.toHaveBeenCalled();
  });
});
