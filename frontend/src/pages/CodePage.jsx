import { useMemo, useState } from "react";
import { Search, Copy, Code2 } from "lucide-react";
import { CODE_CATEGORIES, CODE_SNIPPETS } from "../utils/snippets";
import { useToast } from "../context/ToastContext";

export default function CodePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("ALL STUFF");
  const { showToast } = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CODE_SNIPPETS.filter((s) => {
      const matchesCat = category === "ALL STUFF" || s.category === category;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const handleGrab = async (code) => {
    try {
      if (!navigator.clipboard) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(code);
      showToast("SNAGGED TO CLIPBOARD!", "mint");
    } catch {
      showToast("Clipboard access denied. Copy manually.", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="toon-card-paper p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="bg-[#38BDF8] border-2 border-[#18181B] rounded-xl p-2 shadow-[2px_2px_0px_#18181B]">
              <Code2 className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold">CODE</h1>
              <p className="text-xs sm:text-sm text-[#18181B]/75">
                Searchable programming reference library
              </p>
            </div>
          </div>
          <span className="font-mono-code text-xs font-bold bg-[#FFFDF7] border-2 border-[#18181B] rounded-full px-3 py-1">
            {filtered.length} snippets
          </span>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#18181B]/60" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, description, tags, language, or code..."
            aria-label="Search code snippets"
            className="toon-input w-full pl-10 pr-4 py-2.5 text-sm"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap gap-2">
          {CODE_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`toon-pill px-3.5 py-1.5 text-xs font-bold ${
                  active ? "bg-[#FFE600]" : "bg-[#FFFDF7] hover:bg-[#FFF6E5]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Snippets Grid */}
      {filtered.length === 0 ? (
        <div className="toon-card p-8 text-center space-y-2">
          <p className="font-bold text-lg">No matching snippets</p>
          <p className="text-sm text-[#18181B]/70">
            Try clearing your search or switching back to ALL STUFF.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((item) => (
            <article key={item.id} className="toon-card p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-block font-mono-code text-[11px] font-bold px-2.5 py-0.5 bg-[#C084FC] border-2 border-[#18181B] rounded-full">
                    {item.language}
                  </span>
                  <h2 className="text-lg font-bold">{item.title}</h2>
                </div>

                <button
                  type="button"
                  onClick={() => handleGrab(item.code)}
                  className="toon-btn bg-[#FFE600] px-3 py-1.5 text-xs shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  GRAB
                </button>
              </div>

              <p className="text-sm text-[#18181B]/80">{item.description}</p>

              <div className="flex flex-wrap gap-1.5">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono-code text-[11px] px-2 py-0.5 bg-[#FFFDF7] border border-[#18181B] rounded-md"
                  >
                    #{tag}
                  </span>
                ))}
              </div>

              <pre className="mt-auto bg-[#FFF6E5] border-2 border-[#18181B] rounded-xl p-3.5 overflow-x-auto text-xs font-mono-code leading-relaxed">
                <code>{item.code}</code>
              </pre>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
