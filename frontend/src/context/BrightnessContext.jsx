import { createContext, useContext, useState } from "react";

const STORAGE_KEY = "ghostlab_brightness";
const DEFAULT_BRIGHTNESS = 100;

const BrightnessContext = createContext(null);

function clampBrightness(val) {
  const num = Number(val);
  if (Number.isNaN(num)) return DEFAULT_BRIGHTNESS;
  return Math.min(100, Math.max(15, Math.round(num)));
}

export function BrightnessProvider({ children }) {
  const [brightness, setBrightness] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? clampBrightness(saved) : DEFAULT_BRIGHTNESS;
  });

  const applyBrightness = (val) => {
    const clamped = clampBrightness(val);
    setBrightness(clamped);
    localStorage.setItem(STORAGE_KEY, String(clamped));
  };

  return (
    <BrightnessContext.Provider value={{ brightness, applyBrightness }}>
      {children}
    </BrightnessContext.Provider>
  );
}

export function useBrightness() {
  const ctx = useContext(BrightnessContext);
  if (!ctx) throw new Error("useBrightness must be used inside BrightnessProvider");
  return ctx;
}
