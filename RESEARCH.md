# Research notes for Lastlight

I checked Cody’s public timeline and replies through the afternoon of December 29, 2026, Eastern time. The 15 relevant posts and replies I found match the list supplied by Grokbot. The linked launch footage and the [Deadswell site](https://deadswell.com/) establish the gameplay context. An older, separate first-person co-op game also appears in searches for Cody and zombies. It was excluded. Deleted, private, unindexed or later posts may be missing.

## Post review

| Date (ET) | Cody’s post | What it establishes |
| --- | --- | --- |
| Dec 22 | [First crowd experiment](https://x.com/webdevcody/status/2135598897875603802) | He reports a million zombies in a browser experiment. It doesn’t benchmark an entire survival match. |
| Dec 23 | [Timing reply](https://x.com/webdevcody/status/2135747594458656958) | He relays a language comparison. There is too little information to predict performance on another machine. |
| Dec 23 | [Area strike](https://x.com/webdevcody/status/2135750306273104226) | An area attack makes the scale of the crowd tangible. |
| Dec 24 | [Project motivation](https://x.com/webdevcody/status/2135965166424510520) | Mac availability motivated his own colony defense project. |
| Dec 24 | [Overnight build](https://x.com/webdevcody/status/2136158330154631327) | Blood handles computation in the browser. |
| Dec 26 | [Two-day progress](https://x.com/webdevcody/status/2136716027694100731) | A working strategy game had emerged from the crowd experiments. |
| Dec 27 | [Steam plans](https://x.com/webdevcody/status/2137274844148551847) | He discusses a possible future Steam release. |
| Dec 27 | [Browser access](https://x.com/webdevcody/status/2137286651671986598) | He explains why the early browser version was private. |
| Dec 28 | [Blood setup](https://x.com/webdevcody/status/2137556739004186767) | He credits the setup skill and describes large crowds. |
| Dec 29 | [Launch and trailer](https://x.com/webdevcody/status/2137945052982989071) | He confirms Blood compiled to WASM in a browser and packaged with Electron. The footage emphasizes visibility, darkness, searchlights and breaches. |
| Dec 29 | [Release link](https://x.com/webdevcody/status/2137945055830913239) | Links the project to Deadswell. |
| Dec 29 | [Comparison](https://x.com/webdevcody/status/2137983709089325357) | He describes his familiarity with the inspiration and the Mac constraint. |
| Dec 29 | [Development costs](https://x.com/webdevcody/status/2137983962215518659) | He emphasizes the time spent playtesting. |
| Dec 29 | [Models](https://x.com/webdevcody/status/2137985185731711066) | The modeling pipeline remains unconfirmed. |
| Dec 29 | [Naming](https://x.com/webdevcody/status/2137985387809104186) | He wanted to avoid a conflicting game title. |

The [Dec 25 rendering comment](https://x.com/webdevcody/status/2136604603303219310) concerns another developer’s game. It offers no evidence for Deadswell’s rendering API.

## Decisions

The [official description of They Are Billions](https://store.steampowered.com/app/644930/They_Are_Billions/) highlights tactical pause, population management, expansion, noise and cascading infection. [Deadswell](https://deadswell.com/) adds advance warning, support fire and a twelve-night goal. Its site estimates about 23,000 attackers in its final Survivor wave. Its development demos give no dependable frame-rate target for this project.

- Keep the decisions that affect the next attack. Grow the workforce or close a gap, move rangers toward the threatened side, and decide when to spend a firestrike. The seven-night Lastlight scenario is an original shorter game with one woodland biome.
- Use [Blood](https://blood-lang.org/) and the [Blood skill](https://github.com/anomalyco/blood/tree/dev/skills/blood). The official [freestanding benchmark](https://github.com/anomalyco/blood/tree/dev/bench/wasm) demonstrates the browser ABI. There is no desktop wrapper.
- Adopt the suggested 20 Hz simulation, reverse weighted flow field, compact tile lists, seeded maps, direct typed-array access and batched rendering. The map is bounded, so a dense grid replaces a general-purpose spatial hash. Fixed records keep the shared memory layout simple. No per-infected calls cross the WASM boundary. I switched from instanced quads to a single indexed draw after testing software WebGL in Chrome.
- Treat 20,000 as a stress test and measure it separately. The normal final wave has 2,600 new attackers. A 60 FPS goal depends on device, browser, zoom and visible overdraw.
- Use original illustrated sprites and a cold forest palette. The camera uses a fixed isometric projection. There is no implication that Cody used this rendering method.
- Defer ammunition supply, additional climates, trading, a research tree and desktop packaging. They introduce extra balancing and interface work before the core survival loop has been tested by players.
