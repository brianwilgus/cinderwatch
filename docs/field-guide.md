# Cinderwatch field guide

Every tower, monster and boss, with its numbers and a picture from the game.

<!-- Made by tools/guide.js from the game's own data. Do not edit by hand: run "node tools/guide.js" again. -->

[Towers](#towers) · [Monsters](#monsters) · [Bosses](#bosses) · [Battlefields](#battlefields) · [Back to the README](../README.md)

Distances are in game units; the road is about 2.5 wide. Speeds are units per second. The pictures were taken in the game with an extra torch nearby, because much of the battlefield is dark.

## Towers

A tower has three levels. After the third you choose one of two final upgrades, shown in bold, and the choice is permanent. Selling returns 60% of what you spent.

### Archer tower

Fast flaming arrows that hit ground monsters and flyers. Armored monsters shrug many of them off.

|  | Upgrade | Price | Total spent | Range | Archers | Arrows per shot | Damage per arrow | Seconds per shot | Damage per second |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="field-guide/archer-1.jpg" width="180" alt="Archer tower, Level 1"> | Level 1 | 70 | 70 | 6.2 | 1 | 1 | 9 | 0.85 | 11 |
| <img src="field-guide/archer-2.jpg" width="180" alt="Archer tower, Level 2"> | Level 2 | 90 | 160 | 6.8 | 2 | 1 | 11 | 0.78 | 28 |
| <img src="field-guide/archer-3.jpg" width="180" alt="Archer tower, Level 3"> | Level 3 | 140 | 300 | 7.4 | 3 | 1 | 14 | 0.7 | 60 |
| <img src="field-guide/archer-volley.jpg" width="180" alt="Archer tower, Volley"> | **Volley** | 260 | 560 | 7.4 | 3 | 3 | 9 | 0.82 | 99 |
| <img src="field-guide/archer-longbow.jpg" width="180" alt="Archer tower, Longbow"> | **Longbow** | 240 | 540 | 10.1 | 3 | 1 | 20 | 0.7 | 86 |

### Bombard

Slow shells that burst and hurt everything close by. Ground targets only.

|  | Upgrade | Price | Total spent | Range | Damage | Blast radius | Seconds per shot | Damage per second, each monster hit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="field-guide/bombard-1.jpg" width="180" alt="Bombard, Level 1"> | Level 1 | 120 | 120 | 7.4 | 36 | 1.55 | 2.9 | 12 |
| <img src="field-guide/bombard-2.jpg" width="180" alt="Bombard, Level 2"> | Level 2 | 130 | 250 | 8 | 60 | 1.8 | 2.7 | 22 |
| <img src="field-guide/bombard-3.jpg" width="180" alt="Bombard, Level 3"> | Level 3 | 190 | 440 | 8.6 | 98 | 2.1 | 2.5 | 39 |
| <img src="field-guide/bombard-great.jpg" width="180" alt="Bombard, Great shells"> | **Great shells** | 320 | 760 | 8.6 | 105 | 2.8 | 2.5 | 42 |
| <img src="field-guide/bombard-twin.jpg" width="180" alt="Bombard, Twin guns"> | **Twin guns** | 320 | 760 | 8.6 | 98 | 2.1 | 1.55 | 63 |

It cannot hit anything closer than 2.3.

### Storm spire

Lightning that jumps from monster to monster and slows each one. Hits flyers too, and ignores armor.

|  | Upgrade | Price | Total spent | Range | Damage to the first | Monsters per bolt | Seconds per bolt | Slows by | Slows for |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="field-guide/spire-1.jpg" width="180" alt="Storm spire, Level 1"> | Level 1 | 110 | 110 | 5.5 | 17 | 3 | 2.3 | 36% | 1.3 s |
| <img src="field-guide/spire-2.jpg" width="180" alt="Storm spire, Level 2"> | Level 2 | 120 | 230 | 6 | 25 | 4 | 2.1 | 42% | 1.5 s |
| <img src="field-guide/spire-3.jpg" width="180" alt="Storm spire, Level 3"> | Level 3 | 180 | 410 | 6.5 | 35 | 6 | 1.9 | 48% | 1.7 s |
| <img src="field-guide/spire-chain.jpg" width="180" alt="Storm spire, Long chain"> | **Long chain** | 300 | 710 | 6.5 | 38 | 10 | 1.9 | 48% | 1.7 s |
| <img src="field-guide/spire-chill.jpg" width="180" alt="Storm spire, Deep chill"> | **Deep chill** | 280 | 690 | 6.5 | 38 | 6 | 1.9 | 65% | 2.5 s |

Each jump does a little less damage than the one before.

### Guard post

Footmen who stand on the road, block monsters and fight them. They cannot reach flyers.

|  | Upgrade | Price | Total spent | Range | Footmen | Health each | Damage per hit | Damage blocked | Replaced after |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="field-guide/guard-1.jpg" width="180" alt="Guard post, Level 1"> | Level 1 | 80 | 80 | 3.4 | 2 | 62 | 7 | 0% | 7 s |
| <img src="field-guide/guard-2.jpg" width="180" alt="Guard post, Level 2"> | Level 2 | 90 | 170 | 3.7 | 3 | 90 | 10 | 0% | 6 s |
| <img src="field-guide/guard-3.jpg" width="180" alt="Guard post, Level 3"> | Level 3 | 150 | 320 | 4 | 3 | 135 | 15 | 0% | 5 s |
| <img src="field-guide/guard-muster.jpg" width="180" alt="Guard post, Muster"> | **Muster** | 280 | 600 | 4 | 4 | 135 | 15 | 0% | 3.5 s |
| <img src="field-guide/guard-knights.jpg" width="180" alt="Guard post, Knights"> | **Knights** | 280 | 600 | 4 | 3 | 250 | 24 | 30% | 5 s |

## Monsters

Health, damage and gold are for the first wave of battlefield 1; [Battlefields](#battlefields) shows how they grow. Damage is what one blow does to a footman. Lives are what you lose if the monster reaches the beacon. First wave counts from the start of a run, with five waves to a battlefield.

|  | Monster | Health | Speed | Damage | Seconds per blow | Gold | Lives | First wave | Where | Special |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="field-guide/skel.jpg" width="180" alt="Skeleton"> | **Skeleton** | 34 | 1.35 | 9 | 0.95 | 6 | 1 | 1 | Everywhere | – |
| <img src="field-guide/rat.jpg" width="180" alt="Giant rat"> | **Giant rat** | 13 | 2.65 | 5 | 0.6 | 3 | 1 | 2 | Everywhere | – |
| <img src="field-guide/bat.jpg" width="180" alt="Bat"> | **Bat** | 20 | 2.3 | – | – | 6 | 1 | 2 | Everywhere | Flies: only archers and spires reach it. |
| <img src="field-guide/ghoul.jpg" width="180" alt="Ghoul"> | **Ghoul** | 40 | 1.85 | 14 | 0.7 | 7 | 1 | 2 | More in Ashen Pass and Duskmesa | Up to 55% faster as it is hurt. |
| <img src="field-guide/scarab.jpg" width="180" alt="Scarab"> | **Scarab** | 9 | 2.5 | 3 | 0.6 | 1 | 1 | 2 | Only Duskmesa | Slips past footmen. |
| <img src="field-guide/slime.jpg" width="180" alt="Slime"> | **Slime** | 95 | 0.82 | 12 | 1.2 | 9 | 1 | 3 | More in Mirefen; fewer in Frostfall, Emberscar and Duskmesa | Moves in hops. Bursts into 2 slimelets. |
| <img src="field-guide/spider.jpg" width="180" alt="Cave spider"> | **Cave spider** | 20 | 2.25 | 6 | 0.6 | 3 | 1 | 3 | More in Mirefen; fewer in Duskmesa | Slips past footmen. |
| <img src="field-guide/slimelet.jpg" width="180" alt="Slimelet"> | **Slimelet** | 30 | 1.2 | 6 | 1 | 3 | 1 | From a slime | With slimes | Moves in hops. |
| <img src="field-guide/knight.jpg" width="180" alt="Skeleton knight"> | **Skeleton knight** | 118 | 1 | 17 | 1.05 | 15 | 1 | 4 | Everywhere | Takes 35% of arrow damage. |
| <img src="field-guide/wolf.jpg" width="180" alt="Dire wolf"> | **Dire wolf** | 38 | 2.7 | 19 | 0.7 | 7 | 1 | 4 (2 in Frostfall) | More in Frostfall | – |
| <img src="field-guide/bomber.jpg" width="180" alt="Sapper"> | **Sapper** | 38 | 1.55 | – | – | 8 | 2 | 4 (2 in Emberscar) | More in Emberscar and Duskmesa; fewer in Mirefen | Its keg blows up when it dies: 46 damage to monsters nearby, and it hurts footmen too. |
| <img src="field-guide/wraith.jpg" width="180" alt="Wraith"> | **Wraith** | 58 | 1.3 | – | – | 11 | 1 | 5 (3 in Ashen Pass) | More in Ashen Pass and Frostfall | Fades for 1.7 s, then is solid for 3 s. While faded, arrows and swords miss and the rest does half damage. |
| <img src="field-guide/toad.jpg" width="180" alt="Bog toad"> | **Bog toad** | 78 | 1 | 14 | 1 | 9 | 1 | 5 (2 in Mirefen) | More in Mirefen; none in Frostfall, Emberscar and Duskmesa | Moves in hops. |
| <img src="field-guide/wisp.jpg" width="180" alt="Wisp"> | **Wisp** | 10 | 3 | – | – | 2 | 1 | 5 (3 in Mirefen) | More in Mirefen and Emberscar; fewer in Frostfall | Flies: only archers and spires reach it. |
| <img src="field-guide/drummer.jpg" width="180" alt="War drummer"> | **War drummer** | 92 | 1.15 | 9 | 1 | 14 | 1 | 6 | Everywhere | Monsters near it walk 30% faster. |
| <img src="field-guide/gargoyle.jpg" width="180" alt="Gargoyle"> | **Gargoyle** | 90 | 1.6 | – | – | 13 | 1 | 6 (4 in Emberscar) | More in Emberscar | Flies: only archers and spires reach it. Takes 50% of arrow damage. |
| <img src="field-guide/necro.jpg" width="180" alt="Necromancer"> | **Necromancer** | 105 | 0.85 | 8 | 1.2 | 18 | 1 | 7 (5 in Ashen Pass) | More in Ashen Pass | Calls 2 skeletons every 7.5 s, up to 3 times. |
| <img src="field-guide/mummy.jpg" width="180" alt="Mummy"> | **Mummy** | 135 | 0.9 | 19 | 1.1 | 14 | 1 | 7 (4 in Duskmesa) | More in Duskmesa; none in Mirefen | Bursts into 3 scarabs. |
| <img src="field-guide/brute.jpg" width="180" alt="Troll"> | **Troll** | 360 | 0.82 | 37 | 1.4 | 30 | 2 | 8 | Everywhere | Heals 3.5% of its health a second when left alone. |
| <img src="field-guide/golem.jpg" width="180" alt="Golem"> | **Golem** | 470 | 0.62 | 40 | 1.5 | 34 | 2 | 8 (6 in Frostfall, 6 in Emberscar) | More in Frostfall and Emberscar | Takes 35% of arrow damage. Slowed 50% less. |
| <img src="field-guide/brood.jpg" width="180" alt="Brood mother"> | **Brood mother** | 230 | 0.92 | 22 | 1 | 24 | 2 | 9 (6 in Mirefen) | More in Mirefen | Bursts into 5 cave spiders. |

## Bosses

The fifth wave of every battlefield brings the boss of that land. Every boss pays 200 gold on battlefield 1 and costs 5 lives if it gets through. Slowing works less than half as well on bosses.

|  | Boss | Health | Speed | Damage | Seconds per blow | Land | Special |
| --- | --- | --- | --- | --- | --- | --- | --- |
| <img src="field-guide/giant.jpg" width="180" alt="Bone Giant"> | **Bone Giant** | 1500 | 0.88 | 85 | 1.7 | Ashen Pass, first visit | Takes 85% of arrow damage. |
| <img src="field-guide/ogre.jpg" width="180" alt="Ogre"> | **Ogre** | 1680 | 0.8 | 96 | 1.8 | Ashen Pass, every second visit | Takes 85% of arrow damage. |
| <img src="field-guide/jotun.jpg" width="180" alt="Frost Jotun"> | **Frost Jotun** | 1380 | 0.8 | 96 | 1.8 | Frostfall | Takes 85% of arrow damage. Stomps every 10 s and freezes towers within 5.2 for 1.8 s. |
| <img src="field-guide/queen.jpg" width="180" alt="Brood Queen"> | **Brood Queen** | 1380 | 0.85 | 74 | 1.5 | Mirefen | Takes 85% of arrow damage. Calls 2 cave spiders every 8 s. |
| <img src="field-guide/colossus.jpg" width="180" alt="Magma Colossus"> | **Magma Colossus** | 1500 | 0.7 | 112 | 2 | Emberscar | Takes 70% of arrow damage. Slowed 30% less. 25% faster below 30% health. |
| <img src="field-guide/king.jpg" width="180" alt="The Buried King"> | **The Buried King** | 1500 | 0.86 | 85 | 1.7 | Duskmesa | Takes 85% of arrow damage. Calls 1 mummy every 9 s. |

## Battlefields

Each battlefield has five waves. The next one is in the next land, in this order: Ashen Pass, Frostfall, Mirefen, Emberscar, Duskmesa, then around again. A run starts in a random land.

Multiply the figures above by these. Start gold is an amount, not a multiplier.

| Battlefield | Waves | Start gold | Gold per kill | Monster damage | Monster health, first wave | Monster health, fifth wave | Boss health |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1–5 | 300 | ×1.00 | ×1.00 | ×1.00 | ×1.52 to ×1.79 | ×1.00 to ×1.37 |
| 2 | 6–10 | 380 | ×1.18 | ×1.13 | ×1.27 | ×1.93 to ×2.28 | ×1.40 to ×1.92 |
| 3 | 11–15 | 460 | ×1.36 | ×1.26 | ×1.54 | ×2.34 to ×2.76 | ×1.80 to ×2.47 |
| 4 | 16–20 | 540 | ×1.54 | ×1.39 | ×1.81 | ×2.75 to ×4.43 | ×2.20 to ×3.41 |
| 5 | 21–25 | 620 | ×1.72 | ×1.52 | ×2.08 | ×3.16 to ×6.44 | ×2.60 to ×4.43 |
| 6 | 26–30 | 700 | ×1.90 | ×1.65 | ×2.35 | ×3.57 to ×8.81 | ×3.00 to ×5.52 |
| 7 | 31–35 | 780 | ×2.08 | ×1.77 | ×2.62 | ×3.98 to ×11.53 | ×3.40 to ×6.67 |
| 8 | 36–40 | 860 | ×2.26 | ×1.90 | ×2.89 | ×4.39 to ×14.61 | ×3.80 to ×7.88 |

The game also follows how well you play. Each wave without a leak makes the next ones stronger, and letting three or more monsters through eases them. Where the table gives two figures, the first is for normal strength and the second is the upper limit for a player who keeps every wave clean. Up to battlefield 3, playing well mostly adds more monsters; later it also makes them tougher.

Final upgrades raise that limit further: with one on every pad, the game can raise its strength up to 2.6 times higher. This extra starts over on each battlefield.
