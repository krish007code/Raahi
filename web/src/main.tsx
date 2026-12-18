import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import RescueDashboard from "./components/RescueDashboard";
import StrandedPage from "./components/StrandedPage";
import "./index.css";

// Simple path-based routing — no router library needed.
// /rescue   → rescue dashboard for field teams
// /stranded → emergency page for trapped drivers
// anything else → main pass advisor app
const path = window.location.pathname;

const Root =
  path === "/rescue"   ? RescueDashboard :
  path === "/stranded" ? StrandedPage    :
  App;

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
);
