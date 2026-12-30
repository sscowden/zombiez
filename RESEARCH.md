# Research notes for Lastlight

I checked Cody’s public timeline and replies through the evening of December 29, 2026, Eastern time, including a second pass via [the public timeline mirror](https://www.teapawt.net/webdevcody/with_replies). The 15 posts and replies with substantive game information I found match the list supplied by Grokbot. The linked launch footage and the [Deadswell site](https://deadswell.com/) establish the gameplay context. An older, separate first-person co-op game also appears in searches for Cody and zombies. It was excluded. Deleted, private, unindexed or later posts may be missing.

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

### Public gameplay review

I reviewed the [public trailer](https://deadswell.com/media/trailer.mp4), the five game screenshots on the [official site](https://deadswell.com/) and the developer’s [comparison page](https://deadswell.com/games-like-they-are-billions/). The trailer shows nighttime area strikes in the opening seconds, then the growth from a small camp into an industrial settlement. The middle shows weather, preparation, and tracking lights in a snowy defense. The last section emphasizes wall damage, breaches, groups of larger infected and a siege under artificial light.

| Decision visible in the public material | Lastlight implementation |
| --- | --- |
| Plan a perimeter before each assault | Pausable days, early warning by direction, radar, a fixed-gun coverage map with gap locations, attack alerts and a final encirclement |
| Choose how to build out a colony | 35 placeable structures and defenses, an existing command post, three levels for most buildings, a workforce, electricity, manufacturing and trade |
| Choose complementary weapons | Nine mobile roles, a motor pool, reinforced gates, observation posts, piercing and conventional guns, arc and flame weapons, traps, a tracking light, armor, six player-directed support tools and targeting priorities by gun or weapon type |
| Prioritize production and research | 24 projects across three queues, paid when work begins. The supply panel previews net production, factory inputs, storage and grid reserves at night with and without fuel. |
| Risk discovery while exploring | Optional fog of war with remembered scouting, dormant infected, noise, quiet orders, patrols, supply caches and timed survivor escorts |
| Recognize danger inside the perimeter | Fallen residences spread infection. An infirmary limits the outbreak and treats troops |
| Prepare for a changing landscape | Four original, seeded environments with crossings, heating, visibility, extraction and salvage differences |
| Read a chaotic night battle | Directional searchlights, captioned radio warnings, weapon-specific tracers and sound cues, numbered support patterns with a live count of visible targets, blast marks and lighting |
| Respond to a loss | In daylight, inspect each breached site, replace individual buildings at base or previous level, or pay to restore a barrier line. Restored guns remember their orders. |
| Continue between sessions | An automatic quicksave, dawn recovery, three local slots, portable JSON and five playable scenarios. Four run types and three difficulty settings |

The public materials establish visible feature categories. They do not disclose the complete commercial catalog, internal combat formulas, model pipeline, source code, rendering API, hardware or game performance. This review did not inspect the private build. Lastlight has independent art, layouts, unit roles, map generation, difficulty curves and scoring. Its fixed isometric camera uses illustrated sprites. The optional Electron build packages the same browser simulation for offline play. Eclipse adds a twelve-night campaign with an independent wave curve.

### Engineering choices

Keep the user’s [Blood](https://blood-lang.org/) workflow and [setup skill](https://github.com/anomalyco/blood/tree/dev/skills/blood). The [freestanding example](https://github.com/anomalyco/blood/tree/dev/bench/wasm) demonstrates the browser ABI. Use a 20 Hz simulation, a reverse weighted flow field, compact tile lists, seeded maps, typed arrays and batched rendering. A bounded grid permits dense indexing. A single indexed draw tested well on software WebGL. The benchmark in Cody’s reply and the large crowd demo do not establish an achievable FPS for a complete match.

Long watch ends with 20,000 attackers on Keeper. Eclipse ends with 22,500. The separate stress mode measures a different workload. The campaign includes production, targeting, destruction and effects. The stress mode starts with an undeveloped outpost and immediately adds a crowd. Performance depends on camera, visible density, GPU, browser and machine.
