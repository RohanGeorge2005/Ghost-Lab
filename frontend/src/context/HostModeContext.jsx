import { createContext, useContext, useState } from "react";

const HOST_PIN = import.meta.env.VITE_HOST_PIN || "2468";
const STORAGE_KEY = "ghostlab_host_unlocked";

const HostModeContext = createContext(null);

export function formatRoomCode(code) {
  if (!code) return "";
  const digits = String(code).replace(/\D/g, "");
  if (digits.length === 6) {
    return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  }
  return code;
}

export function HostModeProvider({ children }) {
  const [isHost, setIsHost] = useState(
    () => sessionStorage.getItem(STORAGE_KEY) === "1"
  );

  const unlockHost = (pin) => {
    if (String(pin).trim() === String(HOST_PIN)) {
      sessionStorage.setItem(STORAGE_KEY, "1");
      setIsHost(true);
      return true;
    }
    return false;
  };

  const lockHost = () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setIsHost(false);
  };

  return (
    <HostModeContext.Provider value={{ isHost, unlockHost, lockHost }}>
      {children}
    </HostModeContext.Provider>
  );
}

export function useHostMode() {
  const ctx = useContext(HostModeContext);
  if (!ctx) throw new Error("useHostMode must be used inside HostModeProvider");
  return ctx;
}
