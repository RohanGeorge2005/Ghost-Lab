import { useCallback, useEffect, useState } from "react";
import { Calculator, Delete } from "lucide-react";
import { evaluateExpression } from "../utils/mathParser";

const SCIENTIFIC_KEYS = [
  { label: "sin", insert: "sin(" },
  { label: "cos", insert: "cos(" },
  { label: "tan", insert: "tan(" },
  { label: "log", insert: "log(" },
  { label: "ln", insert: "ln(" },
  { label: "√", insert: "sqrt(" },
  { label: "^", insert: "^" },
  { label: "(", insert: "(" },
  { label: ")", insert: ")" },
  { label: "π", insert: "pi" },
];

const KEYPAD = [
  ["7", "8", "9", "/"],
  ["4", "5", "6", "*"],
  ["1", "2", "3", "-"],
  ["0", ".", "%", "+"],
];

export default function ToolsPage() {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState("0");
  const [error, setError] = useState("");
  const [angleMode, setAngleMode] = useState("DEG");
  const [memory, setMemory] = useState(0);

  const appendToken = useCallback((token) => {
    setError("");
    setExpr((prev) => prev + token);
  }, []);

  const handleClear = useCallback(() => {
    setExpr("");
    setResult("0");
    setError("");
  }, []);

  const handleBackspace = useCallback(() => {
    setError("");
    setExpr((prev) => prev.slice(0, -1));
  }, []);

  const handleEvaluate = useCallback(() => {
    if (!expr.trim()) return;
    try {
      const val = evaluateExpression(expr, angleMode);
      setResult(String(val));
      setError("");
    } catch (err) {
      setError(err.message || "Error");
    }
  }, [expr, angleMode]);

  const handleMemory = (op) => {
    const currentVal = Number(result) || 0;
    if (op === "MC") setMemory(0);
    if (op === "MR") appendToken(String(memory));
    if (op === "M+") setMemory((m) => m + currentVal);
    if (op === "M-") setMemory((m) => m - currentVal);
  };

  // Desktop keyboard support
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (/^[0-9+\-*/.%^()]$/.test(e.key)) {
        e.preventDefault();
        appendToken(e.key);
      } else if (e.key === "Enter" || e.key === "=") {
        e.preventDefault();
        handleEvaluate();
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appendToken, handleBackspace, handleClear, handleEvaluate]);

  return (
    <div className="max-w-lg mx-auto space-y-5">
      <div className="toon-card-paper p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="bg-[#FF6B9D] border-2 border-[#18181B] rounded-xl p-2 shadow-[2px_2px_0px_#18181B]">
            <Calculator className="w-5 h-5" />
          </span>
          <div>
            <h1 className="text-2xl font-bold">TOOLS</h1>
            <p className="text-xs text-[#18181B]/75">
              Safe-parser Scientific Calculator
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAngleMode((m) => (m === "DEG" ? "RAD" : "DEG"))}
          className="toon-btn bg-[#FFE600] px-3 py-1.5 text-xs font-mono-code"
        >
          {angleMode}
        </button>
      </div>

      <div className="toon-card p-5 space-y-4">
        {/* Display */}
        <div className="bg-[#FFF6E5] border-2 border-[#18181B] rounded-xl p-4 space-y-1 text-right">
          <div className="flex items-center justify-between text-[11px] font-mono-code text-[#18181B]/60">
            <span>MEM: {memory}</span>
            <span>{angleMode}</span>
          </div>
          <div className="font-mono-code text-sm min-h-[1.25rem] break-all text-[#18181B]/75">
            {expr || "0"}
          </div>
          <div className="font-mono-code text-2xl sm:text-3xl font-bold break-all">
            {error ? <span className="text-[#FF6B9D] text-lg">{error}</span> : result}
          </div>
        </div>

        {/* Memory Row */}
        <div className="grid grid-cols-4 gap-2">
          {["MC", "MR", "M+", "M-"].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleMemory(m)}
              className="toon-btn bg-[#C084FC]/40 py-2 text-xs font-mono-code"
            >
              {m}
            </button>
          ))}
        </div>

        {/* Scientific Row */}
        <div className="grid grid-cols-5 gap-2">
          {SCIENTIFIC_KEYS.map((k) => (
            <button
              key={k.label}
              type="button"
              onClick={() => appendToken(k.insert)}
              className="toon-btn bg-[#38BDF8]/35 py-2 text-xs font-mono-code"
            >
              {k.label}
            </button>
          ))}
        </div>

        {/* Main Keypad + Controls */}
        <div className="grid grid-cols-4 gap-2.5">
          {KEYPAD.flat().map((key) => {
            const isOp = ["/", "*", "-", "+", "%"].includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => appendToken(key)}
                className={`toon-btn py-3 text-base font-mono-code ${
                  isOp ? "bg-[#FFE600]" : "bg-[#FFFDF7]"
                }`}
              >
                {key}
              </button>
            );
          })}

          <button
            type="button"
            onClick={handleClear}
            className="toon-btn bg-[#FF6B9D] py-3 text-sm font-bold"
          >
            AC
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Delete last character"
            className="toon-btn bg-[#FFF6E5] py-3 text-sm"
          >
            <Delete className="w-4 h-4" />
            DEL
          </button>
          <button
            type="button"
            onClick={handleEvaluate}
            className="toon-btn bg-[#4ADE80] col-span-2 py-3 text-lg font-mono-code font-bold"
          >
            =
          </button>
        </div>

        <p className="text-[11px] text-center text-[#18181B]/60 font-mono-code">
          Keyboard supported: 0-9, + - * / % ^ ( ), Enter (=), Backspace, Esc
        </p>
      </div>
    </div>
  );
}
