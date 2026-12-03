# NEW MANAGEMENT V0.4.6

Browser game prototype. Open `index.html` or host the folder with GitHub Pages.

## Files
- `index.html`: screens, controls and interface.
- `style.css`: palette, layout, alarms and facility visuals.
- `data.js`: balance, names, classes, quirks and audio file paths.
- `audio.js`: music selection, trumpet priority and sound effects.
- `game.js`: simulation, personnel, abnormalities, ordeals, ICBM and saves.

## V0.4 additions
- Employee inspection includes personal effects, quote, level and XP.
- Select an employee in their personnel record, choose **SELECT FOR MOVEMENT**, then tap a facility location. Employees can travel between floors.
- Group Orders dispatch all living employees of a selected role to a chosen floor and waypoint.
- Exercise and suppression assignments automatically route employees to the abnormality, including other floors.
- Multiple suppressors can target one breach; the abnormality panel has a dispatch-all-suppressors command.
- Breached abnormalities move toward employees and attack; some throw projectiles or gain a damage aura.
- Some abnormalities strongly dislike exercise and cause extreme SAN loss when assigned an exercise they dislike.
- Class 3/4/5 abnormalities start at 30/40/50 SAN. Class 5 idle SAN drain is capped at 1 per second.
- Researchers and janitors move faster while any abnormality is breached.
- Employee death penalties and recurring rent are removed. The contract still states the fictional $15/hour wage.
- Time meter: exercise and suppression starts advance the three-segment meter. Escalations trigger meltdowns and increasingly difficult ordeals.
- Trumpet threat points, coloured alarm pulses and corner warning symbols.
- ICBM detonation destroys the selected floor and all lower floors after 30 seconds per affected floor, at $150 per floor.
- Automatic local save while the player is not defeated. Defeat clears the save.
- PARANORMALITY contract acknowledgement before the first shift.

## Music implementation

Create an `audio` folder beside `index.html`. Put your audio files in it, for example:

```text
audio/
  neutral-01.mp3
  neutral-02.mp3
  neutral-03.mp3
  trumpet-1.mp3
  trumpet-2.mp3
  trumpet-3.mp3
  too-many-trumpets.mp3
  icbm-countdown.mp3
  explosion.mp3
  breach.mp3
  death.mp3
```

Then edit the `audio` object near the bottom of `data.js`:

```js
audio:{
  inactive:"audio/neutral-01.mp3",
  neutral:"audio/neutral-01.mp3",
  neutral2:"audio/neutral-02.mp3",
  neutral3:"audio/neutral-03.mp3",
  trumpet1:"audio/trumpet-1.mp3",
  trumpet2:"audio/trumpet-2.mp3",
  trumpet3:"audio/trumpet-3.mp3",
  tooManyTrumpets:"audio/too-many-trumpets.mp3",
  icbm:"audio/icbm-countdown.mp3",
  explosion:"audio/explosion.mp3",
  breach:"audio/breach.mp3",
  death:"audio/death.mp3",
  click:"",
  success:""
}
```

The three neutral tracks are selected at shift start and play during calm operations. Trumpet tracks loop while their threat tier is active. `tooManyTrumpets` is used for an ICBM detonation when a trumpet alarm is active. Browser audio requires a user gesture, so the initial acknowledgement/start buttons unlock playback. Keep the filenames and paths exactly matched.

## Save data
Progress is saved in this browser's `localStorage` under `new-management-save`. It survives refreshes and browser restarts on the same browser/device. It is not cloud-synchronised between different devices or browsers. Defeat deletes the save.


## V0.4.1 — Hostile movement and exercise time
- Breached abnormalities continuously pursue employees, move around their floor when no employee is present, and attack at close range.
- Ordeal entities continuously hunt the nearest employee or contained abnormality, attack employees, and breach abnormalities on contact. If no targets are available, they roam the floor.
- Hostile entities remain visibly rendered with high-contrast sprites and visible labels/health indicators.
- Exercise time advances once each time an employee actually begins an exercise, including repeat exercises on the same abnormality.
- A breach now cancels the assigned exercise cleanly and sends the researcher away rather than leaving them stuck in a working state.


## V0.4.3 — suppression, shift resets and code-only appearance

- Facility camera supports pinch-to-zoom on touchscreens, drag-to-pan, mouse-wheel zoom (Ctrl/Command + wheel), and on-screen zoom controls. Zoom range is 55%–250%; RESET returns to 100%.
- The facility camera remains inside the facility viewport, so the full stack of floors can be explored without the off-time screen becoming inaccessible.
- Off-time is a vertically scrolling screen on mobile. Crates, candidates, inventory, staff and the shift button remain reachable.
- Tap an employee to open their personnel record in the side panel. It includes stats, equipped armour, EGO weapon, EGO gear, EGO gift, personal effects, movement and training actions.
- Tap an abnormality or ordeal entity to inspect it. Ordeal entities have a name, level, health, damage, speed and floor record.
- Ordeals announce their name for 3.5 seconds before deployment. The name remains attached to each entity; the name pool includes “So That No One Will Cry”.
- The player cannot damage ordeal entities by tapping them. Only suppressors deal damage. Assign one suppressor or dispatch every available suppressor from an ordeal's inspection panel.
- Each shift starts with a 10-second containment grace period; abnormalities do not lose SAN during this window.\n- The ICBM can be started once per shift. During the countdown, the toolbar control changes to **INSTANT DETONATION** and the central transparent countdown remains visible. The ICBM cannot be restarted during that shift.
- An ICBM countdown must finish before the shift can end. Its countdown continues even if the normal shift timer reaches zero.
- Music selection is phase-aware: shift music stops when the shift ends, off-time is silent, threat music changes with threat level, and ICBM music stops after detonation.
- The game now restores a saved shift or off-time session on reload, including an active ICBM countdown.

