/** Trimmed copies of real OSRS Wiki pages, for fishing.test.ts. */

/** "Fishing spots" */
export const SPOTS = `==Land fishing spots==
{| class="wikitable"
!Styles
!Tools and bait
!Catches
!Locations
|-
|[[Fishing spot (small net, bait)|Net (small)/Bait]]
|{{plink|Small fishing net}}<br />{{plink|Fishing rod}} and {{plink|Fishing bait}}
|
{{plink|Raw shrimps}} ([[small fishing net|net]])<br />
{{plink|Raw anchovies}} (net)<br />
{{plink|Raw sardine}} (bait)<br />
{{plink|Raw herring}} (bait)
|[[File:Free-to-play icon.png|link=Free-to-play]] [[Draynor Village]]<br />
[[File:Free-to-play icon.png|link=Free-to-play]] [[Lumbridge Swamp]]<br />
[[File:Free-to-play icon.png|link=Free-to-play]] [[Musa Point]]<br />
[[File:Free-to-play icon.png|link=Free-to-play]] [[Rimmington|Coastline near Rimmington]]<br />
[[File:Free-to-play icon.png|link=Free-to-play]] [[Bandit Camp (Wilderness)|Wilderness Bandit Camp]]<br />
[[File:Free-to-play icon.png|link=Free-to-play]] [[Al Kharid]]<br />
[[File:Free-to-play icon.png|link=Free-to-play]] [[Corsair Cove]]<br />
[[File:Member icon.png|link=Members]] [[Catherby]]<br />
[[File:Member icon.png|link=Members]] [[Entrana]]<br />
[[File:Member icon.png|link=Members]] [[Feldip Hills]]<br />
[[File:Member icon.png|link=Members]] [[Rellekka]]<br />
[[File:Member icon.png|link=Members]] [[Barbarian Outpost]]<br />
[[File:Member icon.png|link=Members]] [[Fishing Platform]]<br />
[[File:Member icon.png|link=Members]] [[Piscarilius]], west of the bank<br />
[[File:Member icon.png|link=Members]] South-West of [[Kastori]]<br />
[[File:Member icon.png|link=Members]] Northern & North-Western coast of [[Aldarin]]<br />
[[File:Member icon.png|link=Members]] [[Land's End]]<br />
[[File:Member icon.png|link=Members]] [[The Pandemonium]]
|-
|[[Fishing spot (swamp)|Bait (swamp)]]
| rowspan="2" |{{plink|Fishing rod}} and {{plink|Fishing bait}}
|{{plink|Slimy eel}}
|[[File:Member icon.png|link=Members]] [[Mort Myre Swamp]]
|-
|[[Fishing spot (The Stranglewood)|Cast (Stranglewood)]]
|{{plink|Raw pike}}<br/>
{{plink|Lobster pot}}<br/>
{{plink|Newspaper}}<br/>
{{plink|Old boot}}<br/>
{{plink|Casket}}<br/>
{{plink|Acorn}}<br/>
|[[File:Member icon.png|link=Members]] On the far-western dock in [[The Stranglewood]]
|-
|[[Fishing spot (aerial fishing)|Catch (aerial fishing)]]
|{{plink|Cormorant's glove}} with {{plink|King worm}} or {{plink|Fish chunks}}
|{{plink|Bluegill}}<br />
{{plink|Common tench}}<br />
{{plink|Mottled eel}}<br />
{{plink|Greater siren}}<br />
{{plink|Golden tench}}
|[[File:Member icon.png|link=Members]] [[Lake Molch]]
|}

==Boat fishing spots==
{| class="wikitable"
!Styles
!Tools and bait
!Catches
!Location
!Boat
|-
|[[Boat fishing spot (small net, bait)|Small net/Bait]]
|{{plink|Small fishing net}}<br />{{plink|Fishing rod}} and {{plink|Fishing bait}}
|
{{plink|Raw shrimps}} (small net)<br />
{{plink|Raw anchovies}} (small net)<br />
{{plink|Raw sardine}} (bait)<br />
{{plink|Raw herring}} (bait)
|[[Bay of Sarim]]<br>({{Map|type=maplink|mtype=pin|x=3097|y=3192|group=boat|title=[[Boat fishing spot (small net, bait)]]}})
|
Small net: {{ilink|Raft|pic=Map icon - Raft}} only<br>
Bait: {{ilinkp|Boat|pic=Map icon - Skiff}} any boat
|}

==Untradeable catch==
{| class="wikitable"
!Styles
!Tools and bait
!Catches
!Locations
|-
|[[Fishing spot (minnow)|Net (minnow)]]
| rowspan="2" |{{plink|Small fishing net}}
|{{plink|Minnow}}
|[[File:Member icon.png|link=Members]] [[Fishing Guild]]
|-
|[[Fishing spot (karambwanji)|Net (karambwanji)]]
|{{plink|Raw karambwanji}}<br />
{{plink|Raw shrimps}}
|[[File:Member icon.png|link=Members]] South of [[Tai Bwo Wannai]], near [[fairy ring]] {{fairycode|CKR}}
|-
|[[Ominous Fishing Spot]]
|{{plink|Fishing explosive}}
|Nothing (a [[Mogre]] will spawn)
|[[File:Member icon.png|link=Members]] [[Mudskipper point]]
|}
`;

