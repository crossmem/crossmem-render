/**
 * CLI render script: takes recording files → renders polished MP4.
 *
 * Usage:
 *   npx tsx src/render.ts ~/crossmem/recordings/1713400000
 *
 * Expects:
 *   {path}.webm         — raw tab recording
 *   {path}.actions.json  — action log with bounding rects
 *
 * Outputs:
 *   {path}.mp4           — polished demo video
 */

import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "path";
import fs from "fs";

async function main() {
  const basePath = process.argv[2];
  if (!basePath) {
    console.error("Usage: npx tsx src/render.ts <recording-base-path>");
    console.error("  e.g.: npx tsx src/render.ts ~/crossmem/recordings/1713400000");
    process.exit(1);
  }

  const webmPath = basePath.endsWith(".webm") ? basePath : `${basePath}.webm`;
  const actionsPath = basePath.replace(/\.webm$/, "") + ".actions.json";
  const outputPath = basePath.replace(/\.webm$/, "") + ".mp4";

  if (!fs.existsSync(webmPath)) {
    console.error(`webm not found: ${webmPath}`);
    process.exit(1);
  }
  if (!fs.existsSync(actionsPath)) {
    console.error(`actions.json not found: ${actionsPath}`);
    process.exit(1);
  }

  console.log("Reading action log...");
  const actionLog = JSON.parse(fs.readFileSync(actionsPath, "utf-8"));

  // Compute duration from action log
  const lastAction = actionLog[actionLog.length - 1];
  const durationMs = lastAction?.timestamp || 10000;
  const fps = 30;
  const durationInFrames = Math.ceil((durationMs / 1000) * fps) + fps; // +1s padding

  console.log(`Duration: ${(durationMs / 1000).toFixed(1)}s (${durationInFrames} frames)`);

  // Copy webm to public/ for staticFile access
  const publicDir = path.join(__dirname, "..", "public");
  if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });
  const publicWebm = path.join(publicDir, "recording.webm");
  fs.copyFileSync(webmPath, publicWebm);

  console.log("Bundling Remotion project...");
  const bundleLocation = await bundle({
    entryPoint: path.join(__dirname, "index.ts"),
    webpackOverride: (config) => config,
  });

  console.log("Selecting composition...");
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: "DemoVideo",
    inputProps: {
      webmSrc: "recording.webm",
      actionLog,
      background: "#0f172a",
      cursorColor: "#3b82f6",
      rippleColor: "rgba(59, 130, 246, 0.3)",
      zoomScale: 2.0,
      zoomDuration: 20,
    },
  });

  // Override duration
  composition.durationInFrames = durationInFrames;
  composition.fps = fps;

  console.log(`Rendering to ${outputPath}...`);
  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: "h264",
    outputLocation: outputPath,
    inputProps: {
      webmSrc: "recording.webm",
      actionLog,
      background: "#0f172a",
      cursorColor: "#3b82f6",
      rippleColor: "rgba(59, 130, 246, 0.3)",
      zoomScale: 2.0,
      zoomDuration: 20,
    },
  });

  // Clean up
  fs.unlinkSync(publicWebm);

  console.log(`\nDone! Output: ${outputPath}`);
  console.log(`  Duration: ${(durationMs / 1000).toFixed(1)}s`);
  console.log(`  Actions: ${actionLog.length}`);
}

main().catch((err) => {
  console.error("Render failed:", err);
  process.exit(1);
});
