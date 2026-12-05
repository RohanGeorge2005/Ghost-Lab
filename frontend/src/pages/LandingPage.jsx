import { Link } from "react-router-dom";
import {
  Shield,
  Zap,
  Cloud,
  Code2,
  Grid3X3,
  StickyNote,
  Calculator,
  ArrowRight,
  KeyRound,
  PlusCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import GhostLogo from "../components/GhostLogo";

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="toon-card-paper p-6 sm:p-10 relative overflow-hidden">
        <div className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#FFE600] border-2 border-[#18181B] rounded-full text-xs font-bold shadow-[2px_2px_0px_#18181B]">
            <GhostLogo className="w-4 h-4" />
            <span>YOUR DIGITAL WORKSPACE</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold leading-tight tracking-tight">
            Ephemeral File Sharing &amp;{" "}
            <span className="bg-[#4ADE80] px-2 border-2 border-[#18181B] rounded-xl inline-block">
              Playful Dev Lab
            </span>
          </h1>

          <p className="text-base sm:text-lg text-[#18181B]/80 max-w-2xl">
            Spin up self-destructing transfer rooms with WebRTC peer-to-peer and
            private cloud fallback — paired with instant code snippets, Big-O
            matrices, a private local scratchpad, and a scientific calculator.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to={isAuthenticated ? "/rooms/create" : "/share"}
              className="toon-btn bg-[#FFE600] px-5 py-3 text-base"
            >
              <PlusCircle className="w-5 h-5" />
              Open SHARE Workspace
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/rooms/join"
              className="toon-btn bg-[#FFFDF7] px-5 py-3 text-base"
            >
              <KeyRound className="w-5 h-5" />
              Join with Room Code
            </Link>
            {!isAuthenticated && (
              <Link
                to="/auth"
                className="toon-btn bg-[#38BDF8] px-5 py-3 text-base"
              >
                Sign In / Register
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="toon-card p-5 space-y-2">
          <div className="w-10 h-10 bg-[#FFE600] border-2 border-[#18181B] rounded-xl flex items-center justify-center shadow-[2px_2px_0px_#18181B]">
            <Shield className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold">Zero-Trust Rooms</h2>
          <p className="text-sm text-[#18181B]/75">
            Hashed room codes, max 5 participants, strict server-side
            authorization, and automatic object cleanup on expiry.
          </p>
        </div>

        <div className="toon-card p-5 space-y-2">
          <div className="w-10 h-10 bg-[#38BDF8] border-2 border-[#18181B] rounded-xl flex items-center justify-center shadow-[2px_2px_0px_#18181B]">
            <Zap className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold">Hybrid P2P + Cloud</h2>
          <p className="text-sm text-[#18181B]/75">
            Direct WebRTC DataChannel transfers with STUN/TURN awareness and
            resumable private cloud fallback up to 500 MB per file.
          </p>
        </div>

        <div className="toon-card p-5 space-y-2">
          <div className="w-10 h-10 bg-[#4ADE80] border-2 border-[#18181B] rounded-xl flex items-center justify-center shadow-[2px_2px_0px_#18181B]">
            <Cloud className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold">Developer Companion</h2>
          <p className="text-sm text-[#18181B]/75">
            Searchable CODE cheat sheets, MATRIX complexity &amp; networking
            tables, local-only DOODLE pad, and a safe TOOLS calculator.
          </p>
        </div>
      </section>

      {/* Workspace Shortcuts */}
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Jump to a Workspace</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Link to="/code" className="toon-card p-4 hover:bg-[#FFF6E5] transition-colors space-y-2">
            <Code2 className="w-6 h-6 text-[#18181B]" />
            <div className="font-bold">CODE</div>
            <p className="text-xs text-[#18181B]/70">Python, SQL, C++, Java, Linux</p>
          </Link>
          <Link to="/matrix" className="toon-card p-4 hover:bg-[#FFF6E5] transition-colors space-y-2">
            <Grid3X3 className="w-6 h-6 text-[#18181B]" />
            <div className="font-bold">MATRIX</div>
            <p className="text-xs text-[#18181B]/70">Big-O, Algorithms &amp; CIDR</p>
          </Link>
          <Link to="/doodle" className="toon-card p-4 hover:bg-[#FFF6E5] transition-colors space-y-2">
            <StickyNote className="w-6 h-6 text-[#18181B]" />
            <div className="font-bold">DOODLE</div>
            <p className="text-xs text-[#18181B]/70">Private local scratchpad</p>
          </Link>
          <Link to="/tools" className="toon-card p-4 hover:bg-[#FFF6E5] transition-colors space-y-2">
            <Calculator className="w-6 h-6 text-[#18181B]" />
            <div className="font-bold">TOOLS</div>
            <p className="text-xs text-[#18181B]/70">Scientific calculator</p>
          </Link>
        </div>
      </section>
    </div>
  );
}
