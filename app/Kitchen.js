"use client";
import { amount, units } from "./shopping";
import { food, icon } from "./icons";
import { useState, useEffect } from "react";
import {
  LogOut,
  Skull,
  BookOpen,
  ShoppingBasket,
  Refrigerator,
  Search,
  Plus,
  Check,
  Clock3,
  Heart,
  ArrowUpDown,
  ChevronDown,
  ChefHat,
  X,
  Pencil,
  Copy,
  Trash2,
  Download,
} from "lucide-react";
const unique = (a) => [...new Set(a)];
const pages = ["Recipes", "Pantry", "Shopping"];
const icons = [BookOpen, Refrigerator, ShoppingBasket];
const norm = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");
export default function Kitchen({ user }) {
  const [d, set] = useState(),
    [page, go] = useState(0),
    [query, Q] = useState(""),
    [cat, C] = useState(""),
    [ready, R] = useState(false),
    [sort, S] = useState(""),
    [modal, M] = useState(),
    [error, E] = useState(""),
    [busy, B] = useState(false);
  useEffect(() => {
    function route() {
      go(Math.max(0, ["", "#pantry", "#shopping"].indexOf(location.hash)));
      Q("");
      M(null);
    }
    route();
    async function load() {
      try {
        const res = await fetch("/api/data");
        if (
          res.status === 401 ||
          (res.ok && res.headers.get("X-Profile") !== user)
        ) {
          location.reload();
          return;
        }
        const value = await res.json();
        if (!res.ok) {
          E("Couldn’t load recipes. " + (value?.error || "Please retry."));
          return;
        }
        E((old) => (old.startsWith("Couldn’t load recipes.") ? "" : old));
        set((old) => (!old || old.version < value.version ? value : old));
      } catch {
        E("Couldn’t load recipes. Check your connection.");
      }
    }
    load();
    const timer = setInterval(load, 5000);
    window.addEventListener("focus", load);
    window.addEventListener("hashchange", route);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", load);
      window.removeEventListener("hashchange", route);
    };
  }, [user]);
  async function save(change) {
    if (busy) return;
    B(true);
    E("");
    const next = { ...d, catalog: all, ...change, version: d.version + 1 };
    next.checked = next.checked.filter(
      (x) =>
        next.recipes.some(
          (r) => next.plan.includes(r.id) && r.items.includes(x),
        ) && !next.pantry.includes(x),
    );
    try {
      const res = await fetch("/api/data", {
        method: "PUT",
        headers: { "Content-Type": "application/json", "X-Profile": user },
        body: JSON.stringify(next),
      });
      if ([401, 403].includes(res.status)) {
        location.reload();
        return;
      }
      if (res.status === 409) {
        set(await (await fetch("/api/data")).json());
        M(null);
        throw Error("The list has changed. Please try again.");
      }
      if (!res.ok) throw Error("Couldn’t save changes. Check the fields.");
      set(await res.json());
      M(null);
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  if (!d) return <main>{error || "Loading recipes…"}</main>;
  const { recipes, pantry, plan, checked } = d;
  const all = unique([
    ...(d.catalog || []),
    ...(!d.catalog ? ["Steak", "Ground beef"] : []),
    ...recipes.flatMap((r) => r.items),
    ...pantry,
  ]);
  const have = (x) => pantry.includes(x);
  const toggle = (a, x) =>
    a.includes(x) ? a.filter((i) => i !== x) : [...a, x];
  const types = unique(recipes.map((r) => r.type));
  const selected = recipes.filter((r) => plan.includes(r.id));
  const ingredients = unique(selected.flatMap((r) => r.items));
  const missing = ingredients.filter((x) => !have(x));
  const qty = (x) => d.shopping?.find((row) => row.name === x)?.quantity;
  const list =
    selected.map((r) => r.name).join(", ") +
    "\n\nTo buy\n" +
    missing
      .map((x) => (checked.includes(x) ? "☑ " : "☐ ") + x + " — " + qty(x))
      .join("\n") +
    "\n\nIn the pantry\n" +
    ingredients.filter(have).join(", ");
  const shown = recipes
    .filter(
      (r) =>
        (!cat || cat === r.type) &&
        (!ready || r.items.every(have)) &&
        norm([r.name, ...r.items].join(" ")).includes(norm(query)),
    )
    .sort((a, b) =>
      sort === "time"
        ? a.time - b.time
        : sort === "rating"
          ? b.a + b.b - a.a - a.b
          : sort === "name"
            ? a.name.localeCompare(b.name, "en")
            : 0,
    );
  function rating(r, k) {
    return (
      <div className={"rating " + k}>
        <span>{k === "a" ? "Alex" : "Rayne"}</span>
        <div>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              disabled={k !== (user === "Alex" ? "a" : "b")}
              title={(k === "a" ? "Alex" : "Rayne") + " · " + i + " out of 5"}
              onClick={() =>
                save({
                  recipes: recipes.map((x) =>
                    x.id === r.id ? { ...x, [k]: i } : x,
                  ),
                })
              }
            >
              <Heart
                size={17}
                fill="currentColor"
                className={i > r[k] ? "off" : ""}
              />
            </button>
          ))}
        </div>
      </div>
    );
  }
  function pick(r) {
    return (
      <button
        aria-label={
          plan.includes(r.id)
            ? "Remove from shopping list"
            : "Add to shopping list"
        }
        className="photoAction"
        aria-pressed={plan.includes(r.id)}
        onClick={() => save({ plan: toggle(plan, r.id) })}
      >
        <span className="pick">
          {plan.includes(r.id) ? <Check /> : <Plus />}
        </span>
        {plan.includes(r.id) && <span className="chosen">Selected</span>}
      </button>
    );
  }
  function edit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const { items = [], icons = d.icons || [], ...base } = modal;
    const catalog = unique([...all, ...items]);
    if (!items.length) return E("Select at least one ingredient.");
    if (page === 1)
      return save({ icons, catalog, pantry: unique([...pantry, ...items]) });
    const r = {
      a: 0,
      b: 0,
      ...base,
      photo: f.photo.trim(),
      name: f.name.trim(),
      type: f.type.trim(),
      id: modal.id || Date.now().toString(),
      items,
      amounts: items.map((x, i) => [x, Number(f["amount" + i]), f["unit" + i]]),
      time: +f.time,
    };
    save({
      icons,
      catalog,
      recipes: modal.id
        ? recipes.map((x) => (x.id === r.id ? r : x))
        : [r, ...recipes],
    }).then(() => {
      C("");
      R(false);
      Q("");
    });
  }
  return (
    <>
      <StickyHeader>
        <div className="wrap">
          <a href="#" className="logo">
            <svg width="55" viewBox="0 0 80 46" fill="currentColor">
              <path d="M28 15Q15 2 0 5Q10 12 5 24Q17 20 19 32Q25 28 34 38L22 18ZM52 15Q65 2 80 5Q70 12 75 24Q63 20 61 32Q55 28 46 38L58 18Z" />
              <path d="M40 40C-1 9 36 2 40 17C44 2 81 9 40 40" />
            </svg>
            Fork Yeah!
          </a>
          <nav>
            {pages.map((p, i) => {
              const Icon = icons[i];
              return (
                <a
                  className={page === i ? "current" : ""}
                  key={p}
                  href={["#", "#pantry", "#shopping"][i]}
                >
                  <Icon size={18} />
                  {p}
                  {i === 2 && !!plan.length && <b>{plan.length}</b>}
                </a>
              );
            })}
          </nav>
          <div className="account">
            <button className="pink" onClick={() => M({})}>
              <Plus size={19} />
              {page === 1 ? "Add ingredient" : "Add recipe"}
            </button>
            <button
              className="signout"
              title={"Sign out · " + user}
              aria-label={"Sign out " + user}
              onClick={async () => {
                try {
                  const r = await fetch("/api/session", { method: "DELETE" });
                  if (r.ok) {
                    location.reload();
                    return;
                  }
                } catch {}
                E("Couldn’t sign out. Try again.");
              }}
            >
              <span>{user}</span>
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </StickyHeader>
      <main className="wrap">
        <section>
          <h1>
            {["Recipe book", "Our pantry", "Shopping list"][page]}{" "}
            <img className="titleSkull" src="/icon.svg" alt="" />
          </h1>
          <p>
            {
              [
                "What shall we cook today?",
                "Switch on the ingredients you have at home.",
                "Your recipes and shopping list are saved automatically.",
              ][page]
            }
          </p>
          <img src="/kitty.svg" alt="" />
        </section>
        {page !== 2 && (
          <div className="filters">
            <label className="control search">
              <Search size={19} />
              <input
                type="search"
                value={query}
                onChange={(e) => Q(e.target.value)}
                placeholder={
                  page ? "Find an ingredient" : "Search recipes or ingredients"
                }
              />
            </label>
            {!page && (
              <>
                <label className="control">
                  <ChefHat size={19} />
                  {cat || "All categories"}
                  <ChevronDown size={16} />
                  <select
                    aria-label="Category"
                    value={cat}
                    onChange={(e) => C(e.target.value)}
                  >
                    <option value="">All categories</option>
                    {types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                <label className="control">
                  <ArrowUpDown size={17} />
                  {{
                    time: "Cooking time",
                    rating: "Top rated",
                    name: "Name A–Z",
                  }[sort] || "Sort by"}
                  <ChevronDown size={16} />
                  <select
                    aria-label="Sort by"
                    value={sort}
                    onChange={(e) => S(e.target.value)}
                  >
                    <option value="">Default order</option>
                    <option value="time">Cooking time</option>
                    <option value="rating">Top rated</option>
                    <option value="name">Name A–Z</option>
                  </select>
                </label>
                <button
                  className="control"
                  role="switch"
                  aria-checked={ready}
                  onClick={() => R(!ready)}
                >
                  <i />
                  Ready to cook
                </button>
              </>
            )}
          </div>
        )}
        {page === 0 && (
          <div className="grid">
            {shown.map((r) => (
              <article
                key={r.id}
                className={plan.includes(r.id) ? "selectedCard" : ""}
              >
                <div className="pic">
                  <img src={r.photo} alt={r.name} />
                  <small>
                    <Clock3 size={15} />
                    {r.time} min
                  </small>
                  {pick(r)}
                </div>
                <div className="info">
                  <div className="line">
                    <h2>{r.name}</h2>
                    <button title="Edit recipe" onClick={() => M(r)}>
                      <Pencil size={17} />
                    </button>
                  </div>
                  <div className="chips">
                    {r.items.map((x) => (
                      <span
                        key={x}
                        title={have(x) ? "In the pantry" : "To buy"}
                        className={have(x) ? "have" : ""}
                      >
                        {have(x) && <Check size={13} />}
                        <Food x={x} icons={d.icons} /> {x}
                      </span>
                    ))}
                  </div>
                  <footer>
                    {rating(r, "a")}
                    {rating(r, "b")}
                  </footer>
                </div>
              </article>
            ))}
            {!shown.length && (
              <button
                onClick={() => {
                  Q("");
                  C("");
                  R(false);
                }}
              >
                No matches · Reset filters
              </button>
            )}
          </div>
        )}
        {page === 1 && (
          <Pantry
            all={all}
            icons={d.icons}
            query={query}
            have={have}
            edit={(ingredient) => M({ ingredient })}
            flip={(x) => save({ pantry: toggle(pantry, x) })}
          />
        )}
        {page === 2 &&
          (selected.length ? (
            <article className="panel">
              <div className="chips">
                {selected.map((r) => (
                  <button
                    className="control"
                    key={r.id}
                    onClick={() => save({ plan: toggle(plan, r.id) })}
                  >
                    {r.name}
                    <X size={16} />
                  </button>
                ))}
              </div>
              <h2>To buy · {missing.length - checked.length}</h2>
              {missing.map((x) => (
                <label key={x} className="row">
                  <input
                    type="checkbox"
                    checked={checked.includes(x)}
                    onChange={() => save({ checked: toggle(checked, x) })}
                  />
                  <Food x={x} icons={d.icons} /> {x}
                  <strong>{qty(x)}</strong>
                </label>
              ))}
              <h2>In the pantry</h2>
              <p>
                {ingredients.filter(have).map((x) => (
                  <span className="stock" key={x}>
                    <Food x={x} icons={d.icons} /> {x}
                  </span>
                ))}
                {!ingredients.some(have) && "Nothing yet"}
              </p>
              <div className="chips">
                <a
                  className="pink"
                  download="Shopping.txt"
                  href={
                    "data:text/plain;charset=utf-8," + encodeURIComponent(list)
                  }
                >
                  <Download size={17} />
                  Download list
                </a>
                <button
                  className="control"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(list)
                      .then(() => E("List copied"))
                      .catch(() =>
                        E("Clipboard unavailable. Download the list instead."),
                      )
                  }
                >
                  <Copy size={16} />
                  Copy
                </button>
                {!!checked.length && (
                  <button
                    className="control"
                    onClick={() =>
                      save({ pantry: unique([...pantry, ...checked]) })
                    }
                  >
                    Move to pantry
                  </button>
                )}
              </div>
            </article>
          ) : (
            <a href="#">Tap a recipe photo to add it here →</a>
          ))}
        <div className="endMark" aria-hidden="true">
          <Skull size={23} />
        </div>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M(null);
          }}
        >
          {modal.ingredient ? (
            <IngredientEditor
              original={modal.ingredient}
              all={all}
              d={d}
              save={save}
              busy={busy}
              close={() => M(null)}
            />
          ) : (
            <form
              onSubmit={edit}
              onKeyDown={(e) => {
                if (e.key === "Escape") M(null);
              }}
            >
              <div className="line">
                <h2>
                  {page === 1
                    ? "Add to pantry"
                    : modal.id
                      ? "Edit recipe"
                      : "New recipe"}
                </h2>
                <button type="button" onClick={() => M(null)}>
                  <X />
                </button>
              </div>
              {page !== 1 && (
                <>
                  {[
                    ["name", "Recipe name"],
                    ["photo", "Photo URL (https://…)"],
                    ["type", "Category"],
                    ["time", "Cooking time (minutes)"],
                  ].map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <input
                        required
                        type={key === "time" ? "number" : "text"}
                        min="1"
                        maxLength={key === "photo" ? 2048 : 100}
                        pattern={
                          key === "photo"
                            ? "https?://.+|/[a-z]+[.]jpg"
                            : undefined
                        }
                        name={key}
                        list={key === "type" ? "types" : undefined}
                        defaultValue={modal[key]}
                      />
                    </label>
                  ))}
                  <datalist id="types">
                    {types.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </datalist>
                </>
              )}
              <Picker
                recipe={page === 1 ? null : modal}
                all={all}
                value={modal.items || []}
                icons={modal.icons || d.icons || []}
                onChange={(items, icons) => M({ ...modal, items, icons })}
              />
              <div className="line">
                <button className="pink" disabled={busy}>
                  Save
                </button>
                {modal.id && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm("Delete this recipe?"))
                        save({
                          recipes: recipes.filter((r) => r.id !== modal.id),
                          plan: plan.filter((id) => id !== modal.id),
                        });
                    }}
                  >
                    <Trash2 size={18} />
                    Delete
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      )}
      {error && (
        <button className="toast" onClick={() => E("")}>
          {error}
          <X />
        </button>
      )}
    </>
  );
}

