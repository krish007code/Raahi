import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import RescueDashboard from "./components/RescueDashboard";
import "./index.css";

// Simple path-based routing — no router library needed.
// /rescue  → rescue dashboard for field teams
// anything else → main pass advisor app
const isRescueRoute = window.location.pathname === "/rescue";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {isRescueRoute ? <RescueDashboard /> : <App />}
  </React.StrictMode>
);
