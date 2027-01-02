import React, {useCallback, useRef, useState} from 'react';
import {
  AccessibilityActionEvent,
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {COLORS, SPACE} from './theme';

// Sets how many themes the map draws, so a crowded map can be thinned to an
// overview and then filled back in. Whole-number stops, reached by a tap or a
// drag, or one at a time with the buttons at either end. Only the thumb and the count follow the finger; the choice is reported
// once, on release, so e-ink redraws the map a single time per adjustment.
export const MIN_THEMES = 3;

const THUMB = 24;
const INSET = THUMB / 2;
const RAIL = 2;
const TICK = 8;
const HEIGHT = 48;

export default function ThemeSlider({
  value,
  total,
  onChange,
}: {
  value: number;
  total: number;
  onChange: (value: number) => void;
}): React.JSX.Element | null {
  const [width, setWidth] = useState(0);
  // The stop under the finger while dragging, null otherwise.
  const [draft, setDraft] = useState<number | null>(null);
  // The track's left edge on the page, taken as a touch lands. Android measures
  // locationX from whatever view is under the finger at the time, so it is only
  // good for that first touch: a drag that strays onto a button or the map would
  // otherwise jump. pageX stays put.
  const trackLeft = useRef(0);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  }, []);

  // With no more themes than the minimum there is nothing to thin out.
  if (total <= MIN_THEMES) {
    return null;
  }

  const clamp = (n: number): number => Math.min(total, Math.max(MIN_THEMES, n));
  const span = total - MIN_THEMES;
  const usable = Math.max(1, width - THUMB);
  const shown = clamp(draft ?? value);
  const xOf = (stop: number): number => INSET + ((stop - MIN_THEMES) / span) * usable;
  const stopAt = (event: GestureResponderEvent): number =>
    clamp(
      MIN_THEMES +
        Math.round(
          ((event.nativeEvent.pageX - trackLeft.current - INSET) / usable) * span,
        ),
    );
  const commit = (next: number): void => {
    setDraft(null);
    if (next !== value) {
      onChange(next);
    }
  };
  const onDrag = (event: GestureResponderEvent): void => setDraft(stopAt(event));
  const stops = Array.from({length: span + 1}, (_, index) => MIN_THEMES + index);

  return (
    <View style={styles.row}>
      <Text style={styles.label} testID="superdigest-theme-slider-label">
        {`Themes shown: ${shown} of ${total}`}
      </Text>
      <StepButton
        sign="−"
        label="Show fewer themes"
        testID="superdigest-theme-slider-less"
        disabled={shown === MIN_THEMES}
        onPress={() => commit(clamp(value - 1))}
      />
      <View
        testID="superdigest-theme-slider"
        style={styles.track}
        onLayout={onLayout}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Themes shown"
        accessibilityValue={{min: MIN_THEMES, max: total, now: shown}}
        accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
        onAccessibilityAction={(event: AccessibilityActionEvent) =>
          commit(clamp(value + (event.nativeEvent.actionName === 'increment' ? 1 : -1)))
        }
        onStartShouldSetResponder={() => true}
        onResponderGrant={event => {
          trackLeft.current = event.nativeEvent.pageX - event.nativeEvent.locationX;
          onDrag(event);
        }}
        onResponderMove={onDrag}
        onResponderRelease={event => commit(stopAt(event))}
        onResponderTerminate={() => setDraft(null)}>
        {/* The first touch must land on the track itself, or locationX would be
            measured from whichever child was hit. */}
        <View style={styles.marks} pointerEvents="none">
          <View style={styles.rail} />
          {stops.map(stop => (
            <View key={stop} style={[styles.tick, {left: xOf(stop) - RAIL / 2}]} />
          ))}
          <View style={[styles.thumb, {left: xOf(shown) - INSET}]} />
        </View>
      </View>
      <StepButton
        sign="+"
        label="Show more themes"
        testID="superdigest-theme-slider-more"
        disabled={shown === total}
        onPress={() => commit(clamp(value + 1))}
      />
    </View>
  );
}

function StepButton({
  sign,
  label,
  testID,
  disabled,
  onPress,
}: {
  sign: string;
  label: string;
  testID: string;
  disabled: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={styles.step}>
      <Text style={disabled ? styles.signOff : styles.sign}>{sign}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACE.md},
  label: {width: 190, fontSize: 15, color: COLORS.ink},
  track: {flex: 1, height: HEIGHT},
  step: {width: HEIGHT, height: HEIGHT, alignItems: 'center', justifyContent: 'center'},
  sign: {fontSize: 24, fontWeight: '700', color: COLORS.ink},
  signOff: {fontSize: 24, color: COLORS.faint},
  marks: {...StyleSheet.absoluteFillObject},
  rail: {
    position: 'absolute',
    left: INSET,
    right: INSET,
    top: (HEIGHT - RAIL) / 2,
    height: RAIL,
    backgroundColor: COLORS.ink,
  },
  tick: {
    position: 'absolute',
    top: (HEIGHT - TICK) / 2,
    width: RAIL,
    height: TICK,
    backgroundColor: COLORS.ink,
  },
  thumb: {
    position: 'absolute',
    top: (HEIGHT - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: COLORS.ink,
  },
});
