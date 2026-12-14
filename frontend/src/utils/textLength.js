// Counts characters the way the backend (express-validator isLength) does: an emoji counts as one
// character, not two UTF-16 units, and the invisible emoji style selectors U+FE0E/U+FE0F do not count.
// "Rất tốt 👍" is 9 characters, so it fails the 10-character minimum here as it does on the server.
export const textLength = (text) => [...String(text || '').replace(/[︎️]/g, '')].length;