## Mobile camera controls

- Drag one finger to pan around the facility.
- Pinch two fingers to zoom in and out.
- Use `+`, `−` and `RESET` controls at the bottom-right of the facility view.
- On desktop, use Ctrl/Command + mouse wheel to zoom; drag to pan.

## Appearance editor

To change appearance, edit `CONFIG.palette`, `CONFIG.classColors`, and the emoji arrays directly in `data.js`. There is no in-game recolouring editor.
- Background, panel, text and accent colours.
- Floor, hall and containment-room colours.
- Individual Class 1–5 containment colours.
- Researcher, suppressor, janitor, abnormality and ordeal symbols.

The selected appearance is saved in this browser's local storage. Ordeal names are editable in `data.js` under `CONFIG.ordealNames`. **RESET DEFAULTS** removes the appearance override. The underlying defaults remain editable in `data.js`, under `CONFIG.palette`, `CONFIG.researcherEmoji`, `CONFIG.suppressorEmoji`, `CONFIG.janitorEmoji`, `CONFIG.abnormalityEmoji` and `CONFIG.ordealEmoji`.

## Music setup

Keep `audio.js` beside `index.html`, and create an `audio` folder beside it. Put your audio files in that folder. Then set the file paths in `data.js` under `CONFIG.audio`:

```js
audio:{
  inactive:"audio/inactive.mp3",
  neutral:"audio/neutral-01.mp3",
  neutral2:"audio/neutral-02.mp3",
  neutral3:"audio/neutral-03.mp3",
  trumpet1:"audio/trumpet-1.mp3",
  trumpet2:"audio/trumpet-2.mp3",
  trumpet3:"audio/trumpet-3.mp3",
  tooManyTrumpets:"audio/too-many-trumpets.mp3",
  icbm:"audio/icbm-countdown.mp3",
  explosion:"audio/explosion.mp3",
  breach:"audio/breach.mp3",
  death:"audio/death.mp3",
  click:"",
  success:""
}
```

Use the same spelling and file extension as the actual files. The three neutral tracks are chosen randomly between shifts / during calm operations. Threat tracks loop at their corresponding threat tier. `tooManyTrumpets` loops if the ICBM is launched while a trumpet tier is active. `icbm` is the non-looping ICBM countdown track when no trumpet tier is active. `explosion`, `breach` and `death` are sound effects. Empty strings intentionally disable a sound. Browsers require a user gesture before audio playback; the acknowledgement/start flow provides that gesture.


### V0.4.3 corrections
- ICBM countdown no longer blurs or darkens the facility; the countdown display is 75% transparent and includes an instant-detonation control.
- Palette and class colours are configured directly in `data.js`, not through an in-game appearance menu.
- Suppressors automatically engage newly breached abnormalities and newly spawned ordeals. Manual dispatch is also available.
- Abnormality suppression removes its clickable breach sprite immediately. Tap the moving breached entity to inspect it; tapping its old room does nothing.
- Suppressors approach a breached abnormality through the hall/main-room waypoint network, not its former containment room.
- New shifts reset the shift clock, time segments, escalation count, ordeals, meltdown timer and other shift-scoped events.
- The facility viewport has a visible scrollbar for navigating all floors.
- Employee records expose assignment, target, waypoint, experience, equipment and personal effects.
- The game-over notice cannot be dismissed; only the restart action remains available.


## v0.4.4 code-side art design

Edit `CONFIG.artDesign` in `data.js` to add image backgrounds. Put your own image in the `assets/` folder, then set `floorBackgroundImage` to its relative path (for example `assets/facility-texture.png`). `floorBackgroundRepeat`, `floorBackgroundSize`, `floorBackgroundPosition`, and `floorBackgroundOpacity` control the floor artwork. `worldBackgroundImage` controls the repeating image behind the facility. The supplied `assets/facility-art-reference.png` is the uploaded visual reference, not a seamless tile, and is intentionally not enabled by default.

## v0.4.4 balance and staff orders

- Shift quota uses exponential growth: `startingQuota * quotaGrowthMultiplier^(shift - 1)`. With the defaults, shift 6 is 1,215 energy.
- Breach movement speeds and combat stats scale sharply by class; Class 5 entities have 950+ HP, 42+ damage, and high movement speed.
- Employee inspection now includes direct floor and destination controls, in addition to free movement selection.
- `Too Many Trumpets` plays only while an ICBM countdown is active and a trumpet alarm is active; the alarm is re-evaluated during the countdown.


## v0.4.5 patch notes

- Reloading a saved facility now requires an explicit choice: reload the save or start a new facility. The prompt cannot be dismissed accidentally.
- Off-time crate selection now uses delegated click handling, can be changed before starting the shift, and repairs stale saved selections.
- Beginning a shift validates the selected shipment and creates its abnormality if needed. The action is gated by the actual off-time phase rather than a stale first-shift flag.
- The supplied facility image was a visual reference only and has been removed from the shipped game assets. Custom artwork can still be supplied through `CONFIG.artDesign` in `data.js`.


## V0.4.6 fixes
- The `assets` folder is not required. No image assets are bundled or loaded by default.
- Custom facility artwork is optional; only add image files if you configure their paths in `data.js` under `CONFIG.artDesign`.
- Off-time now selects the first shipment by default, while allowing the player to choose another crate. The Begin Shift action also repairs missing or stale crate selections.
- Crate buttons use direct touch/click handlers rather than relying on delegated click handling.
- Employee sprites bind their own inspection handlers when created, fixing the previous ordering bug that left facility employees unclickable.
