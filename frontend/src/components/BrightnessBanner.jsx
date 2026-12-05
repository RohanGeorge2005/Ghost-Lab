import { useState } from "react";
import { Sun, Moon, RotateCcw, X } from "lucide-react";
import { useBrightness } from "../context/BrightnessContext";

const PRESETS = [
  { label: "100%", value: 100 },
  { label: "75%", value: 75 },
  { label: "50%", value: 50 },
  { label: "25% Stealth", value: 25 },
];

export default function BrightnessBanner() {
  const { brightness, applyBrightness } = useBrightness();
  const [open, setOpen] = useState(false);

  const Icon = brightness <= 50 ? Moon : Sun;

  return (
    <div className="fixed bottom-5 right-5 z-[9999] flex flex-col items-end gap-2.5">
      {open && (
        <div
          role="dialog"
          aria-label="Glare Dimmer Controls"
          className="toon-card w-72 p-4 space-y-3.5 bg-[#FFFDF7]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-sm">
              <Icon className="w-4 h-4" />
              <span>Glare Dimmer</span>
            </div>
            <span className="font-mono-code text-xs font-bold bg-[#38BDF8] border-2 border-[#18181B] rounded-full px-2.5 py-0.5">
              {brightness}%
            </span>
          </div>

          <input
            type="range"
            min={15}
            max={100}
            step={1}
            value={brightness}
            aria-label="Screen brightness percentage"
            onChange={(e) => applyBrightness(Number(e.target.value))}
            className="w-full accent-[#18181B] cursor-pointer"
          />

          <div className="grid grid-cols-2 gap-1.5">
            {PRESETS.map((p) => {
              const active = brightness === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => applyBrightness(p.value)}
                  className={`toon-pill px-2.5 py-1 text-xs font-bold ${
                    active ? "bg-[#FFE600]" : "bg-[#FFF6E5] hover:bg-[#38BDF8]/40"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t-2 border-dashed border-[#18181B]/20">
            <button
              type="button"
              onClick={() => applyBrightness(100)}
              className="toon-btn bg-[#FFF6E5] px-3 py-1.5 text-xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="toon-btn bg-[#FF6B9D] px-3 py-1.5 text-xs"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={`Glare Dimmer (${brightness}%)`}
        className="toon-pill bg-[#38BDF8] px-3.5 py-2 text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-[3px_3px_0px_#18181B] cursor-pointer"
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="font-mono-code">{brightness}%</span>
      </button>
    </div>
  );
}