/** "Tempoross" */
export const TEMPOROSS = `===Reward points===
Players earn points based on the activities they perform during the battle. The maximum score possible in a single game round is 32,000, at which point no more points can be gained; though this is only realistically achievable in specialty game modes such as Leagues and Deadman Mode.

{| class="wikitable"
!Activity
!Skill
!Points
|-
|Fishing harpoonfish
|{{SCP|Fishing}}
|5 per fish
|-
|Cooking harpoonfish
|{{SCP|Cooking}}
|10 per fish
|-
|Depositing harpoonfish
|{{SCP|Fishing}}
|20 per raw fish

20 per crystallised fish

65 per cooked fish
|-
|Repairing totems/masts
|{{SCP|Construction}}
|40
|-
|Dousing fires
|None
|40
|-
|Surviving the wave
|None
|10
|-
|Fishing the spirit pool
|{{SCP|Fishing}}
|55 per scatter
|}

===Experience per action===
====Levels 35–69====
*Catching [[Raw harpoonfish|harpoonfish]]: <math>exp = \\left\\lfloor\\left(450 + \\left(1000 - 450\\right) \\times \\left(\\text{baseFishingLevel} - 35\\right) / \\left(99 - 35\\right)\\right)\\right\\rfloor / 100</math>
*Filling the [[ammunition crate]]: <math>exp = \\left\\lfloor\\left(450 + \\left(1000 - 450\\right) \\times \\left(\\text{baseFishingLevel} - 35\\right) / \\left(99 - 35\\right)\\right)\\right\\rfloor / 10</math>
*Attacking the [[spirit pool]]: <math>exp = \\left\\lfloor\\left(450 + \\left(1000 - 450\\right) \\times \\left(\\text{baseFishingLevel} - 35\\right) / \\left(99 - 35\\right)\\right)\\right\\rfloor \\times 11 / 100</math>
====Levels 70–99====
*Catching [[Raw harpoonfish|harpoonfish]]: <math>exp = \\left\\lfloor\\left(890 + \\left(1000 - 890\\right) \\times \\left(\\text{baseFishingLevel} - 70\\right) / \\left(99 - 70\\right)\\right)\\right\\rfloor / 100</math>
*Filling the [[ammunition crate]]: <math>exp = \\left\\lfloor\\left(890 + \\left(1000 - 890\\right) \\times \\left(\\text{baseFishingLevel} - 70\\right) / \\left(99 - 70\\right)\\right)\\right\\rfloor / 10</math>
*Attacking the [[spirit pool]]: <math>exp = \\left\\lfloor\\left(890 + \\left(1000 - 890\\right) \\times \\left(\\text{baseFishingLevel} - 70\\right) / \\left(99 - 70\\right)\\right)\\right\\rfloor \\times 11 / 100</math>


==Rewards==
{{Main|Reward pool}}

After subduing Tempoross, players will receive reward permits based on their points earned. A permit allows one search of the [[reward pool]] at the Ruins of Unkah using a [[Small fishing net|small]] or [[big fishing net]]; one may be taken from the [[Spirit Angler (Reward pool)|spirit angler]] by the pool with the 'Take-net' option. One reward permit is given for the first 2,000 points scored, with an additional permit awarded for every 700 points beyond 2,000. Excess points count towards a linearly scaling chance for an additional permit.

[[Skill boosts]] '''do not''' affect the rewards received. Rewards are determined based upon the player's base [[Fishing]] level at the time of searching the pool, '''not''' when the permit is received.

Unlike [[Wintertodt]], no additional experience is awarded upon Tempoross' defeat, with all experience gained during the course of the fight.

''This drop table has a calculator: [[Calculator:Tempoross_reward_pool|Tempoross reward pool]]''

{| class="wikitable align-center-1 align-center-2"
|+Guaranteed{{nbsp}}permits
! style="width:50%;" |Points
! style="width:50%;" |Permits
|-
| 2,000 || 1
|-
| 2,700 || 2
|-
| 3,400 || 3
|-
| 4,100 || 4
|-
| 4,800 || 5
|-
| 5,500 || 6
|-
| 6,200 || 7
|-
| 6,900 || 8
|-
| 7,600 || 9
|-
| 8,300 || 10
|-
|9,000
|11
|-
|9,700
|12
|-
|10,400
|13
|-
|11,100
|14
|-
|11,800
|15
|-
|12,500
|16
|-
|13,200
|17
|-
|13,900
|18
|-
|14,600
|19
|-
|15,300
|20
|-
|16,000
|21
|}

===Unique rewards===
{{DropsLineReward|name=Spirit flakes|quantity=32-64|rarity=40/160|gemw=No|bucket=No}}
{{DropsLineReward|name=Casket (Reward pool)|quantity=1|rarity=8/160|gemw=No|bucket=No}}
{{DropsLineReward|name=Soaked page|quantity=5-25|rarity=149/8000|gemw=Yes|bucket=No}}
{{DropsLineReward|name=Fish barrel|quantity=1|rarity=1/400|raritynotes=<ref group="d" name="Pages">Replaced with 25 Soaked Pages if already owned.</ref> <ref group="d" name="Trade">Can be traded in to the [[Retired sailor]] for 25 Soaked Pages.</ref>|gemw=No|bucket=No}}
{{DropsLineReward|name=Tackle box|quantity=1|rarity=1/400|raritynotes=<ref group="d" name="Pages"/> <ref group="d" name="Trade"/>|gemw=No|bucket=No}}
{{DropsLineReward|name=Big harpoonfish|quantity=1|rarity=1/1600|raritynotes=<ref group="d" name="Trade"/>|gemw=No|bucket=No}}
{{DropsLineReward|name=Tome of Water (empty)|quantity=1|rarity=1/1600|raritynotes=<ref group="d" name="Trade"/>|bucket=No}}
{{DropsLineReward|name=Dragon harpoon|quantity=1|rarity=1/8000|gemw=Yes|bucket=No}}
{{DropsLineReward|name=Tiny tempor|quantity=1|rarity=1/8000|raritynotes={{CiteTwitter|author=Mod Zuko|url=https://twitter.com/JagexZuko/status/1392118795834122241|date=11 May 2021|archiveurl=https://reldo.runescape.wiki/i/102979|archivedate=11 May 2021|quote=|name=rewardPool}}|gemw=No|bucket=No}}
{{DropsTableBottom}}

==Experience rates==
===Not cooking===
Not cooking the [[Raw harpoonfish|harpoonfish]] means getting lower amounts of points/loot but significantly more experience. With the [[crystal harpoon]] and a Fishing level near 99, this is the fastest experience in the game if not using tick manipulation or very high action per minute methods. Without the crystal harpoon or if not near level 99 Fishing, [[drift net fishing]] will yield higher experience rates. 

{| class="wikitable align-center-1" style="text-align:right;"
! rowspan="2" | {{SCP|Fishing}} Level
! colspan="4" | XP/h
|-
! {{plink|Harpoon|txt=Regular}}<ref group="n">The standard harpoon, the [[barb-tail harpoon]], and [[Barbarian Fishing]] all have the same experience rates.</ref>
! {{plink|Dragon harpoon|txt=Dragon}}
! {{plink|Infernal harpoon|txt=Infernal}}
! {{plink|Crystal harpoon|txt=Crystal}}
|-
| 35
| 30,000
| {{NA}}
| {{NA}}
| {{NA}}
|-
| 70
| 62,000
| 66,000
| {{NA}}
| 77,000
|-
| 80
| 65,000
| 69,000
| 71,000
| 85,000
|-
| 90
| 68,000
| 72,000
| 74,000
| 92,000
|-
| 99
| 74,000
| 74,000
| 76,000
| 95,000<ref group="n">When playing a solo game, over 100,000 XP/hour is possible.</ref>
|}
<references group="n" />

===Cooking===
Cooking the [[Raw harpoonfish|harpoonfish]] means lower experience rate but significantly more points and, therefore, loot. It is recommended for Iron players and pet hunters to use the infernal harpoon when they reach the level requirements.

{| class="wikitable align-center-1" style="text-align:right;"
! rowspan="2" | {{SCP|Fishing}} Level
! colspan="4" | XP/h
|-
! {{plink|Harpoon|txt=Regular}}<ref group="n">The standard [[harpoon]], the [[barb-tail harpoon]], and [[Barbarian Fishing]] all have the same experience rates.</ref>
! {{plink|Dragon harpoon|txt=Dragon}}
! {{plink|Infernal harpoon|txt=Infernal}}
! {{plink|Crystal harpoon|txt=Crystal}}
|-
| 35
| 22,000
| {{NA}}
| {{NA}}
| {{NA}}
|-
| 70
| 52,000
| 54,000
| {{NA}}
| 58,000
|-
| 80
| 56,000
| 58,000
| 60,000
| 62,000
|-
| 90
| 60,000
| 62,000
| 64,000
| 66,000
|-
| 99
| 66,000
| 66,000
| 68,000
| 70,000
|}
`;

