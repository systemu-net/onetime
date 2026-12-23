import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function BackButton({ fallback }: { fallback: string }) {
  const navigate = useNavigate();
  const goBack = () => {
    // BrowserRouter counts in-app entries. history.length also includes other sites.
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate(fallback, { replace: true });
  };

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Back"
      title="Back"
      className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-inherit transition hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violetBrand sm:px-3"
    >
      <ArrowLeft size={21} aria-hidden />
      <span className="hidden sm:inline">Back</span>
    </button>
  );
}
