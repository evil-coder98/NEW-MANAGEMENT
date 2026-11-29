# NEW MANAGEMENT V0.4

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

The three neutral tracks are selected between shifts. Trumpet tracks loop while their threat tier is active. `tooManyTrumpets` is used for an ICBM detonation when a trumpet alarm is active. Browser audio requires a user gesture, so the initial acknowledgement/start buttons unlock playback. Keep the filenames and paths exactly matched.

## Save data
Progress is saved in this browser's `localStorage` under `new-management-save`. It survives refreshes and browser restarts on the same browser/device. It is not cloud-synchronised between different devices or browsers. Defeat deletes the save.


## V0.4.1 — Hostile movement and exercise time
- Breached abnormalities continuously pursue employees, move around their floor when no employee is present, and attack at close range.
- Ordeal entities continuously hunt the nearest employee or contained abnormality, attack employees, and breach abnormalities on contact. If no targets are available, they roam the floor.
- Hostile entities remain visibly rendered with high-contrast sprites and visible labels/health indicators.
- Exercise time advances once each time an employee actually begins an exercise, including repeat exercises on the same abnormality.
- A breach now cancels the assigned exercise cleanly and sends the researcher away rather than leaving them stuck in a working state.
