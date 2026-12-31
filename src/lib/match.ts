// Works out which ingredient lines each step mentions, for cook mode.
export interface Section { heading: string; items: string[] }
interface Name { mods: string[]; head: string }
interface Item { line: string; section: string; names: Name[]; weak: string; finish: string }

const UNITS = new Set('cup tsp tbsp tbs teaspoon tablespoon lb oz pound ounce can packet pkg package bottle stick square quart qt pint piece slice pinch gram g kg ml clove-of'.split(' '))
const SIZES = new Set('small medium large extra thick heaping rounded about approx approximately around to'.split(' '))
// "vanilla extract" is usually just "vanilla" in the directions.
const WEAK = new Set('extract flavoring seed meal berry stick liqueur puree piece powder'.split(' '))
// Words that make it a different ingredient: brown sugar is not sugar.
const KINDS = new Set('brown powdered confectioner peanut coconut almond condensed evaporated cinnamon apple cream whole-wheat bread rice sour orange lemon lime'.split(' '))
const GROUPS: Record<string, string[]> = {
  nut: 'almond cashew pecan walnut hazelnut peanut nut'.split(' '),
  fruit: 'cranberry raisin apricot cherry date fruit'.split(' '),
  spice: 'cinnamon nutmeg allspice clove ginger cardamom cumin paprika cayenne'.split(' '),
  dry: 'flour cornmeal cocoa cornstarch soda baking-powder salt oat cinnamon nutmeg allspice clove ginger'.split(' '),
}

const singular = (w: string) =>
  w.endsWith('ies') ? w.slice(0, -3) + 'y' : /(ss|sh|ch|x)es$/.test(w) ? w.slice(0, -2) : /[^su]s$/.test(w) ? w.slice(0, -1) : w

function tokenize(text: string): string[] {
  const t = text.toLowerCase().replace(/[’']s\b/g, '').replace(/oatmeal/g, 'oats').replace(/-/g, ' ').replace(/baking powder/g, 'baking-powder').replace(/baking soda/g, 'soda')
    .replace(/whole wheat/g, 'whole-wheat').replace(/all[- ]purpose/g, 'plain')
  return (t.match(/[a-zà-ÿ]+(?:-[a-zà-ÿ]+)*|[.,;:()&]|\d+/g) ?? []).map((w) => singular(w))
}

function parse(line: string, section: string): Item {
  let s = line.toLowerCase().replace(/^(zest|juice) (?:from|of) \S+ (\w+)/, '$2 $1').replace(/\([^)]*\)/g, ' ').replace(/(,| for | from | plus | separated| beaten| chopped (?=fine)).*$/, '')
  // "2 cups fresh, frozen or canned corn": the name comes after the comma.
  if (/(fresh|frozen|dried|canned)$/.test(s.trim())) s = line.toLowerCase().replace(/\([^)]*\)/g, ' ').split(/ or |,/).at(-1)!
  if (/ of /.test(s)) s = s.replace(/^.* of /, '')
  let weak = ''
  const names = s.split(/ or /).flatMap((part) => {
    const w = tokenize(part).filter((x) => /[a-z]/.test(x))
    while (w.length > 1 && (UNITS.has(w[0]) || SIZES.has(w[0]))) w.shift()
    if (w.length > 1 && WEAK.has(w.at(-1)!)) weak = w.pop()!
    return w.length ? [{ head: w.at(-1)!, mods: w.slice(0, -1) }] : []
  })
  const finish = line.toLowerCase().match(/for (roll|dust|brush|sprinkl|garnish|top)/)?.[1] ?? ''
  return { line, section, names, weak, finish }
}

const clean = (h: string) => h.toLowerCase().replace(/^for (the )?/, '').trim()

