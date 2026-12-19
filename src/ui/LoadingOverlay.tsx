import React, {useMemo} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {Progress, ProgressPhase} from '../native/engine';
import {COLORS, RADIUS, SPACE} from './theme';

// What each stage is called for the user. The engine's phase names are internal;
// these are the plain-language versions shown on the card.
const PHASE_LABEL: Record<ProgressPhase, string> = {
  READING: 'Reading your digests',
  CLUSTERING: 'Finding themes',
  LABELING: 'Naming themes',
};

// A count with thousands grouped ("10,000"), so a large library reads clearly.
function grouped(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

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
  progress,
}: {
  message?: string;
  quote?: string;
  progress?: Progress;
}): React.JSX.Element {
  // Hold one quote for the life of this overlay, so it does not change under the
  // user and reflash the e-ink screen.
  const held = useMemo(() => quote ?? pickQuote(), [quote]);
  // Once progress arrives, name the current stage instead of the generic line.
  const heading = progress ? PHASE_LABEL[progress.phase] : message;
  // A stage with a count (clustering, labelling) shows how far along it is: a
  // "done of total" line and a filled bar. The bar fills in discrete steps as
  // updates arrive, never animates, so it is calm on e-ink.
  const counted = progress !== undefined && progress.total > 0;
  const fraction = counted ? progress.done / progress.total : 0;
  return (
    <View style={styles.scrim} testID="superdigest-loading">
      <View style={styles.card}>
        <Text style={styles.dots} testID="superdigest-loading-message">
          {heading}...
        </Text>
        <Text style={styles.sub}>Running on this device, nothing leaves it.</Text>
        {counted ? (
          <>
            <Text style={styles.count} testID="superdigest-loading-progress">
              {grouped(progress.done)} of {grouped(progress.total)}
            </Text>
            <View style={styles.track}>
              <View
                testID="superdigest-loading-bar"
                style={[styles.fill, {width: `${Math.round(fraction * 100)}%`}]}
              />
            </View>
          </>
        ) : null}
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
  count: {
    fontSize: 16,
    color: COLORS.ink,
    marginTop: SPACE.lg,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    width: 240,
    maxWidth: '100%',
    marginTop: SPACE.sm,
    borderRadius: RADIUS,
    backgroundColor: COLORS.hair,
    overflow: 'hidden',
  },
  fill: {height: 6, backgroundColor: COLORS.ink},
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
