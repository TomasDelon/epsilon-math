import { models, palette } from './models.mjs';

/** Build scenes with the recovered engine API, without copying its implementation. */
export function createScene(api, id, state, theme) {
  if (!Object.hasOwn(models, id) || !['question', 'correction'].includes(state) || !Object.hasOwn(palette, theme)) {
    throw new Error('Unknown figure variant.');
  }
  const { circle, el, group, label, line, plane, plot } = api;
  const model = models[id];
  const colors = palette[theme];
  const corrected = state === 'correction';
  const prefix = `epsilon-${id}-${state}-${theme}`;
  const { x: [xMin, xMax], y: [yMin, yMax] } = model.viewport;
  const bounds = { left: 48, right: 392, top: 24, bottom: 212 };
  const xUnit = (bounds.right - bounds.left) / (xMax - xMin);
  const yUnit = (bounds.bottom - bounds.top) / (yMax - yMin);
  const origin = [bounds.left - xMin * xUnit, bounds.top + yMax * yUnit];
  const project = plane(origin, xUnit, yUnit);
  const clip = `${prefix}-plot`;
  const children = [el('defs', {}, [el('clipPath', { id: clip }, [el('rect', {
    x: bounds.left, y: bounds.top, width: bounds.right - bounds.left, height: bounds.bottom - bounds.top,
  })])])];
  const drawing = [];
  const thin = { stroke: colors.line, 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' };
  const axis = { stroke: colors.muted, 'stroke-width': 1.15, 'vector-effect': 'non-scaling-stroke' };
  const labelOptions = { fontSize: 16, attrs: { color: colors.muted, fill: colors.muted, stroke: 'none' } };
  const noteOptions = { fontSize: 17, attrs: { color: colors.text, fill: colors.text, stroke: 'none' } };
  const accentNote = { ...noteOptions, attrs: { color: colors.accent, fill: colors.accent, stroke: 'none' } };
  const curve = { fill: 'none', stroke: colors.text, 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' };
  const point = (at, attrs = {}) => circle(...project(at), 4.3, { fill: colors.accentFill, stroke: colors.text, 'stroke-width': 1.4, 'vector-effect': 'non-scaling-stroke', ...attrs });
  const tickLabel = (tex, at, dx, dy, opts = labelOptions) => label(tex, project(at)[0] + dx, project(at)[1] + dy, opts);
  const xTicks = id === 'sequence' ? [0, 1, 2, 3, 4] : id === 'tangent' ? [0, 1, 2] : [0, 1, 2, 3, 4];
  const yTicks = id === 'sequence' ? [1, 2, 3] : id === 'tangent' ? [-1, 1, 2, 3, 4] : [-1, 1, 2, 3, 4];
  for (const x of xTicks) {
    if (x !== 0) drawing.push(line(...project([x, yMin]), ...project([x, yMax]), thin));
  }
  for (const y of yTicks) drawing.push(line(...project([xMin, y]), ...project([xMax, y]), thin));
  drawing.push(line(...project([xMin, 0]), ...project([xMax, 0]), axis));
  drawing.push(line(...project([0, yMin]), ...project([0, yMax]), axis));
  for (const x of xTicks) {
    const [px, py] = project([x, 0]);
    drawing.push(line(px, py - 3, px, py + 3, axis));
    children.push(label(String(x), px + (x === 0 ? -9 : 0), py + 20, labelOptions));
  }
  for (const y of yTicks) {
    const [px, py] = project([0, y]);
    drawing.push(line(px - 3, py, px + 3, py, axis));
    children.push(label(String(y), px - 9, py + 5, { ...labelOptions, anchor: 'end' }));
  }
  children.push(label(id === 'sequence' ? 'n' : 'x', bounds.right + 10, origin[1] + 5, labelOptions));
  children.push(label(id === 'sequence' ? 'u_n' : 'y', origin[0], bounds.top - 10, labelOptions));

  if (id === 'parabola') {
    drawing.push(plot({ fn: model.evaluate, domain: model.plottedDomain, segments: 176, project, precision: 3 }, { ...curve, 'data-role': 'function-curve' }));
    if (corrected) {
      drawing.push(line(...project([2, 0]), ...project(model.vertex), { ...axis, stroke: colors.accent, 'stroke-dasharray': '4 4' }));
      for (const root of model.roots) drawing.push(point([root, 0], { 'data-role': 'root', 'data-math-x': root, 'data-math-y': 0 }));
      drawing.push(point(model.vertex, { 'data-role': 'vertex', 'data-math-x': 2, 'data-math-y': -1 }));
      children.push(tickLabel('(2,-1)', model.vertex, 10, 28, { ...accentNote, anchor: 'start' }));
      children.push(label(String.raw`x=1,\;3`, 260, 38, { ...accentNote, anchor: 'start' }));
    }
  }
  if (id === 'sequence') {
    for (const n of model.indices) {
      drawing.push(point([n, model.evaluate(n)], { r: corrected && (n === 0 || n === 4) ? 5.2 : 3.5, fill:corrected && n!==0 && n!==4?colors.muted:colors.accentFill, 'data-role': 'sequence-point', 'data-index': n, 'data-math-x': n, 'data-math-y': model.evaluate(n) }));
    }
    if (corrected) {
      children.push(tickLabel('u_0=3',[0,model.evaluate(0)],12,-12,{...accentNote,anchor:'start'}));
      children.push(label(String.raw`r=\frac12`, 255, 54, { ...noteOptions, anchor: 'start' }));
      drawing.push(line(...project([4, model.evaluate(4)]), ...project([4, 0.9]), { ...axis, stroke: colors.accent, 'stroke-dasharray': '3 3' }));
      children.push(tickLabel(String.raw`u_4=\frac3{16}`,[4,0.9],-8,-10,{...accentNote,anchor:'end'}));
    }
  }
  if (id === 'tangent') {
    drawing.push(plot({ fn: model.evaluate, domain: model.plottedDomain, segments: 153, project, precision: 3 }, { ...curve, 'data-role': 'function-curve' }));
    drawing.push(line(...project([model.tangentDomain[0], model.tangent(model.tangentDomain[0])]), ...project([model.tangentDomain[1], model.tangent(model.tangentDomain[1])]), {
      ...curve, stroke: colors.accent, 'stroke-width': 2, 'stroke-dasharray': corrected ? undefined : '6 4', 'data-role': 'tangent-line',
    }));
    drawing.push(point(model.point, { 'data-role': 'tangent-point', 'data-math-x': 1, 'data-math-y': 1 }));
    children.push(tickLabel('(1,1)', model.point, -12, -14, { ...noteOptions, anchor: 'end' }));
    if (corrected) {
      drawing.push(line(...project([1, 1]), ...project([2, 1]), { ...axis, stroke: colors.accent, 'stroke-dasharray': '3 3', 'data-role': 'slope-run' }));
      drawing.push(line(...project([2, 1]), ...project([2, 3]), { ...axis, stroke: colors.accent, 'stroke-dasharray': '3 3', 'data-role': 'slope-rise' }));
      children.push(tickLabel('1', [1.5, 1], 0, 19, accentNote));
      children.push(tickLabel('2', [2, 2], 12, 5, accentNote));
      children.push(label(String.raw`y=2x-1`, 114, 39, { ...accentNote, anchor: 'start' }));
    }
  }

  // Draw the clipped mathematical objects first and the labels afterwards.
  children.splice(1, 0, group(drawing, { 'clip-path': `url(#${clip})` }));
  return {
    viewBox: [0, 0, 420, 240],
    title: model.title,
    description: corrected ? model.correctionAlt : model.questionAlt,
    attrs: { fill: 'none', color: colors.text, 'data-figure': id, 'data-state': state, 'data-theme': theme },
    children,
  };
}
