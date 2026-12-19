import React from 'react';
import {StyleSheet, View} from 'react-native';
import {COLORS, SPACE} from './theme';

// The binder's ring spine, down the left of a page. Shown on the browse and
// reading views alike so the binder metaphor stays present when an idea opens
// full screen, instead of the page feeling detached from the collection.
export default function BinderRings(): React.JSX.Element {
  return (
    <View style={styles.rings} testID="superdigest-rings">
      {[0, 1, 2, 3, 4, 5].map(index => (
        <View key={index} style={styles.ring} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rings: {
    width: 30,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingVertical: SPACE.xl,
  },
  ring: {
    width: 26,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
  },
});
