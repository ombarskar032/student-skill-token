const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");
const srcPath = path.join(
  rootDir,
  "node_modules",
  "ethers",
  "dist",
  "ethers.umd.min.js"
);
const destDir = path.join(rootDir, "frontend", "vendor");
const destPath = path.join(destDir, "ethers.umd.min.js");

if (!fs.existsSync(srcPath)) {
  console.error("ERROR: Could not find ethers UMD bundle at:", srcPath);
  console.error("Run `npm install` first.");
  process.exit(1);
}

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(srcPath, destPath);
console.log("Copied ethers 6.13.5 UMD bundle to:", path.relative(rootDir, destPath));
