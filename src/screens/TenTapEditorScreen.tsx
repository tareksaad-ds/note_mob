import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Images,
  RichText,
  Toolbar,
  ToolbarItem,
  useEditorBridge,
} from '@10play/tentap-editor';
import { getNote, saveNote } from '../data/notesStore';
import { Note } from '../data/notes';
import colors from '../theme/colors';

const HEADER_HEIGHT = 56;
const TOOLBAR_HEIGHT = 44;
const AUTOSAVE_DELAY = 800;
const SAVED_LABEL_DURATION = 1500;
const FAKE_AI_SENTENCE =
  'Now you added a new sentence using fake ai thank you hehehe';

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

// Mirrors the Pell toolbar (bold, italic, underline, lists, undo/redo) rather
// than reusing DEFAULT_TOOLBAR_ITEMS, which bundles extra buttons (link,
// headings, code, etc.) we don't want here.
const TOOLBAR_ITEMS: ToolbarItem[] = [
  {
    onPress: ({ editor }) => () => editor.toggleBold(),
    active: ({ editorState }) => editorState.isBoldActive,
    disabled: ({ editorState }) => !editorState.canToggleBold,
    image: () => Images.bold,
  },
  {
    onPress: ({ editor }) => () => editor.toggleItalic(),
    active: ({ editorState }) => editorState.isItalicActive,
    disabled: ({ editorState }) => !editorState.canToggleItalic,
    image: () => Images.italic,
  },
  {
    onPress: ({ editor }) => () => editor.toggleUnderline(),
    active: ({ editorState }) => editorState.isUnderlineActive,
    disabled: ({ editorState }) => !editorState.canToggleUnderline,
    image: () => Images.underline,
  },
  {
    onPress: ({ editor }) => () => editor.toggleBulletList(),
    active: ({ editorState }) => editorState.isBulletListActive,
    disabled: ({ editorState }) => !editorState.canToggleBulletList,
    image: () => Images.bulletList,
  },
  {
    onPress: ({ editor }) => () => editor.toggleOrderedList(),
    active: ({ editorState }) => editorState.isOrderedListActive,
    disabled: ({ editorState }) => !editorState.canToggleOrderedList,
    image: () => Images.orderedList,
  },
  {
    onPress: ({ editor }) => () => editor.undo(),
    active: () => false,
    disabled: ({ editorState }) => !editorState.canUndo,
    image: () => Images.undo,
  },
  {
    onPress: ({ editor }) => () => editor.redo(),
    active: () => false,
    disabled: ({ editorState }) => !editorState.canRedo,
    image: () => Images.redo,
  },
];

// The toolbar/header chrome always follows the app's fixed dark theme.
// Only the note content (background + text) follows the device's system
// color scheme, so notes are readable whether the device is in light or dark mode.
const NOTE_CONTENT = {
  dark: { background: colors.background, text: colors.text },
  light: { background: '#FFFFFF', text: '#1C1C1E' },
};

function getEditorTheme(isDark: boolean) {
  const content = isDark ? NOTE_CONTENT.dark : NOTE_CONTENT.light;
  return {
    toolbar: {
      toolbarBody: {
        borderTopWidth: 0,
        borderBottomWidth: 0,
        backgroundColor: colors.surface,
        height: TOOLBAR_HEIGHT,
      },
      toolbarButton: {
        backgroundColor: colors.surface,
      },
      iconWrapper: {
        borderRadius: 4,
        backgroundColor: colors.surface,
      },
      iconWrapperActive: {
        backgroundColor: colors.primaryMuted,
      },
      icon: {
        tintColor: colors.textMuted,
      },
      iconActive: {
        tintColor: colors.primary,
      },
      iconDisabled: {
        tintColor: colors.border,
      },
    },
    webview: {
      backgroundColor: content.background,
    },
    webviewContainer: {
      flex: 1,
      backgroundColor: content.background,
    },
  };
}

function getEditorCss(isDark: boolean) {
  const content = isDark ? NOTE_CONTENT.dark : NOTE_CONTENT.light;
  return `
    * {
      background-color: ${content.background};
      color: ${content.text};
    }
    a { color: ${colors.primary}; }
    blockquote {
      border-left: 3px solid ${colors.border};
      padding-left: 1rem;
    }
    .highlight-background {
      background-color: ${colors.surfaceAlt};
    }
  `;
}

type EditorBodyProps = {
  note: Note;
  onChangeTitle: (text: string) => void;
  onContentChange: (getHTML: () => Promise<string>) => void;
  title: string;
  saveState: SaveState;
  onBack: () => void;
  onSave: () => void;
  insetsTop: number;
};

