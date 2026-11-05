export const STORIES_PER_ROOM = 6;
export function createMuseumCollection(album) {
  const fallback = album.cover?.image || "assets/favicon.svg";
  const stories = (album.spreads || []).map((chapter, index) => {
    const room = Math.floor(index / STORIES_PER_ROOM);
    const works = [-1, 1].map((side, offset) => {
      const media = chapter[side === -1 ? "left" : "right"] || {};
      return { ...media, src: media.src || media.poster || fallback,
        label: media.label || chapter.chapter, date: chapter.date, chapter: chapter.chapter,
        note: chapter.note, storyId: chapter.id, storyNumber: index + 1, room,
        z: -2 - (index % STORIES_PER_ROOM) * 8, side, index: index * 2 + offset };
    });
    return { ...chapter, number: index + 1, room, works };
  });
  return { stories, works: stories.flatMap(story => story.works), roomCount: Math.ceil(stories.length / STORIES_PER_ROOM) };
}
