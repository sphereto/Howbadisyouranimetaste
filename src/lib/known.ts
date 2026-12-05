import { norm } from "./text";
import type { Cast, Known } from "../types";

/* ---------- which titles may be named ----------
   An export can hold adult titles and titles that sexualise young characters, and it has no genre field to tell them apart.
   So only titles listed here are ever shown, joked about or sent to Claude. Everything else is only counted.
   Format: title ~ character ~ line about the character ~ line about the anime */
const KNOWN_RAW=`Solo Leveling~Jinwoo~jinwoo went from the weakest hunter to a whole shadow army and you cannot level up {one more time|one damn time}~the anime got everyone hyped and you still could not close it out
Tokyo Ghoul~Kaneki~kaneki changed his whole hair colour and you couldnt change {one status|one damn status}~did Root A put you off endings or something
Tokyo Ghoul:re~Haise~haise got a new name a new job and a new team and you cannot get {one new habit|one damn new habit}~you survived the anime and then quit here {wild|what the hell}
Kimetsu no Yaiba~Tanjiro~tanjiro carried a box up a mountain and you cannot carry yourself through {the ending|two damn chapters}~the anime is stretching that ending into movies and you could have just {read it|read the damn thing}
Oshi no Ko~Aqua~aqua stayed locked in on one goal for years and you could not stay locked in for {a few chapters|a few damn chapters}~you watched the idol song edits and called that {research|finishing it}
Mirai Nikki~Yuno~yuno kept a diary with way more commitment than you keep {this list|this shit}~even the anime knew how to end
Chainsaw Man~Denji~denji works harder for bread with jam than you work for {chapter one|a single damn chapter}~you saw one anime opening and thought you were {caught up|him}
Dandadan~Okarun~okarun runs faster than anyone and still could not outrun your {reading list|unholy backlog}~the opening goes hard so you assume you {read it all|know ball}
Mairimashita! Iruma-kun~Iruma~iruma cannot say no to anyone and you cannot say no to {another chapter|another damn chapter}~a wholesome demon school got more loyalty than {anything|literally anything} else here
Tensei shitara Slime Datta Ken~Rimuru~rimuru built a whole nation as a puddle and you cannot build a {finished list|single finished list}~the anime is mostly meetings and you said {more please|hell yes more}
Overlord~Ainz~ainz is a skeleton pretending he has a plan which is the same energy as {this list|this hot mess}~four seasons of that CG army and you still came back
Jigokuraku~Gabimaru~gabimaru survived a whole cursed island and you did not survive {the middle|the damn middle}~
Death Note~Light~light wrote names down with way more follow through than {this|this shit}~you think watching it made you a {strategist|genius}
One Piece~Luffy~luffy has chased one thing the entire time and you cannot pick {one series|one damn series}~
Naruto~Naruto~naruto never gave up and that is clearly not the lesson you {took|got out of it}~
Shingeki no Kyojin~Eren~eren kept moving forward and your backlog has not moved {at all|a damn inch}~
Jujutsu Kaisen~Gojo~gojo does more blindfolded than you do with your eyes {open|wide open}~
Boku no Hero Academia~Deku~deku takes notes on everyone and you cannot update {one status|one damn status}~
One Punch-Man~Saitama~saitama ends things in one hit and you end series at {chapter one|chapter fucking one}~
Sousou no Frieren~Frieren~frieren has all the time in the world and still would not wait for your {backlog|damn backlog}~
Spy x Family~Loid~loid keeps a fake family together and you cannot keep {one series|one damn series} going~
Vinland Saga~Thorfinn~thorfinn changed his whole life and you cannot change {a status|one damn status}~
Dr. Stone~Senku~senku rebuilt civilisation and you cannot rebuild {a reading habit|shit}~
Black Clover~Asta~asta never shuts up and never quits and only one of those {applies to you|sounds like you}~
Hunter x Hunter~Gon~this one takes long breaks and so do {you|you apparently}~
Monster~Tenma~tenma chased one man across a continent and you cannot chase {one ending|one damn ending}~
Ore dake Level Up na Ken~Jinwoo~jinwoo went from the weakest hunter to a whole shadow army and you cannot level up {one more time|one damn time}~
Fullmetal Alchemist: Brotherhood~Edward~edward gave up an arm and a leg for his goal and you cannot give up {one hour|one damn hour} of scrolling~
Cowboy Bebop~Spike~spike has never once hurried and you finally found someone who {makes you look productive|makes you look like a damn athlete}~
Steins;Gate~Okabe~okabe rewrote time itself and you cannot reorder a {plan to watch pile|damn plan to watch pile}~
Bleach~Ichigo~ichigo gets a new power up every arc and you get a new {excuse|damn excuse} every episode~
Hunter x Hunter (2011)~Gon~this one takes long breaks and so do {you|you apparently}~
Neon Genesis Evangelion~Shinji~shinji at least got in the robot and you cannot even get in the {queue|damn queue}~
Code Geass: Hangyaku no Lelouch~Lelouch~lelouch planned a whole rebellion and you cannot plan {one evening|one damn evening}~
Sword Art Online~Kirito~kirito cleared a hundred floors and you cannot clear {one backlog|one damn backlog}~
Mob Psycho 100~Mob~mob stays calm at one hundred percent and you crash out at {episode three|episode fucking three}~
Re:Zero kara Hajimeru Isekai Seikatsu~Subaru~subaru restarts from zero every time and you cannot even restart {one series|one damn series}~
Kono Subarashii Sekai ni Shukufuku wo!~Kazuma~kazuma has more excuses than you and somehow {a better finish rate|a better damn finish rate}~
Gintama~Gintoki~gintoki has hundreds of episodes in him and you have not made it past {the first arc|one damn arc}~
Cyberpunk: Edgerunners~David~david burned out in ten episodes and you burned out {faster|before the first damn fight}~
Horimiya
Kumo desu ga, Nani ka?
Owari no Seraph
Zom 100: Zombie ni Naru made ni Shitai 100 no Koto
Komi-san wa, Comyushou desu.
Another
Charlotte
Ajin
Tomodachi Game
Lycoris Recoil
Jibaku Shounen Hanako-kun
Vanitas no Karte
Kagurabachi
Gokurakugai
Katsute Kami Datta Kemono-tachi e
Kaoru Hana wa Rin to Saku
Tougen Anki
Kenja no Mago
Haikyuu!!
Blue Lock
Fullmetal Alchemist
Yakusoku no Neverland
Kaijuu 8-gou
Sakamoto Days
Dungeon Meshi
Koko wa Ore ni Makasete Saki ni Ike to Itte kara 10-nen ga Tattara Densetsu ni Natteita.
Nankoufuraku no Maoujou e Youkoso! Debuff wa Fuyou to Yuusha Party wo Oidasareta Kuro Madoushi, Maougun no Saikou Kanbu ni Mukaerareru
Kage no Eiyuu no Nichijou-tan: Yuusha no Ura de Anyaku Shiteita Saikyou no Agent. Soshiki ga Kaitai Sareta node, Shoutai Kakushite Hitonami no Nichijou wo Ouka suru.
Hazure Skill "Kinomi Master": Skill no Mi (Tabetara Shinu) wo Mugen ni Taberareru You ni Natta Ken ni Tsuite
Maryoku 0 de Saikyou no Daikenja: Sore wa Mahou dewa Nai, Butsuri da!
Koryuu nara Sude de Taosemasu kedo, Kore tte Joushiki ja Nai n desu ka?
Ichioku-nen Button wo Renda shita Ore wa, Kizuitara Saikyou ni Natteita: Rakudai Kenshi no Gakuin Musou
Ore wa Subete wo "Parry" suru: Gyaku Kanchigai no Sekai Saikyou wa Boukensha no Yume wo Miru
Tensei shitara Kozakana Datta kedo Ryuu ni Nareru Rashii node Ganbarimasu
Shirokuma Tensei: Mori no Shugoshin ni Natta zo Densetsu
Isekai Kuimetsu no Same
Tensei shite High Elf ni Narimashita ga, Slow Life wa 120-nen de Akimashita
Hell Mode: Yarikomizuki no Gamer wa Hai Settei no Isekai de Musou suru - Hajimari no Shoukanshi
Yuusha Party kara Tsuihou sareta kedo, EX Skill "Kotei Damage" ni Muteki no Sonzai ni Natta
Party kara Tsuihou sareta Sono Chiyushi, Jitsu wa Saikyou ni Tsuki
Doushitemo Hametsu Shitakunai Akuyaku Reijou ga Gendai Heiki wo Te ni Shita Kekka ga Kore desu
[Sekai Saikyou no Shitsuji] Black Shokuba wo Tsuihou sareta Ore, Koori no Reijou ni Hirowareru: Seikatsu Mahou wo Kushi shite Musou shiteitara Shiawase na Kurashi ga Hajimarimashita
Black Madougushi Guild wo Tsuihou sareta Watashi, Oukyuu Majutsushi toshite Hirowareru: White na Kyuutei de, Shiawase na Shinseikatsu wo Hajimemasu!
Isekai Tensei de Kenja ni Natte Boukensha Seikatsu: "Mahou Kairyou" de Isekai Saikyou
Shinjiteita Nakama-tachi ni Dungeon Okuchi de Korosarekaketa ga Gift "Mugen Gacha" de Level 9999 no Nakama-tachi wo Te ni Irete Moto Party Member to Sekai ni Fukushuu & "Zamaa!" Shimasu!`;
export const KNOWN = new Map<string, Known>(KNOWN_RAW.split("\n").map(l => { const [t, c = "", cl = "", al = ""] = l.split("~"); return [norm(t), { c, cl, al }] as [string, Known]; }));

/* kiss marry kill uses adult characters only: series ~ character ~ if killed ~ if married */
export const CAST: Cast[] = `Solo Leveling~Jinwoo~he has an army of shadows good luck with that~you just want someone who actually finishes the {grind|damn grind}
Tokyo Ghoul re~Haise~that man has been through {enough|enough shit} already~great coffee and two names for the price of one {smart|greedy as hell}
Overlord~Ainz~hes already a skeleton what is the {plan|fucking plan}~a skeleton with a whole guild how {practical|unhinged}
Monster~Tenma~you took out the one doctor in the {room|damn room}~a surgeon who is always on the run {bold|dumb as hell}
One Punch-Man~Saitama~no you didnt he did not even {notice|fucking notice}~youre only in it for the supermarket {sales|coupons and shit}
Spy x Family~Loid~he saw it coming and already {moved|moved the hell out}~that man lies to people for a living {romantic|red flag as hell}`.split("\n").map(l=>{const [t,c,kill,marry]=l.split("~");return{t,c,kill,marry}});
export const STOCK: string[] = ["Solo Leveling","Overlord","Monster","Tokyo Ghoul","One Piece","Death Note","Vinland Saga","Spy x Family","Chainsaw Man","Dr. Stone"];
