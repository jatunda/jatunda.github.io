// The Values game's list of Values, in the order the owner gave it (72).
// Edit this list freely: a word or short phrase per Value, each once.
// Runs as a browser script (window.VALUES_LIST) and under Node (module.exports).
(function (root, list) {
  if (typeof module === "object" && module.exports) module.exports = list;
  else root.VALUES_LIST = list;
})(typeof self !== "undefined" ? self : this, [
  "Civic engagement", "Career excellence", "Collaboration",
  "Inclusiveness", "Order", "Success", "Work ethic", "Humor",
  "Creativity", "Nonconformity", "Patience", "Curiosity", "Growth",
  "Assertiveness", "Solitude", "Spirituality", "Self-expression",
  "Forgiveness", "Fun", "Wisdom", "Compassion", "Humility", "Beauty",
  "Passion", "Self-awareness", "Kindness", "Independence",
  "Social connection", "Vulnerability", "Empathy", "Mindfulness",
  "Genuineness", "Responsibility", "Gratitude", "Knowledge",
  "Honesty", "Loyalty", "Adventure", "Integrity", "Self-respect",
  "Openness", "Harmony", "Risk-taking", "Diversity", "Equality",
  "Parenting", "Justice", "Activism", "Service", "Environment",
  "Leadership", "Contribution", "Civility", "Health", "Family",
  "Courage", "Generosity", "Intuition", "Optimism", "Education",
  "Moderation", "Love", "Thrift", "Resilience", "Self-discipline",
  "Purpose", "Stability", "Respect", "Ambition", "Rationality",
  "Romance", "Simplicity",
]);
