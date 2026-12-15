# The Fallen Kingdom

Open [the chapter](https://play.avatarsai.net/?kingdom) or choose Story from the main menu. Classic Story remains available from the chapter menu. The original campaign uses a separate save. The new mode stores the current passage, echoes and completion count under `battleverse.kingdom.1` on the current origin. Reloading restores the last safe ground or flight checkpoint. The Titan encounter restarts from its entrance.

Move with the arrow keys and jump with Up or Space. Jump again in midair over broken bridges. Use I and K to change depth. On a phone, drag the left stick and use the blue double arrow to jump. In flight, steer vertically and pass through the blue rings. The rings and ordinary fights are optional.

| Action | Keyboard | Xbox layout |
|---|---|---|
| Jump | Up / Space | A |
| Chain hits | Hold A | Hold X |
| Surge | S | Y |
| Guard / parry | D | LB |
| Dash | Q | RB |
| Launch | W | B |
| Heartstorm | E | RT |
| Swap hero | R | LT |
| Pause | Esc / P | Start |

Launch a nearby enemy and hold Strike to follow them into the air. Guard just before impact, release Guard and strike to counter. In the bell tower, running forward clears low steps automatically. Jump for the higher route to collect optional echoes. On the glass causeway you play as Fury. Keep moving across cracked tiles before they fall.

After a strike lands, press Surge within the next second. Volt can blink toward another target on solid ground and chain lightning. Fury grabs a nearby smaller foe and slams it down. Dash through an incoming attack and strike during the dodge window for a rushing follow-up. Mix moves to raise the style grade from D to SSS. Shatter stone markers for extra energy.

At the end of The Watch, defeat the Regent to open the gate. Jump over the shockwave and dash out of the charge lane. Expect a counter after four clean hits. Interrupt the wind-up with a launcher, a parry follow-up or Volt’s linked Surge.

## Volt and Fury

Tap the reserve portrait above Dash or press R / LT. Health and Heartstorm energy stay with the team. Each hero has a separate Surge cooldown. A clean hit opens a brief gold window. Swap during that window for a follow-up with a shorter cooldown. For example, launch with Volt and swap on contact for Fury’s Crimson Dive. Use Down + Strike in the air for a descending attack. Flight, Fury’s solo memory and the Titan finale keep their scripted leads.

Volt stores up to three sparks on hit. Casting Surge with three sparks spends them for Overcharge and refreshes Dash. Fury enters Rage on a chain of three hits. Land a hit with each hero in one passage and fill the heart meter to trigger Twin Heartstorm with the normal Ultimate input.

In Arcade, time the third Strike as the second hit lands and hold away from the opponent. With 28% guard available and a target on stage, Volt trades distance for Flash Chase and Fury bounces the target upward with Crimson Bounce. Neutral input retains the original finisher.

For Titan, let the red marker lock on and dash away. Attack when the core is vulnerable. In the second phase double jump onto the broken steps. In the final phase step to either side of the red lane. Strike once prompted to break the crown.

## Development

Run from the repository root with Node 24 after npm ci. Use npm run dev and append /?kingdom to the printed URL. For browser tests build first and start Vite preview. Use a fresh browser profile for each control test.

```sh
node kingdom-check.mjs
npm run build
npm run preview -- --port 5378 --strictPort
# In a second terminal
URL=http://localhost:5378/ node kingdom-browser.mjs
URL=http://localhost:5378/ node relay-check.mjs
URL=http://localhost:5378/ node relay-check.mjs --regent
```

The simulation check plays both a combat route and a bypass route with fixed inputs. Its simulated duration is a benchmark, not a playtime guarantee. The browser test uses a separate Chromium context, emulates two-finger input and loads a temporary test checkpoint for the boss.

## Asset sources

The game uses the existing Volt and Fury rigs. To rebuild the new geometry, action curves and two original music tracks, use Blender 5.3 and the project dependencies.

```sh
blender -b -t 4 --python-exit-code 1 -P art/kingdom.py
blender -b -t 4 --python-exit-code 1 -P art/kingdom_motion.py
node art/kingdom-score.mjs
```

The three distant landscapes are static WebP backgrounds generated with ImageGen. The playable geometry, lighting, characters and effects render at runtime.
