import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {Theme} from '../native/engine';
import KeywordEditor from './KeywordEditor';
import {COLORS, RADIUS, SPACE} from './theme';

// What the selection bar's Apply opens: one card over a dimmed backdrop with the
// actions that apply to every digest the reader has picked. They can tag the whole
// selection with a keyword, file it into a theme (an existing manual one, or a new
// one made to hold it), or remove it all from SuperDigest. Each action runs across
// the selection in a single save, so a batch is one write and one rebuild, not one
// each. Tapping the backdrop or Done closes it without a change.
//
// Only manual themes are offered: a saved-search theme defines its own members by
// its query, so filing a hand-picked selection into one has no meaning.
export default function SelectionActionsPanel({
  count,
  customThemes,
  onAddKeyword,
  onAddToTheme,
  onCreateThemeWith,
  onRemove,
  onClose,
}: {
  count: number;
  customThemes: Theme[];
  onAddKeyword: (keyword: string) => void;
  onAddToTheme: (themeId: string) => void;
  onCreateThemeWith: (name: string) => void;
  onRemove: () => void;
  onClose: () => void;
}): React.JSX.Element {
  const manual = customThemes.filter(theme => theme.query === '');
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState('');
  return (
    <View style={styles.backdrop}>
      <Pressable
        testID="superdigest-selection-backdrop"
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View style={styles.card} testID="superdigest-selection">
        <Text style={styles.title}>
          {count} digest{count === 1 ? '' : 's'} selected
        </Text>
        <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Add a keyword to all</Text>
          <KeywordEditor
            prefix="superdigest-selection"
            keywords={[]}
            onAdd={onAddKeyword}
            onRemove={noop}
          />
          <Text style={styles.label}>Add all to a theme</Text>
          <View style={styles.chips} testID="superdigest-selection-themes">
            {manual.map(theme => (
              <Pressable
                key={theme.signature}
                testID={`superdigest-selection-theme-${theme.signature}`}
                style={styles.chip}
                onPress={() => onAddToTheme(theme.signature)}>
                <Text style={styles.chipText} numberOfLines={1}>
                  {theme.label || 'Theme'}
                </Text>
              </Pressable>
            ))}
            {creating ? (
              <View style={styles.chipInputRow}>
                <TextInput
                  testID="superdigest-selection-theme-new-name"
                  style={styles.chipInput}
                  value={draft}
                  onChangeText={setDraft}
                  placeholder="New theme"
                  placeholderTextColor={COLORS.muted}
                  autoFocus
                />
                <Pressable
                  testID="superdigest-selection-theme-new-save"
                  onPress={() => {
                    const name = draft.trim();
                    if (name !== '') {
                      onCreateThemeWith(name);
                    }
                    setDraft('');
                    setCreating(false);
                  }}>
                  <Text style={styles.chipText}>Add</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                testID="superdigest-selection-theme-new"
                style={styles.chip}
                onPress={() => setCreating(true)}>
                <Text style={styles.chipText}>+ New theme</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Pressable testID="superdigest-selection-remove" onPress={onRemove}>
            <Text style={styles.remove}>Remove all from SuperDigest</Text>
          </Pressable>
          <Pressable testID="superdigest-selection-done" onPress={onClose}>
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function noop(): void {
  // A bulk keyword can only be added, never removed (no selection shares a keyword
  // to take off), so the editor's remove is wired to nothing.
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.fill,
    padding: SPACE.lg,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '80%',
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: RADIUS,
    padding: SPACE.lg,
  },
  title: {fontSize: 17, color: COLORS.ink, fontWeight: '700', marginBottom: SPACE.md},
  body: {flexGrow: 0},
  label: {
    marginTop: SPACE.md,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: SPACE.sm,
  },
  chip: {
    marginRight: SPACE.sm,
    marginBottom: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS,
  },
  chipText: {fontSize: 15, color: COLORS.ink, fontWeight: '600'},
  chipInputRow: {flexDirection: 'row', alignItems: 'center', marginBottom: SPACE.sm},
  chipInput: {
    marginRight: SPACE.md,
    minWidth: 160,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    fontSize: 15,
    color: COLORS.ink,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACE.md,
    paddingTop: SPACE.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.hair,
  },
  remove: {fontSize: 16, color: COLORS.ink, fontWeight: '700'},
  done: {fontSize: 16, color: COLORS.ink, fontWeight: '600'},
});