/** "Fish" */
export const FISH = `==Fish==
<onlyinclude>
{| class="wikitable sortable align-center-1 align-center-2 align-left-3 align-left-8 align-center-9 align-center-13" style="text-align:right;"
! rowspan=2 colspan=3 class=unsortable |Fish
! colspan=2 |{{SCP|Fishing}} [[Fishing]]
! colspan=2 |{{SCP|Cooking}} [[Cooking]]
! rowspan=2 |Caught with
! rowspan=2 data-sort-type=number |Heals
! colspan=3 |[[Grand Exchange|GE]] Price
! rowspan=2 |Members
|-
! data-sort-type=number |Level
! data-sort-type=number |Exp
! data-sort-type=number |Level
! data-sort-type=number |Exp
! data-sort-type=number |Raw
! data-sort-type=number |Cooked
! data-sort-type=number |Diff
|-
|{{plinkp|Raw shrimps}}||{{plinkp|Shrimps}}
|[[Raw shrimps|Shrimp]] ([[Shrimp|cooked]])
|1||10||1||30||Net||3
|{{Coins|{{GEP|Raw shrimps}}}}||{{Coins|{{GEP|Shrimps}}}}
|{{Coins|{{GEP|Shrimps|1}}-{{GEP|Raw shrimps|1}}}}
|{{Members|No}}
|-
|{{plinkp|Leaping trout}}||{{plinkp|Roe}}
|[[Leaping trout]] ([[Roe|cut]])
|48||50||1||10||Heavy rod||{{NA}}
|{{Coins|{{GEP|Leaping trout}}}}||{{Coins|{{GEP|Roe}}}}
|{{Coins|{{GEP|Roe|1}}-{{GEP|Leaping trout|1}}}}
|{{Members|Yes}}
|-
|{{plinkp|Raw swordfish}}||{{plinkp|Swordfish}}
|[[Raw swordfish|Swordfish]]<ref name="big version"/> ([[Swordfish|cooked]])
|50||100||45||140||Harpoon, Drift net||14
|{{Coins|{{GEP|Raw swordfish}}}}||{{Coins|{{GEP|Swordfish}}}}
|{{Coins|{{GEP|Swordfish|1}}-{{GEP|Raw swordfish|1}}}}
|{{Members|No}}
|-
|{{plinkp|Infernal eel}}||{{plinkp|Tokkul}}
|[[Infernal eel]] ([[Tokkul|smashed]])
|80||95||{{NA}}||{{NA}}||Oily rod with bait||{{NA}}
|{{NA}}||{{NA}}
|{{NA}}
|{{Members|Yes}}
|-
|{{plinkp|Minnow}}||{{NA}}
|[[Minnow]]
|82||26.1||{{NA}}||{{NA}}||Net||{{NA}}
|{{NA}}||{{NA}}
|{{NA}}
|{{Members|Yes}}
|-
|{{plinkp|Raw bluefin}}||{{plinkp|Bluefin}}
|[[Raw bluefin|Bluefin]]<ref name="big version"/> ([[Bluefin|cooked]])
|86||220.5||87||200||[[Deep sea trawling]], Rod||22
|{{Coins|{{GEP|Raw bluefin}}}}||{{Coins|{{GEP|Bluefin}}}}
|{{Coins|{{GEP|Bluefin|1}}-{{GEP|Raw bluefin|1}}}}
|{{Members|Yes}}
|}
`;
