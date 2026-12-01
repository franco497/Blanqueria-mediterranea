import { AuthContextProvider } from "./context";
import { AppRouter } from "./routes/AppRouter";

export default function App() {
  return (
    <AuthContextProvider>
      <AppRouter />
    </AuthContextProvider>
  );
}