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
    title: "Add your players",
    intro: "Everyone who might play, on either side. You only do this once.",
    notes: [
      "Tap Add multiple and type or paste the names, one per line.",
      "You need at least two players for each team.",
      "Someone new turned up? Add them any time.",
    ],
    href: "/players",
    linkText: "Go to players",
    screen: "players",
    alt: "Adding five players at once by typing their names",
  },
  {
    title: "Make two teams",
    intro: "Players can be in as many teams as you like.",
    notes: [
      "Tap Build teams to tick who's at the ground and split them into two sides.",
      "Sort by form there to keep the sides even.",
      "Or tap Add team to pick one side at a time.",
    ],
    href: "/teams",
    linkText: "Go to teams",
    screen: "teams",
    alt: "Teams page with two teams, their captains and win rates",
  },
  {
    title: "Start the match",
    intro: "Pick the two teams, then who bats first and how many overs.",
    notes: [
      "Short a player? Leave Last player can bat alone ticked.",
      "One person playing for both sides is fine too.",
      "You can change the overs later from the match menu.",
    ],
    href: "/matches",
    linkText: "Go to matches",
    screen: "start",
    alt: "Starting a match with two teams selected",
  },
  {
    title: "Score every ball",
    intro: "Choose the two batters and the bowler, then tap what happened.",
    notes: [
      "Strike changes by itself, and you're asked for a new bowler after each over.",
      "Tapped the wrong thing? Undo takes back the last ball. Tap again to go further.",
      "Open Stats & Settings to change batters, bowler or squads mid-match.",
    ],
    href: "/matches",
    linkText: "Open your matches",
    screen: "scorer",
    alt: "Live scorer with the score, batters, bowler and scoring buttons",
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
    answer: `Yes, you can easily edit entities at any time. Open the menu on its card and choose "Edit".`,
  },
  {
    question: "Can I analyze match statistics using Ballbyball?",
    answer:
      "Yes, Ballbyball offers statistical analysis features that allow you to delve into detailed match statistics and analytics, helping you gain insights into team and player performance.",
  },
  {
    question: "Does Ballbyball require adding players and teams to function?",
    answer:
      "No. Instant scoring works without players, teams or an account. Add players and teams when you want scorecards, stats and records.",
  },
  {
    question: "Does Ballbyball require an internet connection to function?",
    answer:
      "You need a connection to open the site. If it drops while you're scoring, keep going: every ball is saved on your device and syncs once you're back online.",
  },
  {
    question: "What happens when a match is tied?",
    answer:
      "The match page offers a super over: one over and two wickets per side, with the team that batted second batting first. The side with more runs wins. If the super over is tied too, you can play another. Super over runs and wickets decide the result but don't count in player stats or records.",
  },
];

export { navItems, guideSteps, faqs };
