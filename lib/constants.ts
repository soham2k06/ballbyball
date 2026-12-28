const navItems = [
  { name: "Matches", href: "/matches" },
  { name: "Teams", href: "/teams" },
  { name: "Players", href: "/players" },
  { name: "Records", href: "/records" },
  { name: "Rivalries", href: "/rivalries" },
  { name: "Compare", href: "/players/compare" },
  { name: "Instant Scoring", href: "/scorer" },
  { name: "Guide", href: "/guide" },
] as const;

const guideSteps = [
  {
    title: "Add players",
    notes: [
      "Add min. 2 players",
      "User can also add multiple players within one form",
    ],
    href: "/players",
  },
  {
    title: "Add teams",
    notes: ["Add min. 2 teams", "Select players from your created players"],
    href: "/teams",
  },
  {
    title: "Add Match",
    notes: [
      "Select teams from your created teams",
      "Create and click on a 'play' button to start the match and that's it",
    ],
    href: "/matches",
  },
] as const;

const faqs = [
  {
    question: "Is Ballbyball compatible with mobile devices?",
    answer:
      "Yes, Ballbyball is fully mobile responsive, allowing you to score matches conveniently on the go.",
  },
  {
    question:
      "Can I edit entities (matches, players, teams) after they've been added?",
    answer: `Yes, you can easily edit entities at any time. Simply locate the entity you wish and select the "Edit" option from the dropdown menu. Read more about it in the "Guide" section.`,
  },
  {
    question: "Can I analyze match statistics using Ballbyball?",
    answer:
      "Yes, Ballbyball offers statistical analysis features that allow you to delve into detailed match statistics and analytics, helping you gain insights into team and player performance.",
  },
  {
    question: "Does Ballbyball require adding players and teams to function?",
    answer:
      "Not necessarily, Ballbyball requires to add player only on full-featured app, but not for normal scoring",
  },
  {
    question: "Does Ballbyball require an internet connection to function?",
    answer:
      "Yes, Ballbyball requires an internet connection, but not for normal scoring",
  },
  {
    question: "What happens when a match is tied?",
    answer:
      "The match page offers a super over: one over and two wickets per side, with the team that batted second batting first. The side with more runs wins. If the super over is tied too, you can play another. Super over runs and wickets decide the result but don't count in player stats or records.",
  },
];

export { navItems, guideSteps, faqs };
