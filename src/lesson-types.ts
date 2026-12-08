export const lessonTypes = ["private", "group", "play"] as const;
export type LessonType = (typeof lessonTypes)[number];
export const lessonNames = {
  private: "Private Coaching",
  group: "Group Coaching",
  play: "Play with a Coach",
} satisfies Record<LessonType, string>;
export const lessonName = (type: string) =>
  lessonNames[type as LessonType] ?? type;

export const playPreferences = [
  "Rallying",
  "Singles matches",
  "Match strategy",
  "General hitting practice",
] as const;
export const coachedGameplay =
  "90-minute coaching sessions include 60 minutes of instruction and 30 minutes of coached gameplay.";
