import React, {useState} from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import {COLORS, RADIUS, SPACE} from './theme';

// The first-run tour, as a carousel. Each step zooms into one control of the
// browse screen with a short title and a line on what it does and what to do
// with it (assets/help/tour-NN.png, drawn by scripts/draw_tour.py over a real
// screenshot in the sn-canvas style), so the app is introduced a step at a time
// rather than all at once. Two slides near the end cover making your own themes
// and saving a search as one (scripts/draw_whatsnew.py). The last slide is the
// whole annotated map (scripts/draw_overview.py) as a recap. The tour opens on its own the first
// time SuperDigest is used after an install (see HomeScreen) and from More >
// Help any time after. Images rather than drawn-in-code, so each label sits
// exactly on the control it names.
const SLIDES = [
  require('../../assets/help/tour-01.png'),
  require('../../assets/help/tour-02.png'),
  require('../../assets/help/tour-03.png'),
  require('../../assets/help/tour-04.png'),
  require('../../assets/help/tour-05.png'),
  require('../../assets/help/tour-06.png'),
  require('../../assets/help/tour-07.png'),
  require('../../assets/help/tour-08.png'),
  require('../../assets/help/whatsnew-01.png'),
  require('../../assets/help/whatsnew-02.png'),
  require('../../assets/help/overview-1.png'),
];

// How much of each screen axis a slide may use; the rest stays as margin.
const FIT_WIDTH = 0.84;
const FIT_HEIGHT = 0.66;

export default function HelpOverlay({
  onClose,
}: {
  onClose: () => void;
}): React.JSX.Element {
  const {width, height} = useWindowDimensions();
  const [step, setStep] = useState(0);
  const last = SLIDES.length - 1;

  // Size the slide from the image's own dimensions and the live screen size, so
  // it fits every device (Manta, Nomad) at the image's real aspect ratio.
  const source = Image.resolveAssetSource(SLIDES[step]);
  const scale = Math.min(
    (width * FIT_WIDTH) / source.width,
    (height * FIT_HEIGHT) / source.height,
  );
  const shown = {
    width: Math.round(source.width * scale),
    height: Math.round(source.height * scale),
  };

  const onNext = () => (step < last ? setStep(step + 1) : onClose());
  const onBack = () => setStep(current => Math.max(0, current - 1));

  return (
    <View style={styles.scrim} testID="superdigest-help">
      <Pressable
        style={StyleSheet.absoluteFill}
        testID="superdigest-help-scrim"
        onPress={onClose}
      />
      <View style={styles.card}>
        <Image
          source={SLIDES[step]}
          style={shown}
          resizeMode="contain"
          testID="superdigest-help-image"
        />
        <View style={styles.controls}>
          <Pressable
            testID="superdigest-help-back"
            onPress={onBack}
            disabled={step === 0}
            style={styles.ghost}>
            <Text style={step === 0 ? styles.ghostTextOff : styles.ghostText}>
              Back
            </Text>
          </Pressable>
          <Text style={styles.progress} testID="superdigest-help-progress">
            {step + 1} / {SLIDES.length}
          </Text>
          <View style={styles.rightControls}>
            {step === last ? null : (
              <Pressable
                testID="superdigest-help-skip"
                onPress={onClose}
                style={styles.ghost}>
                <Text style={styles.ghostText}>Skip</Text>
              </Pressable>
            )}
            <Pressable
              testID={step === last ? 'superdigest-help-done' : 'superdigest-help-next'}
              onPress={onNext}
              style={styles.primary}>
              <Text style={styles.primaryText}>
                {step === last ? 'Got it' : 'Next'}
              </Text>
            </Pressable>
          </View>
        </View>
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
  controls: {
    marginTop: SPACE.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  progress: {fontSize: 18, color: COLORS.muted},
  rightControls: {flexDirection: 'row', alignItems: 'center'},
  ghost: {paddingHorizontal: SPACE.lg, paddingVertical: SPACE.md},
  ghostText: {fontSize: 18, color: COLORS.ink, fontWeight: '600'},
  ghostTextOff: {fontSize: 18, color: COLORS.hair, fontWeight: '600'},
  primary: {
    backgroundColor: COLORS.ink,
    borderRadius: RADIUS,
    paddingHorizontal: SPACE.xl,
    paddingVertical: SPACE.md,
  },
  primaryText: {fontSize: 18, color: COLORS.paper, fontWeight: '600'},
});