function StickyHeader({ children }) {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    function scroll() {
      setCompact((old) => window.scrollY > (old ? 4 : 36));
    }
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);
  return <header className={compact ? "compact" : ""}>{children}</header>;
}

function Picker({ recipe, all, value, icons, onChange }) {
  const [search, find] = useState("");
  const [adding, add] = useState(false);
  const [choice, choose] = useState("");
  const options = unique([...all, ...value, ...icons.map(([n]) => n)]).sort(
    (a, b) => a.localeCompare(b, "en"),
  );
  const name = search.trim().replace(/\s+/g, " ");
  const match = options.find((n) => norm(n) === norm(name));
  const valid = name.length > 0 && !name.includes(",");
  const symbol = choice || icon(name);
  function create() {
    if (!valid) return;
    const item = match || name.charAt(0).toUpperCase() + name.slice(1);
    onChange(
      unique([...value, item]),
      match ? icons : [...icons, [item, symbol]],
    );
    add(false);
    find("");
    choose("");
  }
  function toggle(x) {
    onChange(
      value.includes(x) ? value.filter((i) => i !== x) : [...value, x],
      icons,
    );
  }
  const filtered = options.filter((x) => norm(x).includes(norm(name)));
  return (
    <div className="picker">
      <div className="line">
        Ingredients · {value.length}
        <button
          type="button"
          onClick={() => {
            add(!adding);
            choose("");
          }}
        >
          {adding ? (
            "Back to list"
          ) : (
            <>
              <Plus size={16} />
              New ingredient
            </>
          )}
        </button>
      </div>
      {value.length > 0 && (
        <div className="selected">
          {value.map((x, i) => (
            <div className="measure" key={x}>
              <Food x={x} icons={icons} />
              <span>{x}</span>
              {recipe && (
                <>
                  <input
                    required
                    aria-label={x + " quantity"}
                    type="number"
                    step="0.001"
                    min="0.001"
                    max="1000000"
                    name={"amount" + i}
                    defaultValue={amount(recipe, x)[0]}
                  />
                  <select
                    aria-label={x + " unit"}
                    name={"unit" + i}
                    defaultValue={amount(recipe, x)[1]}
                  >
                    {units.map((u) => (
                      <option key={u}>{u}</option>
                    ))}
                  </select>
                </>
              )}
              <button
                aria-label={"Remove " + x}
                type="button"
                onClick={() => toggle(x)}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
      <input
        aria-label={adding ? "Ingredient name" : "Search ingredients"}
        maxLength={60}
        placeholder={
          adding ? "One ingredient, e.g. red onion" : "Search ingredients"
        }
        value={search}
        onChange={(e) => find(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (adding) create();
            else if (match || filtered.length === 1)
              toggle(match || filtered[0]);
          }
        }}
      />
      {adding ? (
        <div className="create">
          {!match && <IconPicker name={name} choice={choice} choose={choose} />}
          <button
            type="button"
            className="pink"
            disabled={!valid}
            onClick={create}
          >
            {match ? "Use existing" : "Add ingredient"}
          </button>
        </div>
      ) : (
        <div className="options">
          {filtered.map((x) => (
            <button
              type="button"
              key={x}
              aria-pressed={value.includes(x)}
              onClick={() => toggle(x)}
            >
              <Food x={x} icons={icons} /> {x}
              {value.includes(x) && <Check size={14} />}
            </button>
          ))}
          {!filtered.length && (
            <button type="button" onClick={() => add(true)}>
              + Create “{name}”
            </button>
          )}
        </div>
      )}
    </div>
  );
}
function Food({ x, icons }) {
  const code = icon(x, icons).codePointAt(0).toString(16);
  return (
    <img
      className="foodIcon"
      alt=""
      src={"/food/" + code + ".svg"}
      onError={(e) => {
        if (!e.target.src.endsWith("1f963.svg"))
          e.target.src = "/food/1f963.svg";
      }}
    />
  );
}
const groups = [
  ["Produce", "🍅🥑🌿🌱🫐🥒🍋🎃🥬🥕🥔🧅🫑🌶🍄🫛🥦🌽🍎🍓🍌🍊"],
  ["Meat & seafood", "🥩🍗🦃🥓🍤🐟"],
  ["Dairy & eggs", "🥚🥛🧀🧈"],
  ["Grains & bakery", "🌾🍝🍞🥯🍚🫧"],
  ["Pantry staples", "🧂🫗🍯🫘🫒🍫🍬🥜☕🥫"],
  ["Other", ""],
];
function Pantry({ all, icons, query, have, flip, edit }) {
  const [filter, setFilter] = useState("All");
  const visible = all
    .filter(
      (x) =>
        norm(x).includes(norm(query)) &&
        (filter === "All" || have(x) === (filter === "In stock")),
    )
    .sort((a, b) => a.localeCompare(b, "en"));
  return (
    <div className="cupboard">
      <div className="tabs">
        {["All", "In stock", "Out of stock"].map((t) => (
          <button
            key={t}
            aria-pressed={filter === t}
            onClick={() => setFilter(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {!visible.length && <p>No ingredients match your filters.</p>}
      {groups.map(([label]) => {
        const items = visible.filter(
          (x) =>
            (groups.find(([, symbols]) =>
              symbols.includes([...icon(x, icons)][0]),
            )?.[0] || "Other") === label,
        );
        return items.length ? (
          <details key={label} open>
            <summary>
              {label}{" "}
              <span>
                {items.filter(have).length} / {items.length}
              </span>
            </summary>
            <div>
              {items.map((x) => (
                <div className="stockItem" key={x}>
                  <button
                    role="switch"
                    aria-checked={have(x)}
                    onClick={() => flip(x)}
                  >
                    <Food x={x} icons={icons} />
                    {x}
                    <i />
                  </button>
                  <button
                    className="editStock"
                    title={"Edit " + x}
                    onClick={() => edit(x)}
                  >
                    <Pencil size={15} />
                  </button>
                </div>
              ))}
            </div>
          </details>
        ) : null;
      })}
    </div>
  );
}

function IconPicker({ name, choice, choose }) {
  const symbol = choice || icon(name);
  return (
    <details className="iconSelect">
      <summary>
        <Food x={name} icons={[[name, symbol]]} />{" "}
        {choice ? "Change icon" : "Auto icon"}
      </summary>
      <div>
        <button type="button" onClick={() => choose("")}>
          Auto
        </button>
        {unique(Object.values(food)).map((x) => (
          <button
            key={x}
            type="button"
            title={Object.keys(food).find((k) => food[k] === x)}
            aria-pressed={choice === x}
            onClick={() => choose(x)}
          >
            <Food x="" icons={[["", x]]} />
          </button>
        ))}
      </div>
    </details>
  );
}
function IngredientEditor({ original, all, d, save, busy, close }) {
  const [input, setInput] = useState(original);
  const [choice, choose] = useState(
    d.icons?.find(([x]) => x === original)?.[1] || "",
  );
  const [deleting, confirmDelete] = useState(false);
  const name = input.trim().replace(/\s+/g, " ");
  const duplicate = all.some((x) => x !== original && norm(x) === norm(name));
  const used = d.recipes.filter((r) => r.items.includes(original));
  const last = used.filter((r) => r.items.length === 1);
  function update(remove) {
    const replace = (names) =>
      names
        .filter((x) => !remove || x !== original)
        .map((x) => (x === original ? name : x));
    const icons = (d.icons || []).filter(([x]) => x !== original);
    if (!remove && choice) icons.push([name, choice]);
    save({
      catalog: replace(all),
      pantry: replace(d.pantry),
      checked: replace(d.checked),
      icons,
      recipes: d.recipes.map((r) => ({
        ...r,
        items: replace(r.items),
        amounts: r.amounts
          .filter(([x]) => !remove || x !== original)
          .map(([x, n, u]) => [x === original ? name : x, n, u]),
      })),
    });
  }
  return (
    <form
      role="dialog"
      aria-label="Edit ingredient"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!deleting && name && !duplicate) update(false);
      }}
    >
      <div className="line">
        <h2>{deleting ? "Delete ingredient?" : "Edit ingredient"}</h2>
        <button type="button" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {!deleting && (
        <>
          <label>
            Ingredient name
            <input
              autoFocus
              required
              maxLength={150}
              pattern="[^,]+"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
          </label>
          {duplicate && <p role="alert">This ingredient already exists.</p>}
          <IconPicker name={name} choice={choice} choose={choose} />
        </>
      )}
      <div className="impact">
        {deleting ? (
          <>
            {original} will be removed from your pantry, shopping list and any
            recipes below.
          </>
        ) : (
          "Changes apply to your pantry, shopping list and all recipes."
        )}
        {used.length > 0 && <p>Used in {used.map((r) => r.name).join(", ")}</p>}
        {deleting && last.length > 0 && (
          <p>
            Add another ingredient first to keep these recipes from becoming
            empty: {last.map((r) => r.name).join(", ")}.
          </p>
        )}
      </div>
      {deleting ? (
        <div className="line">
          <button type="button" onClick={() => confirmDelete(false)}>
            Cancel
          </button>
          <button
            type="button"
            className="pink"
            disabled={busy || !!last.length}
            onClick={() => update(true)}
          >
            Confirm deletion
          </button>
        </div>
      ) : (
        <div className="line">
          <button className="pink" disabled={busy || duplicate || !name}>
            Save changes
          </button>
          <button type="button" onClick={() => confirmDelete(true)}>
            <Trash2 size={17} />
            Delete
          </button>
        </div>
      )}
    </form>
  );
}
