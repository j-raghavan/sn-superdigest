import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {COLORS, RADIUS, SPACE} from './theme';

// The first-run tour: an illustrated overview of the browse screen with every
// control labelled by a hand-drawn arrow (assets/help/overview-1.png, drawn by
// scripts/draw_overview.py over a real screenshot, in the sn-canvas style). It
// opens on its own the first time SuperDigest is used (see HomeScreen) and from
// More > Help any time after. An image rather than drawn-in-code, so the labels
// sit exactly on the controls they name.
const OVERVIEW = require('../../assets/help/overview-1.png');

// The overview's pixel size, so it can be fitted to whatever screen it is on.
export const OVERVIEW_SIZE = {width: 2152, height: 1856};

export default function HelpOverlay({
  onClose,
}: {
  onClose: () => void;
}): React.JSX.Element {
  const {width, height} = useWindowDimensions();
  // Fit it well inside the screen so it reads as a panel, not a full page: leave
  // a clear margin on every side and room for the button below.
  const scale = Math.min(
    (width * 0.82) / OVERVIEW_SIZE.width,
    (height * 0.72) / OVERVIEW_SIZE.height,
  );
  const shown = {
    width: Math.round(OVERVIEW_SIZE.width * scale),
    height: Math.round(OVERVIEW_SIZE.height * scale),
  };

  return (
    <View style={styles.scrim} testID="superdigest-help">
      <Pressable
        style={StyleSheet.absoluteFill}
        testID="superdigest-help-scrim"
        onPress={onClose}
      />
      <View style={styles.card}>
        <Image
          source={OVERVIEW}
          style={shown}
          resizeMode="contain"
          testID="superdigest-help-image"
        />
        <Pressable
          testID="superdigest-help-done"
          style={styles.done}
          onPress={onClose}>
          <Text style={styles.doneText}>Got it</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  card: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: RADIUS,
    padding: SPACE.lg,
    alignItems: 'center',
  },
  done: {
    marginTop: SPACE.lg,
    backgroundColor: COLORS.ink,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.md,
  },
  doneText: {fontSize: 18, color: COLORS.paper, fontWeight: '600'},
});
