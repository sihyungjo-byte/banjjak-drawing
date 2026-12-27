# THE ORCHARD OF MOONS — plan

27.6 s, 1920x1080, 60 fps, stereo sound. Everything is code: a painted-stroke renderer in C++ (`src/`), a synthesised score and
effects in Python (`sound.py`). `timeline.txt` is the only place event times live; picture and sound both read it.

    ./build.sh                      # g++ with AVX, OpenMP
    ./render.sh /some/workdir       # picture segments + sound + orchard-of-moons.mp4
    ./sheet.sh out.png 4 640 360 6.2 6.4 6.6 ...      # contact sheet at given seconds
    python3 check.py orchard-of-moons.mp4 workdir/sound.wav.npz

## Timeline (seconds)

| time | event | caused by |
|---|---|---|
| 0.10 | blurred crimson leaves part | the walker brushing past |
| 0.3–3.7 | gardener trundles in, wheel squeaks and wobbles, leaves stir, hedgehogs run ahead | |
| 4.25 / 4.60 / 4.95 | three knocks on the great root of the moon tree | he wants to know if it is ripe |
| 5.20 | he lays his ear to it; the moon hums | knocks |
| 5.65 / 6.12 | moon shivers, stem snaps; he looks up | hum |
| 6.60 | catch: knees give, he staggers, face and beard light up | drop |
| 7.75 / 8.30 | heave, load | catch |
| 8.50 / 9.00 | barrow creaks, tips; the moon rolls off | overload |
| 9.10–9.72 | he lunges; the barrow runs away with him flying behind | roll-off |
| 9.42 | splash through the irrigation channel | |
| 9.98 … 12.62 | seven bounces, each lights a terrace, opens flowers, wakes rabbits | |
| 13.00 / 13.70 | leaves the hare's nose as if from a ramp; splash | |
| 14.15–15.35 | the pond's reflection climbs out as a second moon, in another phase | splash |
| 15.10 | the barrow stops at the bank, he does not | |
| 15.45 | tide: everything light begins to float; 16.05 his hat leaves | two loose moons |
| 16.75 / 17.30 | the hill rumbles, lifts its head — THE TURN | tide |
| 18.00 / 19.25 | ears unfold out of the terraces, trees still on them; eyes open | |
| 20.55 / 20.75 / 22.10 | takes the moon, lifts it, sets it in the sky | |
| 22.20–23.40 | gold floods the valley, every flower opens | |
| 23.45–25.00 | everything settles; hat lands crooked | moon back in its place |
| 25.50 / 25.85 / 26.12 | he plants the crescent sapling, two pats | |
| 26.35 | it sprouts and lights | |
| 26.85 | the leaves close, as they opened | |

## Camera

One shot, no cuts. Long lens (19–31°), high three-quarter. Tracks beside the barrow (0–8.3), drops into the chase and stays on the
rolling moon (9–13.7), holds low over the pond, then backs away and tilts up as the hill rises (17.3–20), widens for the setting of the
moon (22.1), swoops home to the bank (23.5–25) and ends in a slow push-in. Keys are smoothed with a gaussian, so speed never jumps.

## Palette

| | hex |
|---|---|
| darkest violet / ultramarine night | `#20107A` `#1C1488` `#2A1EA6` (sky), `#2A2294` (stone) |
| crimson, coral, hot pink foliage | `#DE1C40` `#FF5440` `#F24848` `#FF3C92` |
| moonlight | `#FFF3CF` `#FFE2A2` `#F6BE78` |
| gardener: plum hat, blue coat (the accent) | `#8A1AB0` `#C42CB4`, `#1660DC` `#22A4EC` |
| fireflies | `#80FFD0` |

Every material is a five-key ramp from saturated violet shade to warm light, so shade is always a colour.

## Hidden details

1. The hill breathes from the first frame.
2. The sapling he plants at the end rides in his back pocket from the first frame.
3. Whiskers are reeds, the nose a rock and the closed eyelids two mounds before the turn.
4. A snail with a tiny lantern crosses the channel kerb and is waiting by the sapling at the end.
5. The scarecrow turns to watch the moon go by, and one of its stars falls off.
6. Reflected moons are in a different phase from the moons above them.
7. The barrow carries a brass bell.
8. The crates carry a crescent stencil.
9. A nursery row of young moon saplings, each with tiny moons.
10. A cottage with a round lit window on the hare's shoulder, still smoking while the hare stands up.
11. His hat lands crooked and stays that way.
12. The tune of the opening returns in the strings at the flood and on the music box at the planting.
13. The bass of the chase plays only when the moon touches the ground.
