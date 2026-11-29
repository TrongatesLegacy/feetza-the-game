// effects/typed-pizza-names (docs/effects-plan.md, "Pizzas declared like toppings"): no hand-typed name in a pizza's
// definition or in a check on one. A pizza is declared with the Pizza builder (src/data/pizzaDefs.ts) and every name it
// gives is typed (src/data/pizzaNames.ts, src/data/toppingArt.ts):
//
//   id: PizzaId.Margherita          not id: 'margherita'           (no fix: the key is the pizza's name)
//   perk: PizzaPerk.Damage          not perk: 'damage'             (fixable)
//   shape: Shape.Round, base: Base.Tomato, route: Route.Pizzeria   (fixable)
//   toppings: [ToppingArt.Basil]    not toppings: ['basil']        (fixable)
//   crust: Crust('#d9963f')         not crust: '#d9963f'           (fixable: the colour checked as it's made)
//
// and in checks anywhere: p.route === 'rare', case 'pizzeria': on a route, p.shape !== 'square', p.base === 'choc',
// p.route ?? 'special' (fixable when the name is in scope). A milestone's prize (an object with an id, a name and a
// `pizza`) names it with PizzaId too. A pizza written as a bare object literal (an id, a perk and a shape, outside the
// builder) is reported: it would skip the builder's checks and its generated text.
//
// What it can't see without type information: a pizza id passed as an argument (PIZZA_BY_ID['margherita'], a lineup's
// list), compared through a local, or a shape or base compared on something that isn't a pizza with the same
// spelling: TypeScript accepts the string there, so those rely on review.

import { Base, PizzaPerk, Route, Shape } from '../../src/data/pizzaNames.ts';
import { ToppingArt } from '../../src/data/toppingArt.ts';

/** The small names: field → its holder and the names it takes (read from src/data/pizzaNames.ts itself, a leaf module
 *  Node loads with its types stripped, so they can't drift). */
const NAMES = {
  shape: { holder: 'Shape', table: Shape },
  base: { holder: 'Base', table: Base },
  route: { holder: 'Route', table: Route },
};
/** A typed name's key for its string ('greenPepper' → 'GreenPepper'), from its table (undefined: not one of them). */
const keyOf = (table, value) => Object.keys(table).find((k) => table[k] === value);
const isStr = (n) => n?.type === 'Literal' && typeof n.value === 'string';
const propName = (p) => (p.type === 'Property' && !p.computed ? (p.key.type === 'Identifier' ? p.key.name : typeof p.key.value === 'string' ? p.key.value : null) : null);

/** Is the name visible at the node (an import or a local)? */
function inScope(sc, node, name) {
  for (let s = sc.getScope(node); s; s = s.upper) if (s.set.has(name)) return true;
  return false;
}

/** A pizza's definition: the Pizza builder's argument. */
const isBuilderArg = (obj) => obj.parent?.type === 'CallExpression' && obj.parent.arguments[0] === obj && obj.parent.callee.type === 'Identifier' && obj.parent.callee.name === 'Pizza';
/** A pizza written as a bare object (an id, a perk and a shape). */
function isBarePizza(obj) {
  if (obj.type !== 'ObjectExpression' || isBuilderArg(obj)) return false;
  const keys = new Set(obj.properties.map(propName));
  return keys.has('id') && keys.has('perk') && keys.has('shape');
}
/** A milestone: an object with an id, a name and a pizza. */
function isMilestone(obj) {
  const keys = new Set(obj.properties.map(propName));
  return keys.has('id') && keys.has('name') && keys.has('pizza');
}

/** The spellings of a pizza (p, pz, pizza, q, a type, x.type): a shape or a base compared on one of these is a pizza's
 *  (other things have shapes too: a head, a backdrop). */
const PIZZA_NAMES = /^(p|pz|q|pizza|type)$/;
const isPizzaRead = (o) => (o.type === 'Identifier' && PIZZA_NAMES.test(o.name)) || (o.type === 'MemberExpression' && !o.computed && o.property.type === 'Identifier' && o.property.name === 'type');

/** What a compared value is: `x.route` (anything's), `p.shape`, `p.base` (a pizza's) → its field. */
function comparedField(n) {
  if (n.type === 'ChainExpression') n = n.expression;
  if (n.type !== 'MemberExpression' || n.computed || n.property.type !== 'Identifier' || !NAMES[n.property.name]) return null;
  const f = n.property.name;
  return f === 'route' || isPizzaRead(n.object) ? f : null;
}

export default {
  meta: {
    type: 'problem',
    fixable: 'code',
    docs: { description: "No hand-typed names in pizza definitions and checks: use the typed names (PizzaId, PizzaPerk, Shape, Base, Route, ToppingArt, Crust())." },
    messages: {
      typed: 'Hand-typed {{text}}: use {{fix}}.',
      bare: 'A pizza written as a bare object: declare it with Pizza({ … }) (src/data/pizzaDefs.ts).',
    },
    schema: [],
  },
  create(context) {
    const sc = context.sourceCode;
    const report = (lit, fix, holder) =>
      context.report({ node: lit, messageId: 'typed', data: { text: sc.getText(lit), fix }, fix: holder && inScope(sc, lit, holder) ? (fixer) => fixer.replaceText(lit, fix) : null });
    const named = (lit, field) => {
      const t = NAMES[field];
      const k = keyOf(t.table, lit.value);
      if (k) report(lit, `${t.holder}.${k}`, t.holder);
    };
    /** A hand-typed perk or topping picture: fixed to its key when it's one, reported as is when it isn't (a typo). */
    const typed = (lit, holder, table) => {
      const k = keyOf(table, lit.value);
      report(lit, k ? `${holder}.${k}` : `${holder}.<one of src/data/${holder === 'ToppingArt' ? 'toppingArt' : 'pizzaNames'}.ts>`, k ? holder : null);
    };
    return {
      ObjectExpression(obj) {
        if (isBarePizza(obj)) context.report({ node: obj, messageId: 'bare' });
        if (isMilestone(obj)) {
          const prize = obj.properties.find((p) => propName(p) === 'pizza');
          if (prize && isStr(prize.value)) report(prize.value, 'PizzaId.<its name>', null);
        }
        if (!isBuilderArg(obj)) return;
        for (const p of obj.properties) {
          const field = propName(p);
          const v = p.value;
          if (field === 'id' && isStr(v)) report(v, 'PizzaId.<its name>', null);
          else if (field === 'perk' && isStr(v)) typed(v, 'PizzaPerk', PizzaPerk);
          else if (NAMES[field] && isStr(v)) named(v, field);
          else if (field === 'crust' && isStr(v)) report(v, `Crust(${sc.getText(v)})`, 'Crust');
          else if (field === 'toppings' && v.type === 'ArrayExpression') for (const el of v.elements) if (isStr(el)) typed(el, 'ToppingArt', ToppingArt);
        }
      },
      BinaryExpression(node) {
        if (!['===', '!==', '==', '!='].includes(node.operator)) return;
        for (const [a, b] of [
          [node.left, node.right],
          [node.right, node.left],
        ]) {
          const field = isStr(b) ? comparedField(a) : null;
          if (field) named(b, field);
        }
      },
      SwitchCase(node) {
        const field = node.test && isStr(node.test) ? comparedField(node.parent.discriminant) : null;
        if (field) named(node.test, field);
      },
      LogicalExpression(node) {
        const field = node.operator === '??' && isStr(node.right) ? comparedField(node.left) : null;
        if (field) named(node.right, field);
      },
    };
  },
};
