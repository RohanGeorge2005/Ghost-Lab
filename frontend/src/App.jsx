import { useEffect } from "react";
import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { BrightnessProvider } from "./context/BrightnessContext";
import { ActiveRoomProvider } from "./context/ActiveRoomContext";
import { HostModeProvider } from "./context/HostModeContext";
import Layout from "./components/Layout";
import { listenTauri } from "./utils/tauri";

import LandingPage from "./pages/LandingPage";
import AuthPage from "./pages/AuthPage";
import DashboardPage from "./pages/DashboardPage";
import CreateRoomPage from "./pages/CreateRoomPage";
import JoinRoomPage from "./pages/JoinRoomPage";
import RoomWorkspacePage from "./pages/RoomWorkspacePage";
import ActivityPage from "./pages/ActivityPage";
import ExpiredRoomPage from "./pages/ExpiredRoomPage";
import ProfilePage from "./pages/ProfilePage";
import CodePage from "./pages/CodePage";
import MatrixPage from "./pages/MatrixPage";
import DoodlePage from "./pages/DoodlePage";
import ToolsPage from "./pages/ToolsPage";
import ErrorPage from "./pages/ErrorPage";

import GhostWidget from "./ghostdrop/GhostWidget";
import GhostDropPanel from "./ghostdrop/GhostDropPanel";
import GhostDropSettings from "./ghostdrop/GhostDropSettings";

function TauriNavigationBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    let unlisten = () => {};
    listenTauri("ghostlab://navigate", (ev) => {
      if (typeof ev.payload === "string") {
        navigate(ev.payload);
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten();
  }, [navigate]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <BrightnessProvider>
        <ToastProvider>
          <AuthProvider>
            <HostModeProvider>
              <ActiveRoomProvider>
                <TauriNavigationBridge />
            <Routes>
              {/* Standalone Tauri Desktop Windows (no main Layout chrome) */}
              <Route path="/ghostdrop-widget" element={<GhostWidget />} />
              <Route path="/ghostdrop-panel" element={<GhostDropPanel />} />

              {/* Main GhostLab Application */}
              <Route
                path="*"
                element={
                  <Layout>
                    <Routes>
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/auth" element={<AuthPage />} />
                      <Route path="/share" element={<DashboardPage />} />
                      <Route path="/rooms/create" element={<CreateRoomPage />} />
                      <Route path="/rooms/join" element={<JoinRoomPage />} />
                      <Route path="/rooms/expired" element={<ExpiredRoomPage />} />
                      <Route path="/rooms/:roomId" element={<RoomWorkspacePage />} />
                      <Route path="/activity" element={<ActivityPage />} />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="/ghostdrop-settings" element={<GhostDropSettings />} />
                      <Route path="/code" element={<CodePage />} />
                      <Route path="/matrix" element={<MatrixPage />} />
                      <Route path="/doodle" element={<DoodlePage />} />
                      <Route path="/tools" element={<ToolsPage />} />
                      <Route path="*" element={<ErrorPage />} />
                    </Routes>
                  </Layout>
                }
              />
            </Routes>
              </ActiveRoomProvider>
            </HostModeProvider>
          </AuthProvider>
        </ToastProvider>
      </BrightnessProvider>
    </BrowserRouter>
  );
}
