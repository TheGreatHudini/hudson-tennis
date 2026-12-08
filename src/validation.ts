import { z } from "zod";
export const requestSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email("Enter a valid email address.").max(254),
    phone: z.string().trim().max(30),
    lesson_type: z.enum(["private", "group"]),
    duration: z.number().int().min(30).max(120),
    participants: z.number().int().min(1).max(4),
    preferred_local: z.string().length(16),
    court_id: z.string().uuid().nullable(),
    package_id: z.string().uuid().nullable(),
    level: z.enum(["New to tennis", "Beginner", "Intermediate", "High school"]),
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
      (v.lesson_type === "private" && v.participants !== 1) ||
      (v.lesson_type === "group" && v.participants < 2)
    )
      c.addIssue({
        code: "custom",
        message:
          "Private lessons are for one player; groups are for 2–4 players.",
      });
    if (v.adult_rackets + v.junior_rackets > v.participants)
      c.addIssue({
        code: "custom",
        message: "Request at most one racket per participant.",
      });
  });
