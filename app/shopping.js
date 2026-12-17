export const units = [
  "pcs",
  "g",
  "kg",
  "oz",
  "lb",
  "ml",
  "L",
  "cup",
  "tbsp",
  "tsp",
  "clove",
  "slice",
  "pack",
];
const defaults = {
  pasta: { Pasta: 200, Tomatoes: 2, Pesto: "3 tbsp", Parmesan: 40, Basil: 10 },
  pancakes: {
    Flour: 180,
    Eggs: 2,
    Milk: "250 ml",
    Berries: 100,
    Honey: "2 tbsp",
  },
  salmon: {
    Salmon: 350,
    Tomatoes: 2,
    Zucchini: 1,
    Garlic: "2 clove",
    Lemon: 1,
  },
  soup: { Pumpkin: 600, Cream: "150 ml", Garlic: "2 clove", Oil: "1 tbsp" },
  pizza: { Flour: 250, Tomatoes: 3, Mozzarella: 150, Basil: 10, Yeast: 5 },
  toast: { Bread: "2 slice", Avocado: 1, Eggs: 2, Salt: "0.25 tsp" },
  salad: { Lettuce: 150, Carrots: 2, Tomatoes: 2, Oil: "1 tbsp" },
  burger: {
    Bun: 2,
    "Ground beef": 300,
    Cheddar: "2 slice",
    Tomatoes: 1,
    Lettuce: 40,
  },
};
export function amount(r, x) {
  const found = r.amounts?.find(([n]) => n === x);
  if (found) return found.slice(1);
  const v =
    Object.hasOwn(defaults, r.id) && Object.hasOwn(defaults[r.id], x)
      ? defaults[r.id][x]
      : 1;
  if (typeof v === "string") {
    const [n, u] = v.split(" ");
    return [Number(n), u];
  }
  return [v, v >= 5 ? "g" : "pcs"];
}
export function prepare(d) {
  const recipes = d.recipes.map((r) => {
    const items =
      r.id === "burger" && !r.amounts
        ? r.items.map((x) => (x === "Beef" ? "Ground beef" : x))
        : r.items;
    return { ...r, items, amounts: items.map((x) => [x, ...amount(r, x)]) };
  });
  const chosen = recipes.filter((r) => d.plan.includes(r.id));
  const extras = d.extras ?? [];
  const extraNames = new Set(extras.map(([name]) => name));
  const totals = new Map();
  for (const r of [...chosen, { amounts: extras }])
    for (const [name, n, unit] of r.amounts) {
      if (r.id && d.pantry.includes(name) && extraNames.has(name)) continue;
      const [factor, u] = { kg: [1000, "g"], L: [1000, "ml"], lb: [16, "oz"] }[
        unit
      ] || [1, unit];
      if (!totals.has(name)) totals.set(name, new Map());
      const row = totals.get(name);
      row.set(u, (row.get(u) || 0) + n * factor);
    }
  const shopping = Array.from(totals, ([name, values]) => ({
    name,
    quantity: Array.from(
      values,
      ([u, n]) =>
        +n.toFixed(3) +
        " " +
        (n > 1 && ["clove", "slice", "pack", "cup"].includes(u) ? u + "s" : u),
    ).join(" + "),
    inPantry: d.pantry.includes(name) && !extraNames.has(name),
    checked: d.checked.includes(name),
  }));
  return { ...d, recipes, shopping, extras, note: d.note ?? "" };
}
