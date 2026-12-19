import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {COLORS, RADIUS, SPACE} from './theme';

// A short first-run tour of the plugin: one page per group of options, stepped
// through with Back and Next. It opens on its own the first time SuperDigest is
// used (see HomeScreen) and from the More menu any time after. Text only, so it
// never comes to show a control that no longer looks the way it is drawn.
type Page = {title: string; lines: string[]};

export const HELP_PAGES: Page[] = [
  {
    title: 'Welcome to SuperDigest',
    lines: [
      'SuperDigest reads your Digest highlights and notes and finds the threads between them.',
      'Everything stays on your device. No cloud, no accounts, no language models.',
      'This quick tour explains each part. You can reopen it any time from More > Help.',
    ],
  },
  {
    title: 'Themes down the left',
    lines: [
      'Your passages are grouped into themes, shown as tabs on the left. All holds everything.',
      'Open a theme to read just its passages.',
      'On a theme you can rename it, pin it to the top, or merge two themes that belong together.',
    ],
  },
  {
    title: 'Search',
    lines: [
      'Search matches the passage text, your annotations, and the source name.',
      'Matches are highlighted in the results.',
      'Scope the search to the current theme or across everything, and tap a recent search to run it again.',
    ],
  },
  {
    title: 'Reading a passage',
    lines: [
      'Tap a card to open it: the full passage, your annotations, and where it came from.',
      'Open source jumps to the original document or note.',
      'Explore connections shows the passages most related to this one.',
    ],
  },
  {
    title: 'Connections',
    lines: [
      'In Explore connections, confirm a link you find meaningful, or dismiss one you do not.',
      'A confirmed link can be typed: Supports, Contrasts with, Extends, Example of, or Related to.',
      'Your decisions persist and shape future suggestions.',
    ],
  },
  {
    title: 'The knowledge map',
    lines: [
      'The Map tab shows your themes three ways.',
      'Tree groups themes and their passages. Graph shows how themes connect.',
      'Timeline charts when each theme was active, so you can see how your interests shift.',
    ],
  },
  {
    title: 'Recall and export',
    lines: [
      'The More menu has three ways to work with what you have gathered.',
      'Rediscover resurfaces older passages. Flashcards hide a word for you to recall.',
      'Export writes your digests to Markdown or JSON, or a research document grouped by theme.',
    ],
  },
];

export default function HelpOverlay({
  onClose,
}: {
  onClose: () => void;
}): React.JSX.Element {
  const [page, setPage] = useState(0);
  const last = page === HELP_PAGES.length - 1;
  const current = HELP_PAGES[page];

  return (
    <View style={styles.scrim} testID="superdigest-help">
      <Pressable
        style={StyleSheet.absoluteFill}
        testID="superdigest-help-scrim"
        onPress={onClose}
      />
      <View style={styles.card}>
        <Text style={styles.step}>
          {page + 1} of {HELP_PAGES.length}
        </Text>
        <Text style={styles.title}>{current.title}</Text>
        <ScrollView style={styles.body}>
          {current.lines.map((line, i) => (
            <Text key={i} style={styles.line}>
              {line}
            </Text>
          ))}
        </ScrollView>
        <View style={styles.controls}>
          <Pressable testID="superdigest-help-skip" onPress={onClose}>
            <Text style={styles.skip}>{last ? '' : 'Skip'}</Text>
          </Pressable>
          <View style={styles.nav}>
            {page > 0 ? (
              <Pressable
                testID="superdigest-help-back"
                style={styles.navButton}
                onPress={() => setPage(p => p - 1)}>
                <Text style={styles.navText}>Back</Text>
              </Pressable>
            ) : null}
            {last ? (
              <Pressable
                testID="superdigest-help-done"
                style={[styles.navButton, styles.navPrimary]}
                onPress={onClose}>
                <Text style={styles.navPrimaryText}>Done</Text>
              </Pressable>
            ) : (
              <Pressable
                testID="superdigest-help-next"
                style={[styles.navButton, styles.navPrimary]}
                onPress={() => setPage(p => p + 1)}>
                <Text style={styles.navPrimaryText}>Next</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  card: {
    width: '78%',
    maxWidth: 680,
    maxHeight: '80%',
    backgroundColor: COLORS.paper,
    borderWidth: 1,
    borderColor: COLORS.edge,
    borderRadius: RADIUS,
    padding: SPACE.xl,
  },
  step: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: SPACE.sm,
  },
  title: {fontSize: 26, fontWeight: '700', color: COLORS.ink, marginBottom: SPACE.lg},
  body: {flexGrow: 0},
  line: {fontSize: 19, lineHeight: 28, color: COLORS.ink, marginBottom: SPACE.md},
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACE.lg,
  },
  nav: {flexDirection: 'row', alignItems: 'center'},
  skip: {fontSize: 17, color: COLORS.muted},
  navButton: {
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.lg,
    paddingVertical: SPACE.md,
    marginLeft: SPACE.md,
  },
  navPrimary: {backgroundColor: COLORS.ink, borderColor: COLORS.ink},
  navText: {fontSize: 17, color: COLORS.ink},
  navPrimaryText: {fontSize: 17, color: COLORS.paper, fontWeight: '600'},
});
