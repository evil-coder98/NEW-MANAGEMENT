NEW MANAGEMENT v0.4.8 PATCH

- Fixed shift quota calculation so starting a later shift does not depend on CONFIG.quotaForShift being present at runtime.
- Added a defensive fallback based on startingQuota and quotaGrowthMultiplier.
- Added a console warning if data.js is missing the expected configuration method.
- Added release query strings to data.js, audio.js, and game.js to reduce stale mixed-version caching on GitHub Pages/Safari.
- No artwork reference image is bundled. The assets folder is optional.
