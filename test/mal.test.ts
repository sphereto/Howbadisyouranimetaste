import { test } from "node:test";
import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { parseMal, type XmlParser } from "../src/lib/mal";

const P = DOMParser as unknown as new () => XmlParser;
const wrap = (inner: string) => `<?xml version="1.0"?><myanimelist><myinfo><user_export_type>2</user_export_type></myinfo>${inner}</myanimelist>`;

test("parses a manga export: CDATA titles, statuses, ids and scores", () => {
  const { kind, rows } = parseMal(wrap(`
    <manga><manga_mangadb_id>100</manga_mangadb_id><manga_title><![CDATA[Solo Leveling]]></manga_title><manga_chapters>201</manga_chapters><my_read_chapters>200</my_read_chapters><my_read_volumes>5</my_read_volumes><my_score>9</my_score><my_status>Reading</my_status></manga>
    <manga><manga_mangadb_id>1</manga_mangadb_id><manga_title><![CDATA[Monster]]></manga_title><manga_chapters>162</manga_chapters><my_read_chapters>0</my_read_chapters><my_read_volumes>0</my_read_volumes><my_score>0</my_score><my_status>Plan to Read</my_status></manga>`), P);
  assert.equal(kind, "manga");
  assert.deepEqual(rows, [["Solo Leveling", "R", 200, 201, 5, "m", 100, 9], ["Monster", "P", 0, 162, 0, "m", 1, 0]]);
});

test("parses an anime export (watching, on-hold, dropped)", () => {
  const { kind, rows } = parseMal(wrap(`
    <anime><series_animedb_id>269</series_animedb_id><series_title><![CDATA[Bleach]]></series_title><series_episodes>366</series_episodes><my_watched_episodes>4</my_watched_episodes><my_score>7</my_score><my_status>Dropped</my_status></anime>
    <anime><series_animedb_id>57334</series_animedb_id><series_title><![CDATA[Dandadan]]></series_title><series_episodes>12</series_episodes><my_watched_episodes>11</my_watched_episodes><my_status>Watching</my_status></anime>
    <anime><series_title>Naruto</series_title><series_episodes>220</series_episodes><my_watched_episodes>2</my_watched_episodes><my_status>On-Hold</my_status></anime>`), P);
  assert.equal(kind, "anime");
  assert.deepEqual(rows.map(r => [r[0], r[1], r[2], r[3], r[5], r[6], r[7]]), [["Bleach", "D", 4, 366, "a", 269, 7], ["Dandadan", "R", 11, 12, "a", 57334, 0], ["Naruto", "H", 2, 220, "a", 0, 0]]);
});

test("clamps silly numbers and skips untitled entries", () => {
  const { rows } = parseMal(wrap(`<anime><series_title>X</series_title><series_episodes>-5</series_episodes><my_watched_episodes>9999999</my_watched_episodes><my_status>Completed</my_status></anime><anime><series_title></series_title></anime>`), P);
  assert.deepEqual(rows, [["X", "C", 100000, 0, 0, "a", 0, 0]]);
});

test("rejects files that are not a MyAnimeList export", () => {
  assert.throws(() => parseMal(`<other><manga/></other>`, P), /does not look like a myanimelist export/);
  assert.throws(() => parseMal(wrap(""), P), /no manga or anime/);
});
