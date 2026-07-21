import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  actions,
  RichEditor,
  RichToolbar,
} from 'react-native-pell-rich-editor';
import { getNote, saveNote } from '../data/notesStore';
import { Note } from '../data/notes';
import colors from '../theme/colors';

const HEADER_HEIGHT = 56;
const TOOLBAR_HEIGHT = 50;
const AUTOSAVE_DELAY = 800;
const SAVED_LABEL_DURATION = 1500;

type SaveState = 'idle' | 'saving' | 'saved';

function EditorScreen() {
  const navigation = useNavigation();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const richText = useRef<RichEditor>(null);
  const noteId: string = route.params?.noteId;

  const [note, setNote] = useState<Note | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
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
      setContent(loaded.content);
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
    await saveNote(updated);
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

  const handleContentChange = (html: string) => {
    contentRef.current = html;
    setContent(html);
    scheduleAutosave();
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
    <View style={styles.screen}>
      <View
        style={[
          styles.header,
          { height: HEADER_HEIGHT + insets.top, paddingTop: insets.top },
        ]}
      >
        <TouchableOpacity
          onPress={handleBack}
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.titleInput}
          value={title}
          onChangeText={handleTitleChange}
          placeholder="Title"
          placeholderTextColor={colors.textMuted}
        />
        <TouchableOpacity
          onPress={flushSave}
          style={styles.saveButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.saveText}>
            {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'Saved' : 'Save'}
          </Text>
        </TouchableOpacity>
      </View>

      <RichToolbar
        editor={richText}
        style={styles.toolbar}
        iconTint={colors.textMuted}
        selectedIconTint={colors.primary}
        disabledIconTint={colors.border}
        actions={[
          actions.setBold,
          actions.setItalic,
          actions.setUnderline,
          actions.insertBulletsList,
          actions.insertOrderedList,
          actions.undo,
          actions.redo,
        ]}
      />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + HEADER_HEIGHT + TOOLBAR_HEIGHT}
      >
        <RichEditor
          ref={richText}
          useContainer={false}
          androidLayerType="software"
          style={styles.editor}
          placeholder="Start typing your note..."
          initialContentHTML={content}
          onChange={handleContentChange}
          editorStyle={{
            backgroundColor: colors.background,
            color: colors.text,
            placeholderColor: colors.textMuted,
            caretColor: colors.primary,
          }}
        />
      </KeyboardAvoidingView>
    </View>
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
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  editor: {
    flex: 1,
  },
  toolbar: {
    height: TOOLBAR_HEIGHT,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
});

export default EditorScreen;
