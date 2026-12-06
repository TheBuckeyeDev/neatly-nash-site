import { createRoot } from "react-dom/client";
import { Daybook } from "../src/components/daybook";
import "../src/app/globals.css";

(globalThis as { __DAYBOOK_PHONE__?: boolean }).__DAYBOOK_PHONE__ = true;

const root = document.getElementById("root");
if (root) createRoot(root).render(<Daybook />);
