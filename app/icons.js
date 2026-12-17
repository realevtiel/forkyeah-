export const food = {
  Tomatoes: "🍅",
  Eggs: "🥚",
  Milk: "🥛",
  Flour: "🌾",
  Salt: "🧂",
  Garlic: "🧄",
  Oil: "🫗",
  Avocado: "🥑",
  Pasta: "🍝",
  Pesto: "🌿",
  Parmesan: "🧀",
  Basil: "🌱",
  Berries: "🫐",
  Honey: "🍯",
  Salmon: "🐟",
  Zucchini: "🥒",
  Lemon: "🍋",
  Pumpkin: "🎃",
  Cream: "🥛",
  Mozzarella: "🧀",
  Yeast: "🫧",
  Bread: "🍞",
  Lettuce: "🥬",
  Carrots: "🥕",
  Bun: "🥯",
  Beef: "🥩",
  Cheddar: "🧀",
};
Object.assign(food, {
  Steak: "🥩",
  Chicken: "🍗",
  Turkey: "🦃",
  Bacon: "🥓",
  Pork: "🥩",
  Shrimp: "🍤",
  Fish: "🐟",
  Tuna: "🐟",
  Rice: "🍚",
  Butter: "🧈",
  Cheese: "🧀",
  Potatoes: "🥔",
  Onions: "🧅",
  Peppers: "🫑",
  Chili: "🌶️",
  Mushrooms: "🍄",
  Peas: "🫛",
  Broccoli: "🥦",
  Beans: "🫘",
  Spinach: "🥬",
  Cucumber: "🥒",
  Corn: "🌽",
  Olives: "🫒",
  Apple: "🍎",
  Strawberries: "🍓",
  Banana: "🍌",
  Orange: "🍊",
  Chocolate: "🍫",
  Sugar: "🍬",
  Peanuts: "🥜",
  Coffee: "☕",
  Herbs: "🌿",
  Sauce: "🥫",
  Spices: "🧂",
  Other: "🥣",
});
export function icon(name, icons = []) {
  const custom = icons.find(([n]) => n === name);
  if (custom) return custom[1];
  const words = name.toLowerCase().split(/[^a-z]+/);
  const stem = (w) =>
    w.replace(/ies$/, "y").replace(/oes$/, "o").replace(/s$/, "");
  return (
    (Object.hasOwn(food, name) ? food[name] : null) ||
    Object.entries(food).find(([k]) =>
      words.some((w) => stem(w) === stem(k.toLowerCase())),
    )?.[1] ||
    "🥣"
  );
}
