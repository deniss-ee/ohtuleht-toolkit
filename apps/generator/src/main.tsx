import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { ready } from "./content";

// The interface text of the chosen language comes first; the app is loaded after it, because its modules read text as they load.
void ready.then(async () => {
  const { App } = await import("./App");
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// The browser tab shows the Õhtuleht mark (packages/brand, one source; no copy in public/).
import markUrl from "../../../packages/brand/logos/logomark-squircle.svg?url";
const icon = document.createElement("link");
icon.rel = "icon";
icon.type = "image/svg+xml";
icon.href = markUrl;
document.head.appendChild(icon);
