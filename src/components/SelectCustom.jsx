import { useEffect, useRef, useState } from "react";

export function SelectCustom({
  value,
  onChange,
  options,
  placeholder = "Buscar…",
  disabled = false,
}) {
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState("");
  const ref = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setAbierto(false);
        const sel = options.find((o) => o.value === value);
        setTexto(sel?.label ?? "");
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [options, value]);

  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") {
        setAbierto(false);
        const sel = options.find((o) => o.value === value);
        setTexto(sel?.label ?? "");
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [options, value]);

  useEffect(() => {
    const sel = options.find((o) => o.value === value);
    setTexto(sel?.label ?? "");
  }, [value, options]);

  useEffect(() => {
    if (abierto) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [abierto]);

  const opcionesFiltradas = texto.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(texto.toLowerCase()))
    : options;

  function seleccionar(op) {
    onChange(op.value);
    setTexto(op.label);
    setAbierto(false);
  }

  function handleInputChange(e) {
    setTexto(e.target.value);
    if (!abierto) setAbierto(true);
  }

  function handleFocus() {
    setAbierto(true);
    inputRef.current?.select();
  }

  return (
    <div className={`select-custom ${disabled ? "disabled" : ""}`} ref={ref}>
      <div className={`select-custom-trigger ${abierto ? "abierto" : ""}`}>
        <input
          ref={inputRef}
          type="text"
          className="select-custom-input"
          value={texto}
          onChange={handleInputChange}
          onFocus={handleFocus}
          placeholder={placeholder}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={abierto}
        />
        <span className={`select-custom-chevron ${abierto ? "abierto" : ""}`}>
          ▾
        </span>
      </div>

      {abierto ? (
        <ul className="select-custom-menu" role="listbox">
          {opcionesFiltradas.length === 0 ? (
            <li className="select-custom-empty">Sin resultados</li>
          ) : (
            opcionesFiltradas.map((op) => (
              <li key={op.value}>
                <button
                  type="button"
                  className={`select-custom-option ${
                    op.value === value ? "activo" : ""
                  }`}
                  onClick={() => seleccionar(op)}
                >
                  {op.label}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
