// effects/no-old-shorthand (docs/effects-plan.md, "Procs and peel abilities"): the peel abilities, the topping procs
// and the pizza perks speak one vocabulary, so the old shorthand can't come back:
//
// - the old builders: ab(), pr(), plus(), outbreak(), the one-letter and short ones (D, B, S, ST, FZ, K, M, C, EX, H,
//   SH, FR, T, STAT, TH, BL, By, F) and their namespaces (P.*, TRIG.*): Ability(…), Effect.*, Action.*, Target.*;
// - the removed kinds and wrappers: Effect.Proc, ProcTopping, Effect.OnSlam, Action.Ability, Action.Show, Action.Seq,
//   Action.Apply, Status.* (a trigger takes its actions as arguments; looks are the item's `look`);
// - the old data written out: an { e: 'dmg' … } effect, a { trigger, fx } part, a { t: 'every' } trigger;
// - an options object handed to a trigger (Effect.OnKill(…, { chance, when })): its options are chains
//   (.Scope, .Only, .Cap, .Nth, .OncePerWave, .Delay, .Outlives, .EvenIfDown; Every's .At, .Reset, .TicksWhile);
// - a hex colour in a look (Look.Burst(0xff5a3c), look: …): colours come from the palette, Colour.*;
// - anything named a lowercase `then` (a property, a method, a class member): it would make a declaration a thenable.
//
// Names are matched by spelling, in the files the config gives it (the items' declarations and the code that builds
// actions at run time), not in the art, whose one-letter helpers are its own.

const OLD_CALLS = new Set(['ab', 'pr', 'plus', 'outbreak', 'D', 'B', 'S', 'ST', 'FZ', 'K', 'M', 'C', 'EX', 'H', 'SH', 'FR', 'T', 'STAT', 'TH', 'BL', 'By', 'F']);
const OLD_NAMESPACES = new Set(['P', 'TRIG']);
const REMOVED = {
  Effect: new Set(['Proc', 'OnSlam']),
  Action: new Set(['Ability', 'Show', 'Seq', 'Apply']),
};
const OLD_FX = new Set(['dmg', 'burn', 'slow', 'stun', 'knock', 'mark', 'chain', 'execute', 'heal', 'shield', 'fresh', 'tips', 'stat', 'move', 'throw']);
const OLD_TRIGGERS = new Set(['active', 'auto', 'every', 'smack', 'kill', 'stomp', 'wave', 'always']);
/** The trigger kinds whose options are chains. */
const TRIGGERS = new Set([
  'Every', 'OnKill', 'OnSmack', 'OnSwing', 'OnCrit', 'OnStomp', 'WaveStart', 'WaveClear', 'WaveOpen', 'WaveClose', 'FrameStart', 'EachFrame',
  'OnPlaced', 'OnEnhanced', 'OnDestroyed', 'OnLost', 'Defend', 'Soften', 'Aura', 'Charged', 'OnLosses', 'PeelClock',
]);
const LOOK_BUILDERS = new Set(['Ability', 'Signature', 'NoButton', 'Outbreak']);

const keyOf = (p) => (p.type === 'Property' && !p.computed ? (p.key.type === 'Identifier' ? p.key.name : typeof p.key.value === 'string' ? p.key.value : null) : null);
const isHex = (n) => n.type === 'Literal' && typeof n.value === 'number' && /^0x[0-9a-f]{6}$/i.test(n.raw ?? '');

/** Every hex literal inside a node. */
function hexIn(node, out = []) {
  if (!node || typeof node.type !== 'string') return out;
  if (isHex(node)) out.push(node);
  for (const k of Object.keys(node)) {
    if (k === 'parent' || k === 'loc' || k === 'range') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((x) => hexIn(x, out));
    else if (v && typeof v.type === 'string') hexIn(v, out);
  }
  return out;
}

