import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Login } from "../pages/Login";
import { Panel } from "../pages/Panel";
import { Mercaderia } from "../pages/Mercaderia";
import { PedidosRecibidos } from "../pages/PedidosRecibidos";
import { Equipo } from "../pages/Equipo";
import { Pedidos } from "../pages/Pedidos";
import { NotFound } from "../pages/NotFound";
import { ProtectedRoute } from "./ProtectedRoute";
import { Stock } from "../pages/Stock";
import { MisPedidos } from "../pages/MisPedidos";

export function AppRouter() {
  return (
    <BrowserRouter
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Routes>
        <Route path="/" element={<Login />} />

        {/* Admin */}
        <Route
          path="/panel"
          element={
            <ProtectedRoute rol="admin">
              <Panel />
            </ProtectedRoute>
          }
        />
        <Route
          path="/mercaderia"
          element={
            <ProtectedRoute rol="admin">
              <Mercaderia />
            </ProtectedRoute>
          }
        />
        <Route
          path="/pedidos-recibidos"
          element={
            <ProtectedRoute rol="admin">
              <PedidosRecibidos />
            </ProtectedRoute>
          }
        />
        <Route
          path="/equipo"
          element={
            <ProtectedRoute rol="admin">
              <Equipo />
            </ProtectedRoute>
          }
        />

        <Route
          path="/stock"
          element={
            <ProtectedRoute rol="admin">
              <Stock />
            </ProtectedRoute>
          }
        />

        {/* Vendedora */}
        <Route
          path="/pedidos"
          element={
            <ProtectedRoute rol="ventas">
              <Pedidos />
            </ProtectedRoute>
          }
        />

        {/* Vendedora */} 
        <Route
          path="/mis-pedidos"
          element={
            <ProtectedRoute rol="ventas">
              <MisPedidos />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
