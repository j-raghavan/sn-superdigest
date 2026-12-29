import React, {useEffect, useState} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {Digest, Neighbour, Theme, engine} from '../native/engine';
import {leadLine, relationReasons, sourceLabel} from '../domain/relations';
import BinderRings from './BinderRings';
import {COLORS, RADIUS, SPACE} from './theme';

const TOP_RELATED = 3;

// The workspace for one idea: a short descriptive title and its source, the full
// passage in the same reading type as the binder, the user's annotations, the
// top few related ideas inline (tap to follow one), and the ways out: open the
// original source or explore every connection.
export default function DigestDetail({
  digest,
  onClose,
  onRelated,
  onOpenSource,
  onOpenDigest,
  customThemes,
  onAddToCustomTheme,
  onRemoveFromCustomTheme,
  onCreateCustomThemeWith,
}: {
  digest: Digest;
  onClose: () => void;
  onRelated: (digest: Digest) => void;
  onOpenSource: (digest: Digest) => void;
  onOpenDigest: (digest: Digest) => void;
  // The user's own themes, so this idea can be filed into one; a digest belongs to
  // at most one, which the engine enforces. The signature of a custom theme is its id.
  customThemes: Theme[];
  onAddToCustomTheme: (themeId: string, digestId: string) => void;
  onRemoveFromCustomTheme: (themeId: string, digestId: string) => void;
  onCreateCustomThemeWith: (name: string, digestId: string) => void;
}): React.JSX.Element {
  const annotations = digest.comment.trim();
  const [related, setRelated] = useState<Neighbour[]>([]);
  // The custom theme this idea is already in, if any, so its chip reads as on.
  const inTheme = customThemes.find(theme =>
    theme.members.some(member => member.id === digest.id),
  );
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    let active = true;
    engine.related(digest, TOP_RELATED).then(found => {
      if (active) {
        setRelated(found);
      }
    });
    return () => {
      active = false;
    };
  }, [digest]);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Pressable testID="superdigest-detail-back" onPress={onClose}>
          <Text style={styles.action}>‹ Back</Text>
        </Pressable>
        <Text style={styles.source} numberOfLines={1}>
          {sourceLabel(digest)}
        </Text>
      </View>
      <View style={styles.binder}>
        <BinderRings />
        <ScrollView style={styles.body} contentContainerStyle={styles.bodyInner}>
        <Text style={styles.title}>{leadLine(digest.text, 72)}</Text>
        <Text style={styles.excerpt}>{digest.text}</Text>

        <Text style={styles.sectionLabel}>Annotations</Text>
        <Text style={styles.sectionBody}>
          {annotations !== '' ? annotations : 'No annotations'}
        </Text>

        <Text style={styles.sectionLabel}>Themes</Text>
        <View style={styles.themeChips} testID="superdigest-detail-themes">
          {customThemes.map(theme => {
            const on = inTheme?.signature === theme.signature;
            return (
              <Pressable
                key={theme.signature}
                testID={`superdigest-detail-theme-${theme.signature}`}
                style={on ? styles.chipOn : styles.chip}
                onPress={() =>
                  on
                    ? onRemoveFromCustomTheme(theme.signature, digest.id)
                    : onAddToCustomTheme(theme.signature, digest.id)
                }>
                <Text
                  style={on ? styles.chipOnText : styles.chipText}
                  numberOfLines={1}>
                  {on ? '✓ ' : ''}
                  {theme.label || 'Theme'}
                </Text>
              </Pressable>
            );
          })}
          {creating ? (
            <View style={styles.chipInputRow}>
              <TextInput
                testID="superdigest-detail-theme-new-name"
                style={styles.chipInput}
                value={draft}
                onChangeText={setDraft}
                placeholder="New theme"
                placeholderTextColor={COLORS.muted}
                autoFocus
              />
              <Pressable
                testID="superdigest-detail-theme-new-save"
                onPress={() => {
                  const name = draft.trim();
                  if (name !== '') {
                    onCreateCustomThemeWith(name, digest.id);
                  }
                  setDraft('');
                  setCreating(false);
                }}>
                <Text style={styles.chipText}>Add</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              testID="superdigest-detail-theme-new"
              style={styles.chip}
              onPress={() => setCreating(true)}>
              <Text style={styles.chipText}>+ New theme</Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.sectionLabel}>Related ideas</Text>
        {related.length === 0 ? (
          <Text style={styles.sectionBody}>No related digests yet</Text>
        ) : (
          related.map(neighbour => {
            const reasons = relationReasons(digest, neighbour);
            return (
              <Pressable
                key={neighbour.digest.id}
                testID={`superdigest-detail-related-${neighbour.digest.id}`}
                style={styles.related}
                onPress={() => onOpenDigest(neighbour.digest)}>
                <Text style={styles.relatedText} numberOfLines={2}>
                  {neighbour.digest.text}
                </Text>
                {reasons.length > 0 ? (
                  <Text style={styles.relatedReason}>{reasons.join(' · ')}</Text>
                ) : null}
              </Pressable>
            );
          })
        )}

        <View style={styles.buttons}>
          <Pressable
            testID="superdigest-open-source"
            style={styles.button}
            onPress={() => onOpenSource(digest)}>
            <Text style={styles.buttonText}>Open source</Text>
          </Pressable>
          <Pressable
            testID="superdigest-see-related"
            style={[styles.button, styles.buttonPrimary]}
            onPress={() => onRelated(digest)}>
            <Text style={[styles.buttonText, styles.buttonPrimaryText]}>
              Explore connections
            </Text>
          </Pressable>
        </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: COLORS.paper},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    backgroundColor: COLORS.fill,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.edge,
  },
  action: {fontSize: 17, color: COLORS.ink, fontWeight: '600'},
  source: {flex: 1, marginLeft: SPACE.lg, fontSize: 15, color: COLORS.muted, textAlign: 'right'},
  binder: {flex: 1, flexDirection: 'row', backgroundColor: COLORS.fill},
  body: {flex: 1, backgroundColor: COLORS.paper},
  bodyInner: {paddingHorizontal: SPACE.lg, paddingTop: SPACE.lg, paddingBottom: SPACE.xl},
  title: {fontSize: 26, fontWeight: '700', color: COLORS.ink, lineHeight: 34},
  excerpt: {
    marginTop: SPACE.md,
    fontSize: 20,
    color: COLORS.ink,
    lineHeight: 30,
    fontFamily: 'serif',
  },
  sectionLabel: {
    marginTop: SPACE.xl,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionBody: {marginTop: SPACE.sm, fontSize: 17, color: COLORS.ink, lineHeight: 24},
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
  related: {
    marginTop: SPACE.md,
    borderWidth: 1,
    borderColor: COLORS.hair,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.md,
    paddingVertical: SPACE.md,
  },
  relatedText: {fontSize: 17, color: COLORS.ink, lineHeight: 24, fontFamily: 'serif'},
  relatedReason: {marginTop: SPACE.xs, fontSize: 14, color: COLORS.muted},
  buttons: {flexDirection: 'row', marginTop: SPACE.xl},
  button: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    marginRight: SPACE.md,
  },
  buttonPrimary: {backgroundColor: COLORS.ink},
  buttonText: {fontSize: 16, fontWeight: '600', color: COLORS.ink},
  buttonPrimaryText: {color: COLORS.paper},
});
