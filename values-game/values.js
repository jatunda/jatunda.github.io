// The Values game's list of Values, in the order the owner wrote it. Edit
// this list freely: one word per Value, each once. These are placeholders
// until the owner's own list replaces them.
// Runs as a browser script (window.VALUES_LIST) and under Node (module.exports).
(function (root, list) {
  if (typeof module === "object" && module.exports) module.exports = list;
  else root.VALUES_LIST = list;
})(typeof self !== "undefined" ? self : this, [
  "Adventure", "Authenticity", "Balance", "Beauty", "Belonging",
  "Challenge", "Community", "Compassion", "Courage", "Creativity",
  "Curiosity", "Faith", "Fairness", "Family", "Freedom",
  "Friendship", "Fun", "Generosity", "Gratitude", "Growth",
  "Health", "Honesty", "Humility", "Humor", "Independence",
  "Integrity", "Justice", "Kindness", "Knowledge", "Leadership",
  "Learning", "Love", "Loyalty", "Patience", "Peace",
  "Recognition", "Respect", "Responsibility", "Security", "Service",
  "Simplicity", "Spirituality", "Stability", "Success", "Teamwork",
  "Tradition", "Trust", "Wealth", "Wisdom", "Wonder",
]);
