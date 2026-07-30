import {
  BottomSheetFooter,
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetTextInput,
  BottomSheetView,
  type BottomSheetFooterProps,
  type BottomSheetScrollViewMethods,
} from '@gorhom/bottom-sheet';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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
import ColorPicker, {
  Panel1,
  HueSlider,
  Preview,
} from 'reanimated-color-picker';
import type { ColorFormatsObject } from 'reanimated-color-picker';
import ImagePicker from 'react-native-image-crop-picker';
import { getNote, saveNote } from '../data/notesStore';
import { Note } from '../data/notes';
import colors from '../theme/colors';

const HEADER_HEIGHT = 56;
const TOOLBAR_HEIGHT = 50;
const AUTOSAVE_DELAY = 800;
const SAVED_LABEL_DURATION = 1500;
const FAKE_AI_SENTENCE =
  'Now you added a new sentence using fake ai thank you hehehe';
const MAX_TABLE_SIZE = 20;
const CHAT_SNAP_POINTS = ['60%', '90%'];
const FAKE_BOT_REPLIES = [
  "That's a great point! (I'm just a fake bot for now)",
  "Noted! Let me know if you need anything else — still fake, though.",
  "Interesting! I'll pretend to think about that.",
  'Got it — added to my imaginary knowledge base.',
];

const HEADING_OPTIONS: { label: string; shortLabel: string; action: string }[] = [
  { label: 'Paragraph', shortLabel: 'P', action: actions.setParagraph },
  { label: 'Heading 1', shortLabel: 'H1', action: actions.heading1 },
  { label: 'Heading 2', shortLabel: 'H2', action: actions.heading2 },
  { label: 'Heading 3', shortLabel: 'H3', action: actions.heading3 },
];

const HEADING_SHORT_LABELS: Record<string, string> = HEADING_OPTIONS.reduce(
  (map, option) => ({ ...map, [option.action]: option.shortLabel }),
  {},
);

type ImageOrientation = 'portrait' | 'landscape';

const IMAGE_DIMENSIONS: Record<ImageOrientation, { width: number; height: number }> = {
  portrait: { width: 1080, height: 1920 },
  landscape: { width: 1920, height: 1080 },
};

type SaveState = 'idle' | 'saving' | 'saved' | 'error';
type ChatMessage = { id: string; text: string; sender: 'user' | 'bot' };

const STICKY_TEXT_COLOR_TAGS =
  "'LI','P','DIV','TD','TH','TR','TABLE','UL','OL','BLOCKQUOTE','H1','H2','H3'";

// Keeps a "current typing color" alive across new paragraphs, list items and
// table cells by coloring the container element itself (not just the typed
// span), so anything typed inside it inherits the color until it's changed.
const STICKY_TEXT_COLOR_INIT_SCRIPT = `
(function () {
  if (window.__ntStickyInit) return true;
  window.__ntStickyInit = true;
  window.__ntStickyColor = null;
  document.execCommand('styleWithCSS', false, true);

  var paintableTags = [${STICKY_TEXT_COLOR_TAGS}];

  function paint(el) {
    if (!window.__ntStickyColor || el.nodeType !== 1) return;
    if (paintableTags.indexOf(el.tagName) !== -1) {
      el.style.color = window.__ntStickyColor;
    }
  }

  var root = document.getElementById('editor');
  if (root) {
    var observer = new MutationObserver(function (mutations) {
      if (!window.__ntStickyColor) return;
      mutations.forEach(function (mutation) {
        mutation.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          paint(node);
          var descendants = node.querySelectorAll
            ? node.querySelectorAll(paintableTags.join(','))
            : [];
          for (var i = 0; i < descendants.length; i++) paint(descendants[i]);
        });
      });
    });
    observer.observe(root, { childList: true, subtree: true });
  }

  window.__ntSetStickyColor = function (color) {
    window.__ntStickyColor = color;
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('foreColor', false, color);

    var selection = window.getSelection();
    if (selection && selection.rangeCount > 0) {
      var node = selection.getRangeAt(0).startContainer;
      var el = node.nodeType === 1 ? node : node.parentElement;
      while (el && el !== root && el !== document.body) {
        if (paintableTags.indexOf(el.tagName) !== -1) {
          el.style.color = color;
          break;
        }
        el = el.parentElement;
      }
    }
  };
  true;
})();
`;

function buildSetStickyColorScript(color: string): string {
  return `window.__ntSetStickyColor && window.__ntSetStickyColor(${JSON.stringify(
    color,
  )}); true;`;
}