function EditorBody({
  note,
  onChangeTitle,
  onContentChange,
  title,
  saveState,
  onBack,
  onSave,
  insetsTop,
}: EditorBodyProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme !== 'light';
  const editorTheme = useMemo(() => getEditorTheme(isDark), [isDark]);
  const editorCss = useMemo(() => getEditorCss(isDark), [isDark]);

  const editor = useEditorBridge({
    initialContent: note.content,
    avoidIosKeyboard: true,
    theme: editorTheme,
    onChange: () => onContentChange(editor.getHTML),
  });

  useEffect(() => {
    editor.injectCSS(editorCss);
  }, [editor, editorCss]);

  const handleInsertFakeSentence = async () => {
    const html = await editor.getHTML();
    editor.setContent(`${html}<p>${FAKE_AI_SENTENCE}</p>`);
  };

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.header,
          { height: HEADER_HEIGHT + insetsTop, paddingTop: insetsTop },
        ]}
      >
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.titleInput}
          value={title}
          onChangeText={onChangeTitle}
          placeholder="Title"
          placeholderTextColor={colors.textMuted}
        />
        <TouchableOpacity
          onPress={onSave}
          style={styles.saveButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text
            style={[
              styles.saveText,
              saveState === 'error' && styles.saveTextError,
            ]}
          >
            {saveState === 'saving'
              ? 'Saving…'
              : saveState === 'saved'
              ? 'Saved'
              : saveState === 'error'
              ? 'Retry save'
              : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.toolbarWrapper}>
        <View style={styles.toolbarFlatList}>
          <Toolbar editor={editor} items={TOOLBAR_ITEMS} hidden={false} />
        </View>
        <TouchableOpacity
          onPress={handleInsertFakeSentence}
          style={styles.aiButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.aiButtonIcon}>✨</Text>
        </TouchableOpacity>
      </View>

      {/* No outer KeyboardAvoidingView: `avoidIosKeyboard` above already makes
          RichText pad/scroll around the keyboard on both iOS and Android. A
          second layer of avoidance here would double up and shrink the
          content area, leaving a large blank strip that reads as an
          oversized toolbar. */}
      <View style={styles.container}>
        <RichText editor={editor} />
      </View>
    </View>
  );
}

function TenTapEditorScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const noteId: string = route.params?.noteId;

  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const noteRef = useRef<Note | null>(null);
  const titleRef = useRef('');
  const contentRef = useRef('');
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedLabelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    getNote(noteId).then(loaded => {
      if (!loaded) return;
      setNote(loaded);
      setTitle(loaded.title);
      noteRef.current = loaded;
      titleRef.current = loaded.title;
      contentRef.current = loaded.content;
    });
  }, [noteId]);

  useEffect(() => {
    return () => {
      mountedRef.current = false;
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
      if (savedLabelTimer.current) clearTimeout(savedLabelTimer.current);
    };
  }, []);

  const flushSave = useCallback(async () => {
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    if (!noteRef.current) return;
    const updated: Note = {
      ...noteRef.current,
      title: titleRef.current,
      content: contentRef.current,
      updatedAt: Date.now(),
    };
    noteRef.current = updated;
    if (mountedRef.current) setSaveState('saving');
    try {
      await saveNote(updated);
    } catch (error) {
      console.warn('Failed to save note', error);
      if (mountedRef.current) setSaveState('error');
      return;
    }
    if (!mountedRef.current) return;
    setSaveState('saved');
    if (savedLabelTimer.current) clearTimeout(savedLabelTimer.current);
    savedLabelTimer.current = setTimeout(() => {
      if (mountedRef.current) setSaveState('idle');
    }, SAVED_LABEL_DURATION);
  }, []);

  const scheduleAutosave = useCallback(() => {
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(flushSave, AUTOSAVE_DELAY);
  }, [flushSave]);

  const handleTitleChange = (text: string) => {
    titleRef.current = text;
    setTitle(text);
    scheduleAutosave();
  };

  const handleContentChange = (getHTML: () => Promise<string>) => {
    getHTML().then(html => {
      contentRef.current = html;
      scheduleAutosave();
    });
  };

  const handleBack = () => {
    flushSave();
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  if (!note) {
    return <View style={styles.screen} />;
  }

  return (
    <EditorBody
      note={note}
      title={title}
      saveState={saveState}
      onChangeTitle={handleTitleChange}
      onContentChange={handleContentChange}
      onBack={handleBack}
      onSave={flushSave}
      insetsTop={insets.top}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingHorizontal: 8,
    paddingTop: 0,
  },
  backButton: {
    width: 32,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 30,
    color: colors.primary,
    lineHeight: 32,
  },
  titleInput: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    paddingHorizontal: 8,
  },
  saveButton: {
    minWidth: 56,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.primary,
  },
  saveTextError: {
    color: '#FF453A',
  },
  toolbarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: TOOLBAR_HEIGHT,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    overflow: 'hidden',
  },
  toolbarFlatList: {
    flex: 1,
    height: TOOLBAR_HEIGHT,
  },
  aiButton: {
    width: 44,
    height: TOOLBAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  aiButtonIcon: {
    fontSize: 18,
  },
  container: {
    flex: 1,
    overflow: 'hidden',
  },
});

export default TenTapEditorScreen;
