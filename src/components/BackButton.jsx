import { useNavigate } from "react-router-dom";

export function BackButton({ label = "Volver", to = null, className = "" }) {
  const navigate = useNavigate();

  function handleClick() {
    if (to) {
      navigate(to);
    } else {
      navigate(-1);
    }
  }

  return (
    <button
      type="button"
      className={`btn-outline btn-sm back-button ${className}`.trim()}
      onClick={handleClick}
    >
      ← {label}
    </button>
  );
}