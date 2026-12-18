import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Digest} from '../native/engine';
import {sourceLabel} from '../domain/relations';
import {COLORS, RADIUS, SPACE} from './theme';

// One digest in full: its excerpt, the user's annotations, where it came from
// (with a jump back to the source), and a way into its related digests.
export default function DigestDetail({
  digest,
  onClose,
  onRelated,
  onOpenSource,
}: {
  digest: Digest;
  onClose: () => void;
  onRelated: (digest: Digest) => void;
  onOpenSource: (digest: Digest) => void;
}): React.JSX.Element {
  const annotations = digest.comment.trim();
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Digest</Text>
        <Pressable testID="superdigest-detail-back" onPress={onClose}>
          <Text style={styles.action}>Back</Text>
        </Pressable>
      </View>
      <ScrollView style={styles.body}>
        <Text style={styles.excerpt}>{digest.text}</Text>

        <Text style={styles.sectionLabel}>Annotations</Text>
        <Text style={styles.sectionBody}>
          {annotations !== '' ? annotations : 'No annotations'}
        </Text>

        <Text style={styles.sectionLabel}>Source</Text>
        <Text style={styles.sectionBody}>{sourceLabel(digest)}</Text>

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
              See related digests
            </Text>
          </Pressable>
        </View>
      </ScrollView>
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
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  title: {fontSize: 22, fontWeight: '700', color: COLORS.ink},
  action: {fontSize: 17, color: COLORS.ink},
  body: {flex: 1, paddingHorizontal: SPACE.lg, paddingTop: SPACE.lg},
  excerpt: {fontSize: 22, color: COLORS.ink, lineHeight: 32},
  sectionLabel: {
    marginTop: SPACE.xl,
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionBody: {marginTop: SPACE.sm, fontSize: 17, color: COLORS.ink, lineHeight: 24},
  buttons: {flexDirection: 'row', marginTop: SPACE.xl, marginBottom: SPACE.xl},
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
