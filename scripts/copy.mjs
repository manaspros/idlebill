import { copyFileSync } from "node:fs";
// The shim runs inside workerd, so it is shipped as plain JavaScript.
copyFileSync("src/shim.js", "dist/shim.js");
