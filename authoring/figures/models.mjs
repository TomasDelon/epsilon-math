/** Independently authored review fixtures. Coordinates and domains are mathematical. */
export const models = Object.freeze({
  parabola: {
    id: 'parabola', title: 'Quadratic function', formula: String.raw`f(x)=(x-1)(x-3)`,
    domain: { kind: 'real' }, coefficients: [1, -4, 3], roots: [1, 3], vertex: [2, -1],
    range: { kind: 'interval', lower: -1, upper: null, lowerClosed: true, upperClosed: false },
    viewport: { x: [-0.5, 4.5], y: [-1.7, 4.3] }, plottedDomain: [-0.2, 4.2],
    evaluate: x => (x - 1) * (x - 3),
    questionAlt: 'An upward-opening parabola on labelled coordinate axes. Read its intercepts and turning point from the graph.',
    correctionAlt: 'The parabola crosses the x-axis at 1 and 3. Its minimum is the vertex (2, minus 1).',
  },
  sequence: {
    id: 'sequence', title: 'Geometric sequence', formula: String.raw`u_n=3\left(\frac12\right)^n`,
    domain: { kind: 'integers', minimum: 0 }, initial: 3, ratio: 0.5, limit: 0,
    viewport: { x: [-0.5, 6.5], y: [-0.3, 3.8] }, indices: [0, 1, 2, 3, 4, 5, 6],
    evaluate: n => 3 * (0.5 ** n),
    questionAlt: 'Seven separate points of a geometric sequence, indexed from n equals 0. The points are not joined.',
    correctionAlt: 'The sequence starts at index 0 with value 3 and halves each time. At index 4, u subscript 4 equals 3 over 16.',
  },
  tangent: {
    id: 'tangent', title: 'Tangent to a curve', formula: String.raw`f(x)=x^2`,
    domain: { kind: 'real' }, coefficients: [1, 0, 0], point: [1, 1], slope: 2,
    tangentCoefficients: [2, -1], viewport: { x: [-0.6, 2.6], y: [-1.5, 4.6] },
    plottedDomain: [-0.5, 2.05], tangentDomain: [-0.15, 2.5],
    evaluate: x => x * x, derivative: x => 2 * x, tangent: x => 2 * x - 1,
    questionAlt: 'The curve y equals x squared, and its straight tangent at the marked point (1, 1). Find the equation of the tangent.',
    correctionAlt: 'The tangent at (1, 1) has slope 2. A run of 1 gives a rise of 2. Its equation is y equals 2x minus 1.',
  },
});

export const palette = Object.freeze({
  light: { surface: '#ffffff', text: '#20282c', muted: '#69767c', line: '#e1e6e9', accent: '#745300', accentFill: '#f4c51d', soft: '#fff6cd' },
  dark: { surface: '#192124', text: '#edf1f0', muted: '#a0aeb0', line: '#344044', accent: '#ffe28a', accentFill: '#f6cb35', soft: '#403619' },
});

/** Functions are deliberately excluded from the shipped evidence manifest. */
export function serializableModels() {
  return JSON.parse(JSON.stringify(models));
}
