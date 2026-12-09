import { z } from "zod";
import { lessonTypes, playPreferences } from "./lesson-types";
export const requestSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email("Enter a valid email address.").max(254),
    phone: z.string().trim().max(30),
    lesson_type: z.enum(lessonTypes),
    duration: z.union([z.literal(60), z.literal(90)]),
    participants: z.number().int().min(1).max(4),
    preferred_local: z
      .string()
      .regex(
        /^\d{4}-\d{2}-\d{2}T\d{2}:(00|30)$/,
        "Choose a 30-minute time slot (for example 10:00 or 10:30).",
      ),
    court_id: z.string().uuid().nullable(),
    package_id: z.string().uuid().nullable(),
    level: z.enum(["New to tennis", "Beginner", "Intermediate", "High school"]),
    play_preference: z.enum(playPreferences).optional(),
    goals: z.string().trim().max(1000),
    adult_rackets: z.number().int().min(0).max(4),
    junior_rackets: z.number().int().min(0).max(4),
    recurrence: z.enum(["One time", "Weekly", "Multiple per week", "Custom"]),
    recurrence_notes: z.string().max(500),
    referral: z.string().max(200),
    guardian: z.literal(true),
  })
  .superRefine((v, c) => {
    if (
      (v.lesson_type !== "group" && v.participants !== 1) ||
      (v.lesson_type === "group" && v.participants < 2)
    )
      c.addIssue({
        code: "custom",
        message:
          "One-on-one sessions are for one player. Groups are for 2–4 players.",
      });
    if (v.package_id && (v.duration !== 60 || v.lesson_type === "play"))
      c.addIssue({
        code: "custom",
        message: "Packages are for 60-minute private or group coaching.",
      });
    if (v.play_preference && v.lesson_type !== "play")
      c.addIssue({
        code: "custom",
        message: "Hitting preferences apply to Play with a Coach.",
      });
    if (v.adult_rackets + v.junior_rackets > v.participants)
      c.addIssue({
        code: "custom",
        message: "Request at most one racket per participant.",
      });
  });
