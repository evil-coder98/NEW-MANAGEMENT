NEW MANAGEMENT v0.4.16 PATCH NOTES

- Fixed off-time transition: reaching $0 no longer triggers an automatic receivership/game over. Off-time remains accessible; insufficient funds only prevent purchases.
- Removed animated/filter-based employee sprite shadows that could leave black trails during upward movement, particularly on mobile browsers. Replaced them with text shadows and disabled the unnecessary walk bob animation.
- No movement AI, speed, pathfinding, or combat logic changed.

Validation: JavaScript syntax and ZIP integrity checks performed. Live browser/iPad testing has not been performed.


VERSION 0.4.17
- Off-time is displayed before its panels render, preventing a render exception from leaving the facility frozen on screen.
- Off-time initialisation now reports any panel-rendering error visibly instead of silently stranding the player.
- Employee walking bobbing restored with additive translate animation, preserving sprite positioning and avoiding transform trails.

0.4.18: Added defensive healing-rate defaults so off-time rendering cannot fail when CONFIG.healing is missing.
