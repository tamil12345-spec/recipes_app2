import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";

const API = "https://www.themealdb.com/api/json/v1/1";
const FAVORITES_KEY = "recipe_favorites_v1";

function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}

function classNames(...s) {
  return s.filter(Boolean).join(" ");
}

function extractIngredients(meal) {
  if (!meal) return [];
  const list = [];
  for (let i = 1; i <= 20; i++) {
    const ing = meal[`strIngredient${i}`];
    const meas = meal[`strMeasure${i}`];
    if (ing && ing.trim()) list.push({ ingredient: ing.trim(), measure: (meas || "").trim() });
  }
  return list;
}

async function fetchCategories() {
  const { data } = await axios.get(`${API}/list.php?c=list`);
  return (data?.meals || []).map((m) => m.strCategory).sort();
}

async function fetchIngredients() {
  const { data } = await axios.get(`${API}/list.php?i=list`);
  return (data?.meals || []).map((m) => m.strIngredient).filter(Boolean).slice(0, 200).sort();
}

async function searchMealsByName(query) {
  const { data } = await axios.get(`${API}/search.php?s=${encodeURIComponent(query || "")}`);
  return data?.meals || [];
}

async function lookupMealById(id) {
  const { data } = await axios.get(`${API}/lookup.php?i=${id}`);
  return (data?.meals || [])[0] || null;
}

