import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Digest, Theme} from '../native/engine';
import ThemeChips from './ThemeChips';
import KeywordEditor from './KeywordEditor';
import {COLORS, RADIUS, SPACE} from './theme';

// What a long press on a digest opens: a single card over a dimmed backdrop with
// everything the reader can do to that one idea, so managing it never means opening
// its full detail. They can tag it with their own keywords, file it into a theme,
// or remove it from SuperDigest. Tapping the backdrop or Done closes it; Remove
// closes it too, since the digest it acted on is gone from the view behind.
export default function DigestActionsPanel({
  digest,
  customThemes,
  onAddKeyword,
  onRemoveKeyword,
  onAddToTheme,
  onRemoveFromTheme,
  onCreateThemeWith,
  onSelectMultiple,
  onRemove,
  onClose,
}: {
  digest: Digest;
  customThemes: Theme[];
  onAddKeyword: (keyword: string) => void;
  onRemoveKeyword: (keyword: string) => void;
  onAddToTheme: (themeId: string, digestId: string) => void;
  onRemoveFromTheme: (themeId: string, digestId: string) => void;
  onCreateThemeWith: (name: string, digestId: string) => void;
  onSelectMultiple: () => void;
  onRemove: () => void;
  onClose: () => void;
}): React.JSX.Element {
  return (
    <View style={styles.backdrop}>
      <Pressable
        testID="superdigest-actions-backdrop"
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View style={styles.card} testID="superdigest-actions">
        <Text style={styles.title} numberOfLines={2}>
          {digest.text}
        </Text>
        <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Keywords</Text>
          <KeywordEditor
            prefix="superdigest-actions"
            keywords={digest.keywords}
            onAdd={onAddKeyword}
            onRemove={onRemoveKeyword}
          />
          <Text style={styles.label}>Add to a theme</Text>
          <ThemeChips
            prefix="superdigest-actions"
            customThemes={customThemes}
            digestId={digest.id}
            onAdd={onAddToTheme}
            onRemove={onRemoveFromTheme}
            onCreateWith={onCreateThemeWith}
          />
          <Pressable
            testID="superdigest-actions-select-multiple"
            style={styles.selectMultiple}
            onPress={onSelectMultiple}>
            <Text style={styles.selectMultipleText}>
              Select multiple to act on at once…
            </Text>
          </Pressable>
        </ScrollView>
        <View style={styles.footer}>
          <Pressable testID="superdigest-actions-remove" onPress={onRemove}>
            <Text style={styles.remove}>Remove from SuperDigest</Text>
          </Pressable>
          <Pressable testID="superdigest-actions-done" onPress={onClose}>
            <Text style={styles.done}>Done</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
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
  title: {fontSize: 17, color: COLORS.ink, lineHeight: 24, marginBottom: SPACE.md},
  body: {flexGrow: 0},
  label: {
    marginTop: SPACE.md,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: COLORS.muted,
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
  selectMultiple: {marginTop: SPACE.lg, paddingTop: SPACE.sm},
  selectMultipleText: {fontSize: 15, color: COLORS.ink, fontWeight: '600'},
});
