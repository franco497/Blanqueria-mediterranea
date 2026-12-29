import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";

// Base
import "./styles/base/reset.css";
import "./styles/base/variables.css";
import "./styles/base/global.css";

// Atoms
import "./styles/atoms/button.css";
import "./styles/atoms/input.css";
import "./styles/atoms/label.css";
import "./styles/atoms/card.css";

// Molecules
import "./styles/molecules/form-field.css";
import "./styles/molecules/login-form.css";

// Organisms
import "./styles/organisms/login-hero.css";
import "./styles/organisms/navbar.css";
import "./styles/organisms/footer.css";
import "./styles/organisms/modal-entrega.css";
import "./styles/organisms/modal-detalle-pedido.css";
import "./styles/organisms/modal-nueva-categoria.css";

// Templates
import "./styles/templates/auth-layout.css";
import "./styles/templates/app-layout.css";

// Pages
import "./styles/pages/login.css";
import "./styles/pages/panel.css";
import "./styles/pages/mercaderia.css";
import "./styles/pages/pedidos.css";
import "./styles/pages/pedidos-recibidos.css";
import "./styles/pages/equipo.css";
import "./styles/pages/stock.css";
import "./styles/pages/mis-pedidos.css";

// Utilities
import "./styles/utilities/responsive.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
