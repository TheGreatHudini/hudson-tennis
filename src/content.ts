export const business = {
  name: "Hudson Tennis Coaching",
  coach: "Hudson Daughters",
  city: "Bellingham, Washington",
  timezone: "America/Los_Angeles",
  email: "",
  phone: "",
  portrait: "",
  actionPhoto: "",
  biography:
    "I’ve played tennis for seven years, and what keeps me coming back is how much the game has to offer. It’s competitive, creative, and something you can enjoy for a lifetime. My goal is to help you find your confidence on the court—at your own pace.",
  experience:
    "I coached the Squalicum High School C team for a full season while competing on varsity, and have privately coached multiple players over the past several years. Some players I have coached have since progressed to varsity tennis.",
  highlights: [
    "First Team All-Conference",
    "Four years on varsity",
    "Four district appearances",
  ],
  history: [
    {
      season: "Freshman",
      wins: 10,
      losses: 2,
      placement: 10,
      recordVerified: true,
      placementVerified: false,
    },
    {
      season: "Sophomore",
      wins: 8,
      losses: 4,
      placement: 8,
      recordVerified: true,
      placementVerified: false,
    },
    {
      season: "Junior",
      wins: 8,
      losses: 4,
      placement: 5,
      recordVerified: false,
      placementVerified: false,
    },
    {
      season: "Senior",
      wins: 9,
      losses: 1,
      placement: 4,
      recordVerified: false,
      placementVerified: false,
    },
  ],
  proposedPricing: [
    [30, 2500, 2000],
    [45, 3500, 2500],
    [60, 4000, 3000],
    [90, 6000, 4500],
    [120, 8000, 6000],
  ],
  packages: {
    private: [
      [3, 11500],
      [5, 18500],
      [10, 36000],
    ],
    group: [
      [3, 8500],
      [5, 14000],
      [10, 27000],
    ],
  },
  faqs: [
    [
      "Who are lessons for?",
      "Children, teenagers, beginners, intermediate players, and high school players looking to improve. Adults are welcome too. A parent or guardian must arrange lessons for minors.",
    ],
    [
      "Do we need our own rackets?",
      "Complimentary rackets are available for private lessons. Group rackets are available on request, subject to inventory. Tennis balls are always provided. Bring athletic shoes and water.",
    ],
    [
      "Can siblings or friends learn together?",
      "Absolutely. Small groups of 2–4 players are a great way to learn together. Group prices are per participant.",
    ],
    [
      "Where do lessons take place?",
      "Lessons take place at Bellingham, Squalicum, or Sehome High School courts, subject to school practices, matches, weather, and school events. Hudson confirms the exact court before your lesson is approved. This is an independent business with no school or district affiliation.",
    ],
    [
      "What happens if it rains?",
      "Weather cancellations can be rescheduled without an additional charge. A weather cancellation does not use a package lesson.",
    ],
    [
      "How do I pay?",
      "Cash and Venmo are accepted. No online card payments are collected—payment details are shared only after Hudson confirms your lesson.",
    ],
    [
      "Is my requested time reserved?",
      "No. A request is pending until Hudson approves it. Only an approved appointment reserves time. Recurring schedules also require approval.",
    ],
    [
      "Can I focus on a particular skill?",
      "Yes—serving, technique, match preparation, high school preparation, or general improvement. There are no extra charges for a coaching focus.",
    ],
  ],
};
export const money = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
