#!/usr/bin/env node
"use strict";

/**
 * Safe runtime check for the MAYG-SMS-BRIDGE project.
 * Does not contact the phone, send commands, or change bridge state.
 */
function main() {
  console.log("MAYG-SMS-BRIDGE runtime check");
  console.log(`Node.js: ${process.version}`);
  console.log("Status: runtime is available");
  console.log("Phone commands: NOT sent");
}

main();