const noOldShorthand = {
  meta: {
    type: 'problem',
    docs: { description: 'Peel abilities, topping procs and pizza perks speak one vocabulary: no old shorthand, no wrappers, no options objects on triggers, no hex colours in looks.' },
    messages: {
      builder: '{{name}}(…) is the old shorthand: write it in the effects vocabulary (Ability, Effect.*, Action.*, Target.*: docs/effects-plan.md, "Procs and peel abilities").',
      namespace: '{{name}}.* is the old shorthand: write it in the effects vocabulary (Effect.*, Action.*, Target.*).',
      removed: '{{name}} is gone: a trigger takes its actions as arguments (Effect.OnKill(Unit.Chance(15), Action.…)), and its looks are the item\'s `look` (Look.For(Action.X, …)).',
      procTopping: 'ProcTopping is gone: a proc topping is a Topping whose effects are triggers, with a `look`.',
      oldData: 'An ability written out as the old data ({{what}}): declare it with Ability(…) and the effects vocabulary.',
      options: '{{name}} takes its options as chains (.Scope, .Only, .Cap, .Nth, .OncePerWave, .Delay, .Outlives, .EvenIfDown; Every: .At, .Reset, .TicksWhile), not an object.',
      hex: 'A hex colour in a look: name it in the palette (src/effects/colours.ts) and write Colour.{{hint}}.',
      then: 'Nothing is named a lowercase `then`: it makes the object a thenable (await would call it).',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const c = node.callee;
        if (c.type === 'Identifier') {
          if (OLD_CALLS.has(c.name)) context.report({ node: c, messageId: 'builder', data: { name: c.name } });
          if (c.name === 'ProcTopping') context.report({ node: c, messageId: 'procTopping' });
          if (LOOK_BUILDERS.has(c.name)) for (const h of node.arguments.flatMap((a) => hexIn(a))) context.report({ node: h, messageId: 'hex', data: { hint: 'X' } });
          return;
        }
        if (c.type !== 'MemberExpression' || c.computed || c.property.type !== 'Identifier' || c.object.type !== 'Identifier') return;
        const ns = c.object.name;
        const member = c.property.name;
        if (REMOVED[ns]?.has(member)) context.report({ node: c, messageId: 'removed', data: { name: `${ns}.${member}` } });
        if (ns === 'Status') context.report({ node: c, messageId: 'removed', data: { name: `Status.${member}` } });
        if (ns === 'Effect' && TRIGGERS.has(member) && node.arguments.some((a) => a.type === 'ObjectExpression')) context.report({ node: c, messageId: 'options', data: { name: `Effect.${member}` } });
        if (ns === 'Look') for (const h of node.arguments.flatMap((a) => hexIn(a))) context.report({ node: h, messageId: 'hex', data: { hint: 'X' } });
      },
      MemberExpression(node) {
        if (node.object.type === 'Identifier' && OLD_NAMESPACES.has(node.object.name) && !node.computed) context.report({ node: node.object, messageId: 'namespace', data: { name: node.object.name } });
      },
      ObjectExpression(node) {
        const keys = new Map(node.properties.map((p) => [keyOf(p), p]));
        const e = keys.get('e');
        if (e && e.value.type === 'Literal' && OLD_FX.has(e.value.value)) context.report({ node, messageId: 'oldData', data: { what: `{ e: '${e.value.value}' }` } });
        if (keys.has('trigger') && keys.has('fx')) context.report({ node, messageId: 'oldData', data: { what: '{ trigger, fx }' } });
        const t = keys.get('t');
        if (t && t.value.type === 'Literal' && OLD_TRIGGERS.has(t.value.value) && (keys.has('sec') || keys.has('p') || node.parent?.type === 'Property' && keyOf(node.parent) === 'trigger' || node.properties.length === 1)) context.report({ node, messageId: 'oldData', data: { what: `{ t: '${t.value.value}' }` } });
        const look = keys.get('look');
        if (look) for (const h of hexIn(look.value)) context.report({ node: h, messageId: 'hex', data: { hint: 'X' } });
        const th = keys.get('then');
        if (th) context.report({ node: th.key, messageId: 'then' });
      },
      MethodDefinition(node) {
        if (!node.computed && node.key.type === 'Identifier' && node.key.name === 'then') context.report({ node: node.key, messageId: 'then' });
      },
      PropertyDefinition(node) {
        if (!node.computed && node.key.type === 'Identifier' && node.key.name === 'then') context.report({ node: node.key, messageId: 'then' });
      },
    };
  },
};

export default noOldShorthand;
