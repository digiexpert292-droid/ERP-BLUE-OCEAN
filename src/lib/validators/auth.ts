import { z } from "zod"

const emailOrPhone = z
  .string()
  .trim()
  .min(1, "Enter your email or phone number")
  .refine(
    (v) => z.email().safeParse(v).success || /^\+?[\d\s-]{10,16}$/.test(v),
    "Enter a valid email or phone number",
  )

export const loginSchema = z.object({
  login: emailOrPhone,
  password: z.string().min(1, "Enter your password"),
  remember: z.boolean(),
})
export type LoginValues = z.infer<typeof loginSchema>

export const forgotPasswordSchema = z.object({ login: emailOrPhone })
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Use at least 8 characters")
      .regex(/[a-z]/, "Add a lower-case letter")
      .regex(/[A-Z]/, "Add an upper-case letter")
      .regex(/\d/, "Add a number"),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Passwords do not match",
  })
export type NewPasswordValues = z.infer<typeof newPasswordSchema>

export const otpSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
})
