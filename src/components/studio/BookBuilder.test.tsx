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
let castList: unknown[] = [];
vi.mock("@/lib/book.functions", () => ({ getBook: (...a: unknown[]) => load(...a), startChapter: (...a: unknown[]) => start(...a), editBook: (...a: unknown[]) => edit(...a), createBook: vi.fn(), bookFromOneShot: vi.fn() }));
vi.mock("@/lib/images.functions", () => ({ listCast: async () => castList, stylesOptions: { queryKey: ["styles"], queryFn: async () => [] }, makePicture: vi.fn(), upgradePicture: vi.fn(), heroIdeaCheck: vi.fn(), makeHeroOptions: vi.fn(), saveHero: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ getStripeEnvironment: () => "sandbox" }));
vi.mock("./Sidekick", () => ({ speak: vi.fn(), useVoiceInput: () => ({ supported: false }) }));
vi.mock("@/lib/scroll", () => ({ useScrollTopOn: vi.fn() }));
vi.mock("./Makers", () => ({ StylePicker: () => null }));
vi.mock("./ComicMaker", () => ({ PageGrid: () => null }));
import { BookBuilder } from "./BookBuilder";

const bookId = "11111111-1111-4111-8111-111111111111", chapterId = "22222222-2222-4222-8222-222222222222", childId = "33333333-3333-4333-8333-333333333333";
const fakeBook = { id: bookId, title: "The Windy Hill", updatedAt: "t1", childId, data: { format: "story", genre: "Adventure", styleKey: "cartoon", characterIds: [], bible: EMPTY_BIBLE, absorbed: [], chapterIds: [], author: "Ada", authorStatus: "approved", dedication: "", cover: null }, urls: {}, chapters: [], castNames: {} };
afterEach(cleanup);
beforeEach(() => { castList = []; load.mockReset().mockResolvedValue(structuredClone(fakeBook)); start.mockReset().mockResolvedValue({ chapterId, kind: "story", recap: 'Last time, you finished "The Windy Hill". What happens next?' }); edit.mockReset(); });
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
    // No length is sent for a book that stays in the older editor; one request id travels with the request.
    expect(start).toHaveBeenCalledWith({ data: { childId, bookId, title: "The Big Storm", newCharacterIds: [], chapterId: expect.stringMatching(/^[0-9a-f-]{36}$/), environment: "sandbox" } });
    expect(document.querySelector("[data-chapter-length]")).toBeNull();
    expect(edit).not.toHaveBeenCalled();
  });
});

/** Books whose characters are approved in the book's look: the next chapter opens in Create, with a length choice. */
const heroId = "55555555-5555-4555-8555-555555555555", otherLook = "55555555-5555-4555-8555-555555555556";
const hero = { id: heroId, title: "Pip", styleKey: "cartoon", url: "", details: { dna: "small orange fox", refs: ["a.png"] } };
function createBookOf(format: "comic" | "story") {
  castList = [hero, { id: otherLook, title: "Moss", styleKey: "crayon", url: "", details: { dna: "frog", refs: ["b.png"] } }];
  load.mockResolvedValue({ ...structuredClone(fakeBook), data: { ...fakeBook.data, format, characterIds: [heroId] }, castNames: { [heroId]: "Pip" } });
  start.mockResolvedValue({ chapterId, kind: format, recap: "Last time, Pip found a map. What happens next?", create: true });
}
describe.each([[6, 2], [8, 4], [11, 4]])("next comic issue in Create at age %i", (age, usual) => {
  it(`starts at the usual ${usual} panels for that age, lets the child choose, and sends one request`, async () => {
    createBookOf("comic");
    const opened = show(age);
    fireEvent.change(await screen.findByRole("textbox", { name: "Chapter title" }), { target: { value: "The Glowing Cave" } });
    await waitFor(() => expect(document.querySelector("[data-chapter-length]")).not.toBeNull());
    const pressed = () => [...document.querySelectorAll("[data-chapter-length] [aria-pressed='true']")].map((b) => b.textContent);
    if (age === 6) {
      expect(pressed()).toEqual(["Short · 2 panels"]);
      expect(screen.getByRole("button", { name: "Medium · 4 panels" })).toBeTruthy(); expect(screen.getByRole("button", { name: "Long · 6 panels" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "More lengths" }));
      expect(screen.getByRole("button", { name: "12 panels" })).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "6 panels" }));
    } else {
      expect(pressed()).toEqual([String(usual)]);
      fireEvent.click(screen.getByRole("button", { name: "6 panels" }));
    }
    // A character in a different look is never offered to a Create book.
    expect(screen.queryByText("New characters joining the cast?")).toBeNull(); expect(screen.queryByText("Moss")).toBeNull();
    const go = screen.getByRole("button", { name: "Start chapter" });
    fireEvent.click(go); fireEvent.click(go);
    await waitFor(() => expect(opened).toHaveBeenCalledWith("comic", chapterId, "Last time, Pip found a map. What happens next?"));
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0]![0].data).toMatchObject({ bookId, title: "The Glowing Cave", newCharacterIds: [], count: 6, environment: "sandbox" });
    expect(edit).not.toHaveBeenCalled();
  });
  it("a failed start keeps the same request id for the retry, so a second chapter can't be made", async () => {
    createBookOf("comic");
    start.mockReset().mockRejectedValueOnce(new Error("Your book changed in another window. Reopen it before saving again.")).mockResolvedValue({ chapterId, kind: "comic", recap: "Last time…", create: true });
    const opened = show(age);
    fireEvent.change(await screen.findByRole("textbox", { name: "Chapter title" }), { target: { value: "The Glowing Cave" } });
    await waitFor(() => expect(document.querySelector("[data-chapter-length]")).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Start chapter" }));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Start chapter" })).not.toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Start chapter" }));
    await waitFor(() => expect(opened).toHaveBeenCalled());
    expect(start).toHaveBeenCalledTimes(2);
    expect(start.mock.calls[1]![0].data.chapterId).toBe(start.mock.calls[0]![0].data.chapterId);
    expect(start.mock.calls[1]![0].data.count).toBe(usual);
  });
});
describe.each([6, 8, 11])("next story chapter in Create at age %i", (age) => {
  it("starts at 5 pages and offers 5 to 12", async () => {
    createBookOf("story");
    show(age);
    fireEvent.change(await screen.findByRole("textbox", { name: "Chapter title" }), { target: { value: "The Storm" } });
    await waitFor(() => expect(document.querySelector("[data-chapter-length]")).not.toBeNull());
    expect([...document.querySelectorAll("[data-chapter-length] button")].map((b) => b.textContent)).toEqual(["5", "6", "8", "10", "12"]);
    expect(document.querySelector("[data-chapter-length] [aria-pressed='true']")?.textContent).toBe("5");
    fireEvent.click(screen.getByRole("button", { name: "8 pages" }));
    fireEvent.click(screen.getByRole("button", { name: "Start chapter" }));
    await waitFor(() => expect(start).toHaveBeenCalledTimes(1));
    expect(start.mock.calls[0]![0].data).toMatchObject({ title: "The Storm", count: 8 });
  });
});
