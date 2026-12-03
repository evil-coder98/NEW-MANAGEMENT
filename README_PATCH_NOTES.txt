NEW MANAGEMENT v0.4.13 PATCH NOTES

MELTDOWNS
- Each meltdown now selects up to three eligible, contained Class 2+ abnormalities.
- Each selected abnormality instantly loses 75% of its current sanity (retains 25%).
- Removed the old temporary meltdown flag and its doubled sanity-drain/exercise penalties.
- Other time-escalation behaviour, including later ordeal spawns, remains unchanged.

COMBAT VISUALS
- Employees, breached abnormalities, and ordeal entities now display health bars.
- Damage creates a hitmarker, floating damage value, and brief impact flash.
- Sanity damage uses a distinct violet feedback effect and SAN label.
- Suppressor hits update target health immediately; ordeal sprites are no longer rebuilt every simulation tick, so hit feedback is not erased by redraws.
- Ordeal entities retain a correct maximum-health value for their health bars, including older saves.

INSTALL
Replace the previous build's files with all files from this folder. Keep your existing data.js configuration and audio files if you have customized them; this build does not require new assets.