export function matchSteps(ingredients: Section[], steps: Section[]): string[][][] {
  const usable = ingredients.filter((s) => !/replace|substitut/i.test(s.heading))
  const all = usable.flatMap((s) => s.items.filter((l) => !/^(substitute|replace)/i.test(l)).map((l) => parse(l, clean(s.heading))))
  const headings = [...new Set(all.map((i) => i.section).filter(Boolean))]
  const stepHeadings = steps.map((s) => clean(s.heading)).filter(Boolean)
  const namedIn = (low: string) => headings.filter((x) => new RegExp(`(for|make) (the |a )?${x.replace(/\W/g, '.')}|${x.replace(/\W/g, '.')} ingredients`).test(low))
  const used = new Set<Item>()

  return steps.map((section) => {
    const h = clean(section.heading)
    const base = headings.includes(h)
      ? all.filter((i) => i.section === h)
      : all.filter((i) => !stepHeadings.includes(i.section))
    // Sugar or salt the directions never name is assumed to go in with the dry ingredients or spices.
    const unnamed = (i: Item) => i.names.some((n) => /^(sugar|salt)$/.test(n.head) && !section.items.some((s) => {
      const about = namedIn(s.toLowerCase())
      return s.toLowerCase().includes(n.head) && (about.length !== 1 || about[0] === i.section)
    }))
    return section.items.map((step) => {
      const low = step.toLowerCase()
      const named = namedIn(low)
      const scope = (named.length === 1 ? base.filter((i) => i.section === named[0]) : base).filter((i) => !i.finish || low.includes(i.finish))
      // When two sections both list, say, milk, prefer the section this step is about.
      const mentioned = headings.filter((x) => low.includes(x))
      const focus = named.length === 1 ? named[0] : mentioned.length === 1 ? mentioned[0] : ''
      const hit = new Set<Item>()
      const add = (list: Item[]) => list.forEach((i) => hit.add(i))
      const heads = (i: Item) => i.names.map((n) => n.head)

      const first = low.match(/first (\d+) ingredients/)
      if (first) add(scope.slice(0, Number(first[1])))
      if (/\b(all|filling|topping) (the )?ingredients(?! are)/.test(low)) add(scope)
      if (/(remaining|other) ingredients/.test(low)) add(scope.filter((i) => !used.has(i)))
      const dry = scope.filter((i) => heads(i).some((x) => GROUPS.dry.includes(x)) || unnamed(i))
      if (/dry ingredients/.test(low) && !/flour/.test(low) && !dry.some((i) => used.has(i))) add(dry)

      const w = tokenize(low.replace(/greased? and flour/g, 'grease').replace(/\bbutter (?=a |an |\d)/g, '')
        .replace(/\bcream (?=(the |together )?(butter|shortening|sugar)|together|cocoa)/g, '')
        .replace(/\w+ \w+-\w+ \w+ mixture/g, 'mixture')
        .replace(/vanilla (?=ice cream|greek)/g, '').replace(/ice cream|whipped cream|cooking spray|pie plate/g, ' . '))
      const plural = new Set((low.match(/[a-z]+s\b/g) ?? []).map(singular))
      w.forEach((word, i) => {
        const next = WEAK.has(w[i + 1]) ? w[i + 2] : w[i + 1]
        if (/^(mixture|batter|dough|sauce|buttercream|ball)$/.test(next ?? '')) return
        if (word === 'cinnamon' && next === 'sugar') return
        if (scope.some((x) => x.names.some((n) => n.head === w[i + 1] && n.mods.includes(word)))) return
        if ((word === 'nut' || word === 'fruit' || word === 'spice') && plural.has(word) || word === 'fruit')
          add(scope.filter((x) => heads(x).some((n) => GROUPS[word].includes(n)) || (word === 'spice' && unnamed(x))))
        if (plural.has(word)) add(scope.filter((x) => x.weak === word && word !== 'piece'))
        const cands = scope.flatMap((x) => x.names.filter((n) => n.head === word).map((n) => {
          let score = 0
          for (let j = i - 1; j >= Math.max(0, i - 3) && n.mods.includes(w[j]); j--) score++
          return { x, n, score }
        }))
        if (!cands.length) return
        const prefer = (list: Item[]) => {
          const near = list.filter((x) => (x.finish ? low.includes(x.finish) : x.section === focus))
          const finishing = near.filter((x) => x.finish)
          add(finishing.length ? finishing : near.length ? near : list)
        }
        const best = Math.max(...cands.map((c) => c.score))
        if (best > 0) return prefer(cands.filter((c) => c.score === best).map((c) => c.x))
        if (KINDS.has(w[i - 1])) return
        if (/^(juice|zest)$/.test(word) && cands.every((c) => c.n.mods.length)) return
        const plain = cands.filter((c) => !c.n.mods.some((m) => KINDS.has(m)))
        prefer((plain.length && !(word === 'flour' && plural.has(word)) ? plain : cands).map((c) => c.x))
      })
      hit.forEach((i) => used.add(i))
      return scope.filter((i) => hit.has(i)).map((i) => i.line)
    })
  })
}
