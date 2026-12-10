import type { Vocab } from "../../types";
import { one, type Rnd } from "./core";

/* The house voice, in one place: lowercase, no punctuation, {typed then taken back|what stays}. Harsh by design.
   Every paragraph the engine writes opens and closes from these lists. */

export const OPENERS = [
  "i went through your whole list and {wow|damn} this is rough as hell",
  "ive seen your file and i need to {sit down|lie down} what the hell is this",
  "this list belongs to someone who {means well|tries} and still finishes fuck all",
  "okay so your list is a {mess|disaster} and honestly a bit of a shitshow"];
export const OPENERS2 = ["now the habits and {brace|sit down} for this", "as for how you behave {yikes|oh no}", "and your habits are {worse|a whole other problem}", "the habits though {my god|good lord}"];
export const CONNECT = ["and", "meanwhile", "also", "on top of that"];
export const CLOSERS = (v: Vocab, r: Rnd) => one(r, [
  "my advice is to {finish|actually finish} one damn thing and stop acting like the backlog is a hobby",
  `go ${v.go.toLowerCase()} something to the end for once you {coward|damn coward}`,
  "close the tabs delete the pile and pick one thing like a functioning {human|damn human}",
  "until then your list is a museum of {good intentions|bad damn decisions}",
  "start with the one at the finish line and dont {stop|fuck it up} this time"]);

/* Second lists: the head-to-head and the before-and-after. Each opener and closer carries one second thought. */
export const DUEL_OPEN = ["right so two lists walked in and neither one is {good|damn good}", "ive read both files and im {tired|exhausted and furious}", "lets compare two {problems|damn problems}"];
export const DUEL_OPEN2 = ["as for the details {brace|sit down}", "and then the specifics {oh no|oh my god}", "here is how the fight actually went {yikes|ugh}"];
export const DUEL_CLOSE = ["whoever wins this is still holding a list that should be {embarrassing|burned}", "neither of you should be allowed near a backlog ever {again|again you damn menace}", "go finish something and stop making me {judge|judge this shit}"];
export const DELTA_OPEN = ["ive compared the old export with the new one and {sigh|damn}", "so i found your old list and put it next to this one and {ouch|what the hell}", "time passed and your list {noticed|barely damn noticed}"];
export const DELTA_OPEN2 = ["the specifics are {grim|a whole damn mood}", "and then the numbers {oh no|oh hell}", "here is what actually moved {almost nothing|fuck all}"];
export const DELTA_CLOSE = ["come back with another export in a few months and {prove me wrong|damn well prove me wrong}", "progress is allowed you know you should {try it|try it just once}", "see you at the next export when this is somehow {worse|worse as hell}"];
