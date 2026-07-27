export type EditorType = 'pell' | 'tentap';

export interface Note {
  id: string;
  title: string;
  content: string;
  editorType: EditorType;
  createdAt: number;
  updatedAt: number;
}
