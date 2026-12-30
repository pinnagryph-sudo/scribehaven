/* What changed, newest first. Written for everybody who uses the app: what it does and where to find it. Nothing about why it was made, who wanted it or how it was before. */
export const NEWS = [
  ["1.15.0", ["Recently deleted: projects, sections, characters, world entries, events and photos can be put back for 30 days. It's on the Projects page and in the settings.", "Find and replace, for one section or the whole project. Every change is shown first. It's in the search on the Write page.", "Drag sections by the dots in front of them to change their order. A chapter takes its scenes along."]],
  ["1.14.0", ["Prompts from your world: choose who the prompt is about, who else is there and what they are to each other, from strangers to exes.", "Each of those prompts comes with something that stands between the two.", "What's new appears on the desk after an update, and always in the settings under Updates."]],
  ["1.13.1", ["Prompts show the idea first, with the twist, heat level and ending on lines below."]],
  ["1.13.0", ["Timeline: put the events of a story in order, with dates, people and sections.", "Covers that suit the genre of a project.", "Read aloud, in the reader, with a choice of voice and speed.", "Themes can have soft, round, sharp or book-like shapes."]],
  ["1.12.0", ["Comments: select words in the text to leave one, and answer each other beside it.", "The desk lists what was written since your last visit."]],
];
const num = (v) => String(v).split(".").reduce((n, x) => n * 1000 + (+x || 0), 0);
export const newsAfter = (v) => (v ? NEWS.filter(([n]) => num(n) > num(v)) : []);
