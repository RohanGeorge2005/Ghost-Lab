import { useEffect, useRef, useState } from "react";
import { invokeTauri } from "../utils/tauri";

export default function GhostWidget() {
  const [menuOpen, setMenuOpen] = useState(false);
  const dragStartRef = useRef(null);
  const clickTimerRef = useRef(null);

  useEffect(() => {
    // Make document transparent for the floating widget window
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    return () => {
      document.documentElement.style.background = "";
      document.body.style.background = "";
    };
  }, []);

  const handleMouseDown = async (e) => {
    if (e.button !== 0) return;
    setMenuOpen(false);
    dragStartRef.current = { x: e.clientX, y: e.clientY };

    // Initiate native window drag if user moves pointer > 4px
    const onMove = async (moveEv) => {
      if (!dragStartRef.current) return;
      const dx = Math.abs(moveEv.clientX - dragStartRef.current.x);
      const dy = Math.abs(moveEv.clientY - dragStartRef.current.y);
      if (dx > 4 || dy > 4) {
        dragStartRef.current = null;
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
        try {
          const { getCurrentWindow } = await import("@tauri-apps/api/window");
          await getCurrentWindow().startDragging();
        } catch {
          // ignore in browser preview
        }
      }
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleClick = () => {
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
      invokeTauri("show_main_window_cmd");
      return;
    }
    clickTimerRef.current = setTimeout(() => {
      clickTimerRef.current = null;
      invokeTauri("toggle_ghostdrop_panel_cmd");
    }, 220);
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    setMenuOpen((prev) => !prev);
  };

  return (
    <div
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      title="GhostDrop — Click for panel, Double-click for GhostLab, Drag files here"
      className="w-[72px] h-[72px] flex items-center justify-center select-none cursor-grab active:cursor-grabbing relative"
    >
      <svg
        viewBox="0 0 64 64"
        className="w-16 h-16 drop-shadow-[3px_3px_0px_#18181B]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M32 7C19.8 7 11 16.2 11 28.8V53L18.5 47.5L25.5 53L32 47.5L38.5 53L45.5 47.5L53 53V28.8C53 16.2 44.2 7 32 7Z"
          fill="#FFFDF7"
          stroke="#18181B"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="25" cy="27" r="3.6" fill="#18181B" />
        <circle cx="39" cy="27" r="3.6" fill="#18181B" />
        <circle cx="26" cy="26" r="1.1" fill="#FFFDF7" />
        <circle cx="40" cy="26" r="1.1" fill="#FFFDF7" />
        <path
          d="M26 35.5C28.5 38 35.5 38 38 35.5"
          stroke="#FF6B9D"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="47" cy="14" r="6" fill="#FFE600" stroke="#18181B" strokeWidth="2.5" />
      </svg>

      {menuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-0 bg-[#FFFDF7] border-2 border-[#18181B] rounded-xl p-1 flex flex-col justify-center gap-0.5 text-[9px] font-bold"
        >
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              invokeTauri("show_main_window_cmd");
            }}
            className="text-left px-1 py-0.5 rounded hover:bg-[#FFE600]"
          >
            Open App
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              invokeTauri("show_ghostdrop_panel_cmd");
            }}
            className="text-left px-1 py-0.5 rounded hover:bg-[#38BDF8]"
          >
            Panel
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              invokeTauri("hide_ghostdrop_widget_cmd");
            }}
            className="text-left px-1 py-0.5 rounded hover:bg-[#FF6B9D]"
          >
            Hide
          </button>
          <button
            type="button"
            onClick={() => invokeTauri("quit_app_cmd")}
            className="text-left px-1 py-0.5 rounded hover:bg-[#FF6B9D]"
          >
            Quit
          </button>
        </div>
      )}
    </div>
  );
}
