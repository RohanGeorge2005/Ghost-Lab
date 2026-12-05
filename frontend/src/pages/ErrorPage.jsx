import { Link } from "react-router-dom";
import { AlertTriangle, Home } from "lucide-react";

export default function ErrorPage({
  title = "Page Not Found",
  message = "That ghost slipped through the floorboards. Check the URL or head back home.",
}) {
  return (
    <div className="max-w-md mx-auto py-12">
      <div className="toon-card p-8 text-center space-y-4">
        <div className="w-14 h-14 mx-auto bg-[#FF6B9D] border-2 border-[#18181B] rounded-2xl flex items-center justify-center shadow-[3px_3px_0px_#18181B]">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="text-sm text-[#18181B]/75">{message}</p>
        <Link to="/" className="toon-btn bg-[#FFE600] px-5 py-2.5 text-sm">
          <Home className="w-4 h-4" />
          Back to GHOSTLAB
        </Link>
      </div>
    </div>
  );
}
