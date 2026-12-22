import { z } from "zod";

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required").max(180),
  phone: z.string().trim().max(40).optional().nullable(),
  company: z.string().trim().max(120).optional().nullable(),
  timezone: z.string().trim().min(1).default("Asia/Kolkata"),
  notes: z.string().trim().max(2000).optional().nullable(),
});

export const createMeetingSchema = z.object({
  title: z.string().trim().min(1, "Meeting title is required").max(160),
  description: z.string().trim().max(3000).optional().nullable(),
  startTime: z.string().datetime({ message: "Valid ISO start time required" }),
  durationMinutes: z.number().int().min(10).max(480),
  timezone: z.string().trim().min(1).default("Asia/Kolkata"),
  clientIds: z.array(z.string()).default([]),
  extraEmails: z.array(z.string().trim().email()).default([]),
  notifyEmails: z.string().trim().max(2000).optional().nullable(),
  separateMeetings: z.boolean().optional().default(false),
  useSameLink: z.boolean().optional().default(true),
  personSlots: z
    .array(
      z.object({
        email: z.string().trim().email("Valid email is required for each person"),
        startTime: z.string().datetime({ message: "Valid start time required" }),
      })
    )
    .optional(),
  ignoreConflicts: z.boolean().optional().default(false),
});

export const updateMeetingSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(3000).optional().nullable(),
  startTime: z.string().datetime().optional(),
  durationMinutes: z.number().int().min(10).max(480).optional(),
  timezone: z.string().trim().min(1).optional(),
  status: z.enum(["SCHEDULED", "COMPLETED", "CANCELLED"]).optional(),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  timezone: z.string().trim().min(1).optional(),
  defaultDuration: z.number().int().min(15).max(180).optional(),
  availabilityRules: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        startTime: z.string().regex(/^\d{2}:\d{2}$/),
        endTime: z.string().regex(/^\d{2}:\d{2}$/),
        isActive: z.boolean(),
      })
    )
    .optional(),
});
