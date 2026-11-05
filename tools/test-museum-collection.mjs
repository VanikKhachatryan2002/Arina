import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createMuseumCollection, STORIES_PER_ROOM } from "../src/pages/museum-collection.mjs";
const album = JSON.parse(readFileSync(new URL("../album-data.json", import.meta.url), "utf8"));
test("every book story retains its full text and book order", () => {
  const c = createMuseumCollection(album);
  assert.equal(c.stories.length, album.spreads.length);
  assert.equal(c.works.length, album.spreads.length * 2);
  assert.equal(c.roomCount, Math.ceil(album.spreads.length / STORIES_PER_ROOM));
  album.spreads.forEach((chapter, i) => {
    assert.equal(c.stories[i].id, chapter.id);
    assert.equal(c.stories[i].note, chapter.note);
    assert.equal(c.stories[i].chapter, chapter.chapter);
    c.stories[i].works.forEach(work => {
      assert.equal(work.storyId, chapter.id);
      assert.equal(work.note, chapter.note);
      assert.ok(work.z >= -42 && work.z <= -2);
      assert.ok(work.src);
    });
  });
});
test("each room holds at most twelve frames and starts at its entrance", () => {
  const c = createMuseumCollection(album);
  for (let room = 0; room < c.roomCount; room++) {
    const works = c.works.filter(work => work.room === room);
    assert.ok(works.length > 0 && works.length <= 12);
    assert.equal(works[0].z, -2);
  }
  assert.equal(new Set(c.works.map(work => work.index)).size, c.works.length);
});
test("shared images never remove stories; video-only stories keep their videos", () => {
  const c = createMuseumCollection({cover:{image:"cover.webp"},spreads:[
    {id:"one",note:"First",left:{src:"shared.webp"},right:{src:"shared.webp"}},
    {id:"two",note:"Second",left:{src:"shared.webp"},right:{video:"memory.mp4",poster:"poster.webp"}},
    {id:"three",note:"Third",left:{video:"memory.mov"}}
  ]});
  assert.equal(c.stories.length,3);
  assert.equal(c.stories[1].works[1].video,"memory.mp4");
  assert.equal(c.stories[1].works[1].src,"poster.webp");
  assert.equal(c.stories[2].works[0].src,"cover.webp");
  assert.equal(c.stories[2].works[0].video,"memory.mov");
});
