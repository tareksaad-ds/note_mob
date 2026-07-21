# Plan: Multi-Note Editor App

## Goal
Turn the current single hardcoded-note prototype into a real notes app: a **Notes list** (like Apple Notes / Word's recent-files list) where users can create, open, edit, search, sort, and delete notes, with the existing rich-text editor (`react-native-pell-rich-editor`) used to edit each note's content. Notes persist on-device across app restarts.

## Decisions (confirmed with user)
- **Storage:** `@react-native-async-storage/async-storage`, notes serialized as JSON.
- **Navigation:** The current "Editor" tab is replaced by a "Notes" tab that shows the list; tapping a note pushes the Editor screen via a native-stack navigator nested in that tab. Home/About/Profile tabs are untouched.
- **Features in scope:** create note, delete note, autosave (debounced) + manual save button, search bar, sort by last-modified.
- **Title:** separate editable title field at the top of the editor, stored apart from the rich-text HTML body.

## Data model
```ts
// src/data/notes.ts
export interface Note {
  id: string;          // uuid
  title: string;
  content: string;      // HTML from the rich text editor
  createdAt: number;    // epoch ms
  updatedAt: number;    // epoch ms
}
```
- Storage key: single AsyncStorage entry `"notes"` holding `Note[]` as JSON (simplest given expected note counts; avoids per-key fan-out and lets us do one read/write per screen).
- `src/data/note.json` and the old `note.ts` default-note module are removed; the JSON's current sample content is seeded as the first note the first time the app runs (so existing content isn't lost).

## New/changed files

### 1. `src/data/notesStore.ts` (new)
A small repository module wrapping AsyncStorage:
- `getNotes(): Promise<Note[]>`
- `getNote(id): Promise<Note | undefined>`
- `saveNote(note: Note): Promise<void>` (upsert by id)
- `deleteNote(id): Promise<void>`
- `createNote(): Promise<Note>` (id via `react-native-uuid` or a small local id generator, empty title/content, timestamps set to now)
- One-time seed: if storage is empty, seed with the current `note.json` sample content as the first note.

Kept intentionally thin — no context/provider layer, since screens will call it directly and refresh on focus (see below). If note counts or update frequency grow, revisit with a Context + reducer, but that's not needed at this scope.

### 2. `src/screens/NotesListScreen.tsx` (new, replaces Editor tab entry point)
- Fetches notes on mount and on screen focus (`useFocusEffect`) so edits made in the Editor screen are reflected when navigating back.
- Search bar (`TextInput`) filtering by title + plain-text content match, debounced.
- Sort control (toggle or fixed default): sort by `updatedAt` descending.
- `FlatList` of note cards: title, last-modified date, content preview (strip HTML tags for the preview snippet).
- Swipe-to-delete or long-press → confirm delete (uses `deleteNote`).
- Floating action button ("+") to create a new note → `createNote()` then navigate to `Editor` with the new note's id.
- Empty state when no notes exist / no search results.

### 3. `src/screens/EditorScreen.tsx` (rewritten)
- Now receives `noteId` via route params instead of importing the static `note` module.
- Loads the note on mount via `getNote(noteId)`.
- Separate `TextInput` for the title, rendered above the `RichEditor`.
- Autosave: debounce (~800ms) on title/content change → `saveNote()` updates `updatedAt`.
- Manual "Save" button in the header (next to back button) for an explicit save that also shows brief save-state feedback (e.g. "Saved" / "Saving…").
- Back navigation triggers a final flush-save if a debounce is pending, so no edits are lost.

### 4. `App.tsx` (updated)
- Replace the `Editor` tab's direct `component={EditorScreen}` with a nested native-stack navigator (`NotesStack`) whose screens are `NotesList` and `Editor`.
- Tab label changes from "Editor" to "Notes".
- Stack header hidden on `NotesList` (custom header if needed) and `Editor` keeps its existing custom header bar.

### 5. `src/data/note.ts`, `src/data/note.json` (removed)
Superseded by `notesStore.ts` + seed logic.

## New dependencies
- `@react-native-async-storage/async-storage`
- A UUID/id generator — prefer a tiny inline generator (e.g. timestamp + random) to avoid pulling in `react-native-uuid` and its native/crypto shims, unless the user wants proper UUIDs.

## Navigation shape (after change)
```
Tab.Navigator
 ├─ Notes (stack)
 │   ├─ NotesList  (headerShown: false, custom in-screen header)
 │   └─ Editor     (headerShown: false, custom in-screen header — existing)
 ├─ Home
 ├─ About
 └─ Profile
```

## Work sequence
1. Add `async-storage` dependency; pod-install for iOS.
2. Add `Note` type + `notesStore.ts` with seed-from-`note.json` logic, then delete `note.json`/`note.ts` once seeding is verified.
3. Build `NotesListScreen` (list, search, sort, create, delete) against the store.
4. Rewrite `EditorScreen` to take `noteId`, add title field, autosave + manual save, flush-on-back.
5. Wire up nested stack in `App.tsx`, rename tab to "Notes".
6. Manual test pass: create note → edit title/content → back to list → reopen → confirm persisted; delete note; search; force-quit app and relaunch to confirm AsyncStorage persistence.

## Open items / things to revisit later (explicitly out of scope now)
- No folders/tags/pinning.
- No rich formatting beyond what `react-native-pell-rich-editor`'s toolbar already exposes.
- No cloud sync/export — purely local AsyncStorage.
- No undo-delete/trash — deletion is immediate (can add a confirm dialog, but no soft-delete).
