// Shared design tokens for the SuperDigest UI. The device is e-ink: no colour,
// no animation, high contrast, large touch targets, generous type. Every screen
// builds its StyleSheet from these so the app reads as one designed surface
// rather than a set of plain lists.

export const COLORS = {
  ink: '#000000',
  paper: '#ffffff',
  muted: '#555555',
  line: '#000000',
  hair: '#d9d9d9',
  fill: '#f1f1f1',
} as const;

export const SPACE = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const RADIUS = 10;

// Left navigation rail width, a quarter of the screen like the Digest app.
export const RAIL_WIDTH = 300;
