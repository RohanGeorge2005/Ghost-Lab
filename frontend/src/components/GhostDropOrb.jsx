import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useActiveRoom } from "../context/ActiveRoomContext";

function OrbVisual({
  activeRoom,
  isDragOver,
  orbToast,
  onDragOver,
  onDragLeave,
  onDrop,
  onDoubleClick,
  onPointerDown,
  isPip = false,
}) {
  const peerCount = activeRoom?.peerCount ?? 0;
  const hasRoom = Boolean(activeRoom?.id);

  return (
    <div
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        userSelect: "none",
        touchAction: "none",
      }}
    >
      {isDragOver && (
        <div
          style={{
            position: "absolute",
            bottom: "78px",
            whiteSpace: "nowrap",
            backgroundColor: "#38BDF8",
            color: "#18181B",
            border: "2px solid #18181B",
            borderRadius: "9999px",
            padding: "4px 10px",
            fontSize: "11px",
            fontWeight: 700,
            boxShadow: "2px 2px 0px #18181B",
            pointerEvents: "none",
          }}
        >
          Drop to send to room
        </div>
      )}

      {orbToast && (
        <div
          style={{
            position: "absolute",
            right: isPip ? "auto" : "78px",
            bottom: isPip ? "76px" : "auto",
            whiteSpace: "nowrap",
            backgroundColor: orbToast.ok ? "#4ADE80" : "#FF6B9D",
            color: "#18181B",
            border: "2px solid #18181B",
            borderRadius: "9999px",
            padding: "4px 10px",
            fontSize: "11px",
            fontWeight: 700,
            boxShadow: "2px 2px 0px #18181B",
            pointerEvents: "none",
          }}
        >
          {orbToast.text}
        </div>
      )}

      <div
        role="button"
        tabIndex={0}
        aria-label="Ghost Drop-Orb — Drag files to upload or double-click to restore"
        title={
          hasRoom
            ? `Active: ${activeRoom.name} (${peerCount} peers) — Drop files or double-click to restore`
            : "No active room — Double-click to restore"
        }
        onPointerDown={onPointerDown}
        onDoubleClick={onDoubleClick}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        style={{
          width: "68px",
          height: "68px",
          borderRadius: "9999px",
          backgroundColor: "#FFE600",
          border: isDragOver ? "3px solid #38BDF8" : "2.5px solid #18181B",
          boxShadow: isDragOver
            ? "0 0 0 4px rgba(56,189,248,0.45), 4px 4px 0px #18181B"
            : "3px 3px 0px #18181B",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: isPip ? "pointer" : "grab",
          transform: isDragOver ? "scale(1.2)" : "scale(1)",
          transition: "transform 140ms ease, border-color 140ms ease, box-shadow 140ms ease",
          position: "relative",
        }}
      >
        <svg
          viewBox="0 0 64 64"
          width="42"
          height="42"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ pointerEvents: "none" }}
        >
          <path
            d="M32 10C21.5 10 14 18 14 29V50L20 45.5L26 50L32 45.5L38 50L44 45.5L50 50V29C50 18 42.5 10 32 10Z"
            fill="#FFFDF7"
            stroke="#18181B"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <circle cx="26" cy="28" r="3.4" fill="#18181B" />
          <circle cx="38" cy="28" r="3.4" fill="#18181B" />
          <path
            d="M27 36C29 38 35 38 37 36"
            stroke="#FF6B9D"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>

        {/* Live Room Status Badge */}
        <span
          style={{
            position: "absolute",
            top: "-4px",
            right: "-4px",
            minWidth: "22px",
            height: "22px",
            padding: "0 5px",
            borderRadius: "9999px",
            backgroundColor: hasRoom ? "#4ADE80" : "#D1D5DB",
            border: "2px solid #18181B",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "10px",
            fontWeight: 700,
            color: "#18181B",
            pointerEvents: "none",
          }}
        >
          {hasRoom ? peerCount : "•"}
        </span>
      </div>
    </div>
  );
}

export default function GhostDropOrb({ onRestore, pipWindow, onClosePip }) {
  const { activeRoom, uploadFilesToActiveRoom } = useActiveRoom();

  const [pos, setPos] = useState(() => ({
    x: typeof window !== "undefined" ? Math.max(16, window.innerWidth - 104) : 24,
    y: typeof window !== "undefined" ? Math.max(16, window.innerHeight - 168) : 24,
  }));
  const [isDragOver, setIsDragOver] = useState(false);
  const [orbToast, setOrbToast] = useState(null);
  const draggingRef = useRef(null);

  const showOrbToast = useCallback((text, ok = true) => {
    setOrbToast({ text, ok });
    setTimeout(() => setOrbToast(null), 3200);
  }, []);

  const handlePointerDown = (e) => {
    if (e.button !== 0 || pipWindow) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!draggingRef.current) return;
      const dx = e.clientX - draggingRef.current.startX;
      const dy = e.clientY - draggingRef.current.startY;
      const maxX = Math.max(12, window.innerWidth - 80);
      const maxY = Math.max(12, window.innerHeight - 80);
      setPos({
        x: Math.min(maxX, Math.max(12, draggingRef.current.origX + dx)),
        y: Math.min(maxY, Math.max(12, draggingRef.current.origY + dy)),
      });
    };
    const onUp = () => {
      draggingRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const droppedFiles = e.dataTransfer?.files;
    if (!droppedFiles || droppedFiles.length === 0) return;

    if (!activeRoom?.id) {
      showOrbToast("Join a room first", false);
      return;
    }

    try {
      showOrbToast("Uploading...", true);
      const res = await uploadFilesToActiveRoom(droppedFiles);
      if (res.ok) {
        const label =
          res.names.length === 1
            ? `Sent ${res.names[0]} to room!`
            : `Sent ${res.names.length} files to room!`;
        showOrbToast(label, true);
      } else {
        showOrbToast(res.error || "Upload failed", false);
      }
    } catch (err) {
      showOrbToast(err.message || "Upload failed", false);
    }
  };

  // Render inside Document Picture-in-Picture window if active
  if (pipWindow && pipWindow.document?.body) {
    return createPortal(
      <div
        style={{
          width: "100vw",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#FFFDF7",
          fontFamily: "system-ui, sans-serif",
          margin: 0,
        }}
      >
        <OrbVisual
          activeRoom={activeRoom}
          isDragOver={isDragOver}
          orbToast={orbToast}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onDoubleClick={() => {
            window.focus();
            onClosePip?.();
            onRestore?.();
          }}
          isPip
        />
      </div>,
      pipWindow.document.body
    );
  }

  // In-app draggable floating Ghost Orb
  return createPortal(
    <div
      style={{
        position: "fixed",
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        zIndex: 9999,
      }}
    >
      <OrbVisual
        activeRoom={activeRoom}
        isDragOver={isDragOver}
        orbToast={orbToast}
        onPointerDown={handlePointerDown}
        onDoubleClick={onRestore}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      />
    </div>,
    document.body
  );
}