export default function App() {
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState([]);
  const [ingredients, setIngredients] = useState([]);

  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedIngredient, setSelectedIngredient] = useState("");

  const [meals, setMeals] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [detailMeal, setDetailMeal] = useState(null);
  const [favorites, setFavorites] = useLocalStorage(FAVORITES_KEY, []);

  const isFav = (id) => favorites.includes(id);
  const toggleFav = (id) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError("");
        const [cats, ings, initialMeals] = await Promise.all([
          fetchCategories(),
          fetchIngredients(),
          searchMealsByName("") 
        ]);
        setCategories(cats);
        setIngredients(ings);
        setMeals(initialMeals);
      } catch (e) {
        setError("Failed to load data. Please try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);
  const filteredMeals = useMemo(() => {
    let list = [...meals];
    if (selectedCategory) {
      list = list.filter((m) => m.strCategory === selectedCategory);
    }
    if (selectedIngredient) {
      list = list.filter((m) => {
        const ings = extractIngredients(m).map((x) => x.ingredient.toLowerCase());
        return ings.includes(selectedIngredient.toLowerCase());
      });
    }
    return list;
  }, [meals, selectedCategory, selectedIngredient]);

  async function handleSearch(e) {
    e?.preventDefault?.();
    setLoading(true);
    setError("");
    try {
      const data = await searchMealsByName(query);
      setMeals(data);
    } catch (e) {
      setError("Search failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function openDetails(id) {
    try {
      setLoading(true);
      const m = await lookupMealById(id);
      setDetailMeal(m);
    } catch (e) {
      setError("Unable to load recipe details.");
    } finally {
      setLoading(false);
    }
  }

  function closeDetails() {
    setDetailMeal(null);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-bold tracking-tight">🍽️ Recipe Explorer</h1>
          <form onSubmit={handleSearch} className="flex-1 md:max-w-xl">
            <label className="sr-only">Search recipes</label>
            <div className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name or keyword…"
                className="w-full rounded-2xl border px-4 py-2 outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="rounded-2xl px-4 py-2 border bg-indigo-600 text-white hover:bg-indigo-700 shadow"
              >
                Search
              </button>
            </div>
          </form>
          <a
            href="https://www.themealdb.com/api.php"
            target="_blank"
            rel="noreferrer"
            className="text-sm text-indigo-600 hover:underline"
          >
            API Docs ↗
          </a>
        </div>
      </header>

      
      <section className="max-w-6xl mx-auto px-4 py-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm mb-1">Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-2xl border px-3 py-2"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm mb-1">Ingredient</label>
            <select
              value={selectedIngredient}
              onChange={(e) => setSelectedIngredient(e.target.value)}
              className="w-full rounded-2xl border px-3 py-2"
            >
              <option value="">Any ingredient</option>
              {ingredients.map((i) => (
                <option key={i} value={i}>{i}</option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button
              onClick={() => { setSelectedCategory(""); setSelectedIngredient(""); }}
              className="rounded-2xl border px-4 py-2 hover:bg-gray-100"
            >
              Clear Filters
            </button>
            <button
              onClick={handleSearch}
              className="rounded-2xl px-4 py-2 border bg-indigo-600 text-white hover:bg-indigo-700 shadow"
            >
              Apply
            </button>
          </div>
        </div>
      </section>

   
      <main className="max-w-6xl mx-auto px-4 pb-16">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">
            {error}
          </div>
        )}

        {loading && (
          <div className="py-16 text-center text-gray-500">Loading…</div>
        )}

        {!loading && filteredMeals?.length === 0 && (
          <div className="py-16 text-center text-gray-500">No recipes found. Try different keywords or filters.</div>
        )}

       
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filteredMeals?.map((m) => (
            <article key={m.idMeal} className="group bg-white rounded-2xl overflow-hidden border shadow-sm hover:shadow-md transition">
              <div className="relative">
                <img src={m.strMealThumb} alt={m.strMeal} className="h-44 w-full object-cover" />
                <button
                  onClick={() => toggleFav(m.idMeal)}
                  className={classNames(
                    "absolute top-2 right-2 rounded-full border bg-white/90 px-2 py-1 text-sm",
                    isFav(m.idMeal) ? "text-pink-600" : "text-gray-600"
                  )}
                  aria-label={isFav(m.idMeal) ? "Remove from favorites" : "Add to favorites"}
                  title={isFav(m.idMeal) ? "Remove from favorites" : "Add to favorites"}
                >
                  {isFav(m.idMeal) ? "♥" : "♡"}
                </button>
              </div>
              <div className="p-3">
                <h3 className="font-semibold line-clamp-1" title={m.strMeal}>{m.strMeal}</h3>
                <p className="text-xs text-gray-500 mt-1">{m.strCategory || "—"}</p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => openDetails(m.idMeal)}
                    className="flex-1 rounded-xl border px-3 py-1.5 text-sm hover:bg-gray-50"
                  >
                    View Details
                  </button>
                  <a
                    className="rounded-xl border px-3 py-1.5 text-sm hover:bg-gray-50"
                    href={`https://www.youtube.com/results?search_query=${encodeURIComponent(m.strMeal + " recipe")}`}
                    target="_blank" rel="noreferrer"
                  >
                    Video ↗
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>

       
        {favorites.length > 0 && (
          <div className="mt-10">
            <h2 className="text-lg font-semibold mb-2">⭐ Favorites</h2>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {filteredMeals.filter((m) => favorites.includes(m.idMeal)).map((m) => (
                <button
                  key={m.idMeal}
                  onClick={() => openDetails(m.idMeal)}
                  className="min-w-[160px] flex-shrink-0 rounded-xl border bg-white p-2 text-left hover:bg-gray-50"
                >
                  <img src={m.strMealThumb} alt="" className="h-24 w-full object-cover rounded-lg" />
                  <div className="mt-2 text-sm line-clamp-1">{m.strMeal}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

     
      {detailMeal && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal>
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-xl">
            <div className="flex items-start gap-4 p-4 border-b">
              <img src={detailMeal.strMealThumb} alt="" className="h-28 w-28 rounded-xl object-cover" />
              <div className="flex-1">
                <h3 className="text-xl font-semibold">{detailMeal.strMeal}</h3>
                <p className="text-sm text-gray-500 mt-1">{detailMeal.strCategory} • {detailMeal.strArea}</p>
                {detailMeal.strTags && (
                  <div className="mt-1 text-xs text-gray-500">Tags: {detailMeal.strTags}</div>
                )}
              </div>
              <button onClick={closeDetails} className="rounded-xl border px-3 py-1.5 hover:bg-gray-50">Close</button>
            </div>

            <div className="grid gap-6 p-4 md:grid-cols-3">
              <section className="md:col-span-2">
                <h4 className="font-semibold mb-2">Instructions</h4>
                <p className="whitespace-pre-line text-sm leading-relaxed text-gray-800">
                  {detailMeal.strInstructions}
                </p>
              </section>
              <aside>
                <h4 className="font-semibold mb-2">Ingredients</h4>
                <ul className="space-y-1 text-sm">
                  {extractIngredients(detailMeal).map(({ ingredient, measure }) => (
                    <li key={ingredient} className="flex items-center justify-between gap-3">
                      <span>{ingredient}</span>
                      <span className="text-gray-500">{measure}</span>
                    </li>
                  ))}
                </ul>
                {detailMeal.strYoutube && (
                  <a
                    className="mt-4 inline-block w-full rounded-xl border px-3 py-2 text-center hover:bg-gray-50"
                    href={detailMeal.strYoutube}
                    target="_blank" rel="noreferrer"
                  >
                    Watch Video ↗
                  </a>
                )}
                <button
                  onClick={() => toggleFav(detailMeal.idMeal)}
                  className={classNames(
                    "mt-2 inline-block w-full rounded-xl border px-3 py-2",
                    isFav(detailMeal.idMeal) ? "bg-pink-50 border-pink-200" : "hover:bg-gray-50"
                  )}
                >
                  {isFav(detailMeal.idMeal) ? "♥ Remove Favorite" : "♡ Save Favorite"}
                </button>
              </aside>
            </div>
          </div>
        </div>
      )}

      <footer className="border-t bg-white/60">
        <div className="max-w-6xl mx-auto px-4 py-6 text-sm text-gray-500">
          Built for the assessment • Do not mention company name in code • Open-source your code
        </div>
      </footer>
    </div>
  );
}

