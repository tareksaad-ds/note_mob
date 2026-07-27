import AsyncStorage from '@react-native-async-storage/async-storage';
import { EditorType, Note } from './notes';

const STORAGE_KEY = 'notes';

const SEED_NOTE_CONTENT =
  '<h1>Getting Started</h1><p>This is a <strong>dummy note</strong> used to preview the editor. Feel free to edit, format, and play around with it.</p><div><p>Here are a few things you can try:</p><ul><li>Make text <strong>bold</strong> or <em>italic</em></li><li>Create bullet lists like this one</li><li>Or switch to a numbered list</li></ul></div><h1>Meeting Notes</h1><p>Quick summary of today\'s sync:</p><ol><li>Reviewed the editor toolbar</li><li>Discussed dark and orange theme</li><li>Agreed on next steps</li></ol><h1>Sample Table</h1><table border="1"><tr><th>Task</th><th>Status</th></tr><tr><td>Set up editor</td><td>Done</td></tr><tr><td>Add toolbar</td><td>Done</td></tr><tr><td>Persist notes</td><td>Pending</td></tr></table><p>That\'s it for now — happy note taking!</p>';

function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

async function readAll(): Promise<Note[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    const now = Date.now();
    const seeded: Note[] = [
      {
        id: generateId(),
        title: 'My First Note',
        content: SEED_NOTE_CONTENT,
        editorType: 'pell',
        createdAt: now,
        updatedAt: now,
      },
    ];
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }
  // Notes saved before the editor picker existed don't have `editorType` yet.
  const parsed = JSON.parse(raw) as Array<Omit<Note, 'editorType'> & { editorType?: EditorType }>;
  return parsed.map(note => ({
    ...note,
    editorType: note.editorType ?? 'pell',
  }));
}

async function writeAll(notes: Note[]): Promise<void> {
  const payload = JSON.stringify(notes);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, payload);
  } catch {
    // The native write can fail transiently (e.g. the app is backgrounded
    // mid-write); one retry clears this in practice without bothering the user.
    await AsyncStorage.setItem(STORAGE_KEY, payload);
  }
}

export async function getNotes(): Promise<Note[]> {
  return readAll();
}

export async function getNote(id: string): Promise<Note | undefined> {
  const notes = await readAll();
  return notes.find(n => n.id === id);
}

export async function saveNote(note: Note): Promise<void> {
  const notes = await readAll();
  const index = notes.findIndex(n => n.id === note.id);
  if (index === -1) {
    notes.push(note);
  } else {
    notes[index] = note;
  }
  await writeAll(notes);
}

export async function deleteNote(id: string): Promise<void> {
  const notes = await readAll();
  await writeAll(notes.filter(n => n.id !== id));
}

export async function createNote(editorType: EditorType = 'pell'): Promise<Note> {
  const now = Date.now();
  const note: Note = {
    id: generateId(),
    title: '',
    content: '',
    editorType,
    createdAt: now,
    updatedAt: now,
  };
  const notes = await readAll();
  notes.push(note);
  await writeAll(notes);
  return note;
}
