import { Link } from "react-router-dom";
import { Clock, Home, PlusCircle } from "lucide-react";

export default function ExpiredRoomPage() {
  return (
    <div className="max-w-md mx-auto py-12">
      <div className="toon-card p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto bg-[#FFE600] border-2 border-[#18181B] rounded-2xl flex items-center justify-center shadow-[3px_3px_0px_#18181B]">
          <Clock className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold">Room Expired or Closed</h1>
        <p className="text-sm text-[#18181B]/75">
          This temporary room has reached its lifetime limit or was closed by its
          owner. All associated files and permissions have been invalidated.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/rooms/create" className="toon-btn bg-[#FFE600] px-4 py-2.5 text-sm">
            <PlusCircle className="w-4 h-4" />
            New Room
          </Link>
          <Link to="/share" className="toon-btn bg-[#FFFDF7] px-4 py-2.5 text-sm">
            <Home className="w-4 h-4" />
            Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
