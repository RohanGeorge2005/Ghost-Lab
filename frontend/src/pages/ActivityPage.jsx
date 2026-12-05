import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, Clock, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { roomsApi } from "../services/api";

export default function ActivityPage() {
  const { isAuthenticated } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    roomsApi
      .list()
      .then(setRooms)
      .catch(() => setRooms([]))
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="toon-card-paper p-5 flex items-center gap-3">
        <span className="bg-[#FFE600] border-2 border-[#18181B] rounded-xl p-2 shadow-[2px_2px_0px_#18181B]">
          <Activity className="w-5 h-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold">Transfer Activity</h1>
          <p className="text-xs sm:text-sm text-[#18181B]/75">
            Your active rooms and live transfer sessions
          </p>
        </div>
      </div>

      {!isAuthenticated ? (
        <div className="toon-card p-6 text-center space-y-3">
          <p className="text-sm">Sign in to view your active rooms and transfer history.</p>
          <Link to="/auth" className="toon-btn bg-[#FFE600] px-4 py-2 text-sm">
            Sign In
          </Link>
        </div>
      ) : loading ? (
        <div className="toon-card p-6 text-sm">Loading active rooms...</div>
      ) : rooms.length === 0 ? (
        <div className="toon-card p-8 text-center space-y-3">
          <p className="font-bold text-lg">No active rooms</p>
          <p className="text-sm text-[#18181B]/70">
            Create a room or join one with a code to start transferring files.
          </p>
          <Link to="/rooms/create" className="toon-btn bg-[#FFE600] px-4 py-2 text-sm">
            Create Room
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rooms.map((room) => (
            <Link
              key={room.id}
              to={`/rooms/${room.id}`}
              className="toon-card p-5 hover:bg-[#FFF6E5] transition-colors flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold truncate">{room.name}</h2>
                <span className="toon-pill bg-[#4ADE80] px-2.5 py-0.5 text-[11px] font-mono-code font-bold uppercase">
                  {room.transfer_mode}
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#18181B]/75">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {room.members.length}/{room.max_members} peers
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Expires {new Date(room.expires_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <div className="mt-auto pt-2 flex items-center gap-1 text-xs font-bold">
                Open Workspace <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