function buildTableHtml(rows: number, columns: number): string {
  const cell = '<td>&nbsp;</td>';
  const row = `<tr>${cell.repeat(columns)}</tr>`;
  return `<table border="1"><tbody>${row.repeat(rows)}</tbody></table><p></p>`;
}

function generateMessageId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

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
  const [tablePopupVisible, setTablePopupVisible] = useState(false);
  const [tableRows, setTableRows] = useState('2');
  const [tableColumns, setTableColumns] = useState('2');
  const [headingMenuVisible, setHeadingMenuVisible] = useState(false);
  const [headingLabel, setHeadingLabel] = useState('P');
  const [colorPickerVisible, setColorPickerVisible] = useState(false);
  const [selectedColor, setSelectedColor] = useState(colors.text);
  const [imageOrientationVisible, setImageOrientationVisible] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      text: "Hi! I'm a fake bot for now — ask me anything (I won't really understand).",
      sender: 'bot',
    },
  ]);
  const [chatInput, setChatInput] = useState('');

  const noteRef = useRef<Note | null>(null);
  const titleRef = useRef('');
  const contentRef = useRef('');
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedLabelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  const chatSheetRef = useRef<BottomSheetModal>(null);
  const chatScrollRef = useRef<BottomSheetScrollViewMethods>(null);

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

  useEffect(() => {
    chatScrollRef.current?.scrollToEnd({ animated: true });
  }, [chatMessages]);

  useEffect(() => {
    richText.current?.registerToolbar((items: (string | { type: string })[]) => {
      const names = items.map(item => (typeof item === 'string' ? item : item.type));
      const active = names.find(name => HEADING_SHORT_LABELS[name]);
      setHeadingLabel(active ? HEADING_SHORT_LABELS[active] : 'P');
    });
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

  const handleInsertFakeSentence = () => {
    richText.current?.insertHTML(`<p>${FAKE_AI_SENTENCE}</p>`);
  };

  const handleCreateTable = () => {
    const rows = Math.min(Math.max(parseInt(tableRows, 10) || 1, 1), MAX_TABLE_SIZE);
    const columns = Math.min(Math.max(parseInt(tableColumns, 10) || 1, 1), MAX_TABLE_SIZE);
    richText.current?.insertHTML(buildTableHtml(rows, columns));
    setTablePopupVisible(false);
  };

  const handleSelectHeading = (action: string) => {
    richText.current?.sendAction(action, 'result');
    setHeadingLabel(HEADING_SHORT_LABELS[action] ?? 'P');
    setHeadingMenuVisible(false);
  };


  const handleColorPickerComplete = (result: ColorFormatsObject) => {
    setSelectedColor(result.hex);
  };

  const handleEditorReady = useCallback(() => {
    richText.current?.injectJavascript(STICKY_TEXT_COLOR_INIT_SCRIPT);
  }, []);

  const handleApplyTextColor = () => {
    richText.current?.injectJavascript(buildSetStickyColorScript(selectedColor));
    setColorPickerVisible(false);
  };

  const handlePickImage = async (orientation: ImageOrientation) => {
    setImageOrientationVisible(false);
    const { width, height } = IMAGE_DIMENSIONS[orientation];
    try {
      const image = await ImagePicker.openPicker({
        width,
        height,
        cropping: true,
        mediaType: 'photo',
        compressImageQuality: 0.8,
        includeBase64: true,
      });
      richText.current?.insertImage(`data:${image.mime};base64,${image.data}`);
    } catch (error: any) {
      if (error?.code !== 'E_PICKER_CANCELLED') {
        console.warn('Failed to pick image', error);
      }
    }
  };

  const handleOpenChat = () => {
    chatSheetRef.current?.present();
  };

  const handleSendChatMessage = () => {
    const text = chatInput.trim();
    if (!text) return;
    setChatMessages(prev => [...prev, { id: generateMessageId(), text, sender: 'user' }]);
    setChatInput('');
    setTimeout(() => {
      const reply =
        FAKE_BOT_REPLIES[Math.floor(Math.random() * FAKE_BOT_REPLIES.length)];
      setChatMessages(prev => [
        ...prev,
        { id: generateMessageId(), text: reply, sender: 'bot' },
      ]);
    }, 600);
  };

  const renderChatFooter = useCallback(
    (props: BottomSheetFooterProps) => (
      <BottomSheetFooter {...props} bottomInset={insets.bottom}>
        <View style={styles.chatInputRow}>
          <BottomSheetTextInput
            style={styles.chatInput}
            value={chatInput}
            onChangeText={setChatInput}
            placeholder="Message..."
            placeholderTextColor={colors.textMuted}
            onSubmitEditing={handleSendChatMessage}
            returnKeyType="send"
          />
          <TouchableOpacity
            onPress={handleSendChatMessage}
            style={styles.chatSendButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.chatSendIcon}>➤</Text>
          </TouchableOpacity>
        </View>
      </BottomSheetFooter>
    ),
    [chatInput, handleSendChatMessage, insets.bottom],
  );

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

      <View style={styles.toolbarRow}>
        <TouchableOpacity
          onPress={() => setHeadingMenuVisible(true)}
          style={styles.headingButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.headingButtonText}>{headingLabel}</Text>
          <Text style={styles.headingButtonCaret}>▾</Text>
        </TouchableOpacity>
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
            actions.alignLeft,
            actions.alignCenter,
            actions.alignRight,
            actions.table,
            actions.insertBulletsList,
            actions.insertOrderedList,
            actions.insertLink,
            actions.insertImage,
          ]}
          onPressAddImage={() => setImageOrientationVisible(true)}
        />
      </View>

      <View style={styles.toolbarRow}>
        <TouchableOpacity
          onPress={() => setTablePopupVisible(true)}
          style={styles.aiButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.aiButtonIcon}>▦</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleInsertFakeSentence}
          style={styles.aiButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.aiButtonIcon}>✨</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleOpenChat}
          style={styles.aiButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.aiButtonIcon}>💬</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setColorPickerVisible(true)}
          style={styles.aiButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <View style={[styles.colorButtonSwatch, { backgroundColor: selectedColor }]} />
        </TouchableOpacity>
      </View>

      <Modal
        visible={headingMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setHeadingMenuVisible(false)}
      >
        <Pressable
          style={styles.dropdownBackdrop}
          onPress={() => setHeadingMenuVisible(false)}
        >
          <View
            style={[
              styles.headingMenu,
              { top: insets.top + HEADER_HEIGHT + TOOLBAR_HEIGHT },
            ]}
          >
            {HEADING_OPTIONS.map((option, index) => (
              <TouchableOpacity
                key={option.action}
                style={[
                  styles.headingMenuItem,
                  index === HEADING_OPTIONS.length - 1 &&
                    styles.headingMenuItemLast,
                ]}
                onPress={() => handleSelectHeading(option.action)}
              >
                <Text style={styles.headingMenuItemText}>{option.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={imageOrientationVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setImageOrientationVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setImageOrientationVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Image orientation</Text>
            <TouchableOpacity
              style={styles.modalCreateButton}
              onPress={() => handlePickImage('portrait')}
            >
              <Text style={styles.modalCreateText}>Portrait (9:16)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modalCreateButton, styles.modalSecondaryButton]}
              onPress={() => handlePickImage('landscape')}
            >
              <Text style={styles.modalSecondaryButtonText}>Landscape (16:9)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setImageOrientationVisible(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={tablePopupVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTablePopupVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setTablePopupVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Insert table</Text>
            <View style={styles.modalRow}>
              <View style={styles.modalField}>
                <Text style={styles.modalLabel}>Rows</Text>
                <TextInput
                  style={styles.modalInput}
                  value={tableRows}
                  onChangeText={setTableRows}
                  keyboardType="number-pad"
                  placeholder="2"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={styles.modalField}>
                <Text style={styles.modalLabel}>Columns</Text>
                <TextInput
                  style={styles.modalInput}
                  value={tableColumns}
                  onChangeText={setTableColumns}
                  keyboardType="number-pad"
                  placeholder="2"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>
            <TouchableOpacity
              style={styles.modalCreateButton}
              onPress={handleCreateTable}
            >
              <Text style={styles.modalCreateText}>Create</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setTablePopupVisible(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={colorPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setColorPickerVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setColorPickerVisible(false)}
        >
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <Text style={styles.modalTitle}>Text color</Text>
            <ColorPicker
              value={selectedColor}
              onCompleteJS={handleColorPickerComplete}
              style={styles.colorPicker}
            >
              <Preview style={styles.colorPreview} />
              <Panel1 style={styles.colorPanel} />
              <HueSlider style={styles.colorHueSlider} />
            </ColorPicker>
            <TouchableOpacity
              style={styles.modalCreateButton}
              onPress={handleApplyTextColor}
            >
              <Text style={styles.modalCreateText}>Apply</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalCancel}
              onPress={() => setColorPickerVisible(false)}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      <BottomSheetModal
        ref={chatSheetRef}
        index={0}
        snapPoints={CHAT_SNAP_POINTS}
        enableDynamicSizing={false}
        enablePanDownToClose
        keyboardBehavior="extend"
        keyboardBlurBehavior="restore"
        android_keyboardInputMode="adjustResize"
        backgroundStyle={styles.chatSheetBackground}
        handleIndicatorStyle={styles.chatSheetHandle}
        footerComponent={renderChatFooter}
      >
        <BottomSheetView style={styles.chatContainer}>
          <Text style={styles.chatTitle}>Chat</Text>
          <BottomSheetScrollView
            ref={chatScrollRef}
            style={styles.chatScrollView}
            contentContainerStyle={styles.chatBody}
          >
            {chatMessages.map(message => (
              <View
                key={message.id}
                style={[
                  styles.chatBubble,
                  message.sender === 'user'
                    ? styles.chatBubbleUser
                    : styles.chatBubbleBot,
                ]}
              >
                <Text style={styles.chatBubbleText}>{message.text}</Text>
              </View>
            ))}
          </BottomSheetScrollView>
        </BottomSheetView>
      </BottomSheetModal>

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + HEADER_HEIGHT + TOOLBAR_HEIGHT * 2}
      >
        <RichEditor
          ref={richText}
          useContainer={false}
          androidLayerType="software"
          style={styles.editor}
          placeholder="Start typing your note..."
          initialContentHTML={content}
          onChange={handleContentChange}
          defaultParagraphSeparator="p"
          styleWithCSS
          editorInitializedCallback={handleEditorReady}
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
  saveTextError: {
    color: '#FF453A',
  },
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  editor: {
    flex: 1,
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: TOOLBAR_HEIGHT,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  toolbar: {
    flex: 1,
    height: TOOLBAR_HEIGHT,
    backgroundColor: colors.surface,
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
  colorButtonSwatch: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  colorPicker: {
    width: '100%',
    gap: 16,
  },
  colorPreview: {
    height: 40,
    borderRadius: 10,
  },
  colorPanel: {
    height: 160,
    borderRadius: 10,
  },
  colorHueSlider: {
    height: 24,
    borderRadius: 12,
  },
  headingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    height: TOOLBAR_HEIGHT,
    borderRightWidth: 1,
    borderRightColor: colors.border,
  },
  headingButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textMuted,
    marginRight: 4,
  },
  headingButtonCaret: {
    fontSize: 10,
    color: colors.textMuted,
  },
  dropdownBackdrop: {
    flex: 1,
  },
  headingMenu: {
    position: 'absolute',
    left: 8,
    width: 150,
    backgroundColor: colors.surface,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  headingMenuItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headingMenuItemLast: {
    borderBottomWidth: 0,
  },
  headingMenuItemText: {
    fontSize: 15,
    color: colors.text,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 16,
  },
  modalRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modalField: {
    flex: 1,
  },
  modalLabel: {
    fontSize: 13,
    color: colors.textMuted,
    marginBottom: 6,
  },
  modalInput: {
    height: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 16,
  },
  modalCreateButton: {
    marginTop: 20,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCreateText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.background,
  },
  modalSecondaryButton: {
    marginTop: 10,
    backgroundColor: colors.surfaceAlt,
  },
  modalSecondaryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  modalCancel: {
    marginTop: 8,
    paddingVertical: 10,
  },
  modalCancelText: {
    fontSize: 15,
    color: colors.textMuted,
    textAlign: 'center',
    fontWeight: '600',
  },
  chatSheetBackground: {
    backgroundColor: colors.surface,
  },
  chatSheetHandle: {
    backgroundColor: colors.border,
  },
  chatContainer: {
    flex: 1,
    paddingHorizontal: 16,
  },
  chatTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    marginBottom: 12,
  },
  chatScrollView: {
    flex: 1,
  },
  chatBody: {
    paddingBottom: 80,
    gap: 8,
  },
  chatBubble: {
    maxWidth: '80%',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chatBubbleUser: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
  },
  chatBubbleBot: {
    alignSelf: 'flex-start',
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chatBubbleText: {
    fontSize: 15,
    color: colors.text,
  },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chatInput: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    fontSize: 15,
  },
  chatSendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatSendIcon: {
    fontSize: 18,
    color: colors.background,
  },
});

export default EditorScreen;
