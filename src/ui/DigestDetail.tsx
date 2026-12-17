import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Digest} from '../native/engine';
import {sourceLabel} from '../domain/relations';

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
        <Pressable
          testID="superdigest-open-source"
          onPress={() => onOpenSource(digest)}>
          <Text style={styles.link}>Open {sourceLabel(digest)}</Text>
        </Pressable>

        <Pressable
          testID="superdigest-see-related"
          onPress={() => onRelated(digest)}>
          <Text style={styles.link}>See related digests</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#ffffff'},
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#000000',
  },
  title: {fontSize: 18, fontWeight: '700', color: '#000000'},
  action: {fontSize: 16, color: '#000000'},
  body: {flex: 1, paddingHorizontal: 24, paddingTop: 16},
  excerpt: {fontSize: 18, color: '#000000', lineHeight: 26},
  sectionLabel: {
    marginTop: 20,
    fontSize: 12,
    fontWeight: '700',
    color: '#000000',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionBody: {marginTop: 6, fontSize: 15, color: '#333333'},
  link: {marginTop: 16, fontSize: 15, color: '#000000', fontWeight: '600'},
});
