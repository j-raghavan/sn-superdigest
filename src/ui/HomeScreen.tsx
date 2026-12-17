import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';

// The first screen: a header with a Close button, and an empty state until a
// Digest backup is imported. Browse, search, Related Digests and the knowledge
// map build out from here (see docs/adr).
export default function HomeScreen(): React.JSX.Element {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>SuperDigest</Text>
        <Pressable testID="superdigest-close" onPress={close}>
          <Text style={styles.action}>Close</Text>
        </Pressable>
      </View>
      <View style={styles.body}>
        <Text style={styles.empty}>No digests imported yet</Text>
        <Text style={styles.hint}>
          Import a Digest backup to browse, search and connect your digests.
        </Text>
      </View>
    </View>
  );
}

function close(): void {
  PluginManager.closePluginView();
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
  title: {fontSize: 22, fontWeight: '700', color: '#000000'},
  action: {fontSize: 16, color: '#000000'},
  body: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32},
  empty: {fontSize: 18, fontWeight: '600', color: '#000000'},
  hint: {marginTop: 8, fontSize: 14, color: '#555555', textAlign: 'center'},
});
