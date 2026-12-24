const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const root = path.resolve(__dirname, "..");
const output = path.join(root, "_site");
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output);
for (const file of ["index.html", "app.js", "app-20260817.js", "styles.css", "404.html", "robots.txt",
  "assets", "admin", "content"]) {
  fs.cpSync(path.join(root, file), path.join(output, file), { recursive: true });
}
for (const script of ["update-reflections.js", "check-site.js"]) {
  execFileSync(process.execPath, [path.join(__dirname, script), "--build"], { cwd: output, stdio: "inherit" });
}
