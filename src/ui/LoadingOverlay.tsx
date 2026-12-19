import React, {useMemo} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {COLORS, RADIUS, SPACE} from './theme';

// Short lines to sit under the loading message, so the wait reads as a calm
// pause rather than a frozen screen. The device is e-ink (see theme.ts: no
// animation), so one line is picked once per mount and held still rather than
// cycled, which would reflash the screen. Original lines, on the theme of notes
// and connection, so there is nothing to attribute or get wrong.
export const QUOTES: readonly string[] = [
  'Every note you kept is a thought you refused to lose.',
  'Ideas connect when you give them a place to meet.',
  'A second brain remembers so the first can wander.',
  'What you read becomes yours only when you revisit it.',
  'Connections hide between the pages you forgot.',
  'Small notes, gathered, become a body of thought.',
  'Scattered highlights, one quiet map.',
] as const;

function pickQuote(): string {
  return QUOTES[Math.floor(Math.random() * QUOTES.length)];
}

// A full-screen pause shown while the engine reads and indexes the live Digest
// collection (the first open, and any refresh). Before this, a large collection
// met the user with a silent, seemingly frozen screen; now the work is named.
// Static by design for e-ink: no spinner, no rotation. The message and the held
// quote are the whole surface.
export default function LoadingOverlay({
  message = 'Organizing your digests',
  quote,
}: {
  message?: string;
  quote?: string;
}): React.JSX.Element {
  // Hold one quote for the life of this overlay, so it does not change under the
  // user and reflash the e-ink screen.
  const held = useMemo(() => quote ?? pickQuote(), [quote]);
  return (
    <View style={styles.scrim} testID="superdigest-loading">
      <View style={styles.card}>
        <Text style={styles.dots} testID="superdigest-loading-message">
          {message}...
        </Text>
        <Text style={styles.sub}>Running on this device, nothing leaves it.</Text>
        <View style={styles.rule} />
        <Text style={styles.quote} testID="superdigest-loading-quote">
          {held}
        </Text>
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
    zIndex: 30,
  },
  card: {
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: RADIUS,
    paddingVertical: SPACE.xl,
    paddingHorizontal: SPACE.xl,
    alignItems: 'center',
    maxWidth: 520,
  },
  dots: {fontSize: 26, fontWeight: '600', color: COLORS.ink, textAlign: 'center'},
  sub: {fontSize: 16, color: COLORS.muted, marginTop: SPACE.sm, textAlign: 'center'},
  rule: {
    height: 1,
    alignSelf: 'stretch',
    backgroundColor: COLORS.hair,
    marginVertical: SPACE.lg,
  },
  quote: {
    fontSize: 18,
    color: COLORS.ink,
    fontStyle: 'italic',
    textAlign: 'center',
  },
});
