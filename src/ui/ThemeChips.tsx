import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import {Theme} from '../native/engine';
import {COLORS, RADIUS, SPACE} from './theme';

// The row of custom themes a single digest can be filed into, shared by the digest
// detail and the long-press picker. A manual theme (no query) is always offered as a
// toggle: tap to add or remove. A saved-search theme (it has a query) is query-
// defined, so it is shown only when this digest is relevant to it, either a current
// match (tap to exclude it) or one the user has excluded (tap to add it back), and
// never offered for a digest that does not match at all. A "New theme" box files the
// digest into a fresh manual theme in one step.
export default function ThemeChips({
  prefix,
  customThemes,
  digestId,
  onAdd,
  onRemove,
  onCreateWith,
}: {
  prefix: string;
  customThemes: Theme[];
  digestId: string;
  onAdd: (themeId: string, digestId: string) => void;
  onRemove: (themeId: string, digestId: string) => void;
  onCreateWith: (name: string, digestId: string) => void;
}): React.JSX.Element {
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState('');
  const isIn = (theme: Theme): boolean =>
    theme.members.some(member => member.id === digestId);
  // excludedIds is empty for every non-saved-search theme; guard against a theme
  // that reaches us without the field at all, so a bad shape can never hard-crash
  // the detail the way a native/JS key mismatch once did.
  const isExcluded = (theme: Theme): boolean =>
    (theme.excludedIds ?? []).includes(digestId);
  // Manual themes are always offered; a saved-search theme only when this digest
  // is one of its matches or one it has excluded (so the exclusion can be undone).
  const chips = customThemes.filter(
    theme => theme.query === '' || isIn(theme) || isExcluded(theme),
  );

  return (
    <View style={styles.themeChips} testID={`${prefix}-themes`}>
      {chips.map(theme => {
        const on = isIn(theme);
        const saved = theme.query !== '';
        return (
          <Pressable
            key={theme.signature}
            testID={`${prefix}-theme-${theme.signature}`}
            style={on ? styles.chipOn : styles.chip}
            onPress={() =>
              on
                ? onRemove(theme.signature, digestId)
                : onAdd(theme.signature, digestId)
            }>
            <Text
              style={on ? styles.chipOnText : styles.chipText}
              numberOfLines={1}>
              {on ? '✓ ' : ''}
              {saved ? '⌕ ' : ''}
              {theme.label || 'Theme'}
            </Text>
          </Pressable>
        );
      })}
      {creating ? (
        <View style={styles.chipInputRow}>
          <TextInput
            testID={`${prefix}-theme-new-name`}
            style={styles.chipInput}
            value={draft}
            onChangeText={setDraft}
            placeholder="New theme"
            placeholderTextColor={COLORS.muted}
            autoFocus
          />
          <Pressable
            testID={`${prefix}-theme-new-save`}
            onPress={() => {
              const name = draft.trim();
              if (name !== '') {
                onCreateWith(name, digestId);
              }
              setDraft('');
              setCreating(false);
            }}>
            <Text style={styles.chipText}>Add</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          testID={`${prefix}-theme-new`}
          style={styles.chip}
          onPress={() => setCreating(true)}>
          <Text style={styles.chipText}>+ New theme</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  themeChips: {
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
  chipOn: {
    marginRight: SPACE.sm,
    marginBottom: SPACE.sm,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.sm,
    borderWidth: 1,
    borderColor: COLORS.ink,
    borderRadius: RADIUS,
    backgroundColor: COLORS.ink,
  },
  chipText: {fontSize: 15, color: COLORS.ink, fontWeight: '600'},
  chipOnText: {fontSize: 15, color: COLORS.paper, fontWeight: '600'},
  chipInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACE.sm,
  },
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
});
