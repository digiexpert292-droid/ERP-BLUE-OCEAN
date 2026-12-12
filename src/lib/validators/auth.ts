import { z } from "zod"

export const loginSchema = z.object({
  login: z
    .string()
    .trim()
    .min(1, "Enter your email")
    .pipe(z.email("Enter a valid email")),
  password: z.string().min(1, "Enter your password"),
  remember: z.boolean(),
})
export type LoginValues = z.infer<typeof loginSchema>

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email")
    .pipe(z.email("Enter a valid email")),
})
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

const strongPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .regex(/[a-z]/, "Add a lower-case letter")
  .regex(/[A-Z]/, "Add an upper-case letter")
  .regex(/\d/, "Add a number")

const confirmMatches = {
  path: ["confirm"],
  message: "Passwords do not match",
}

export const newPasswordSchema = z
  .object({ password: strongPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, confirmMatches)
export type NewPasswordValues = z.infer<typeof newPasswordSchema>

/** A signed-in person changing their own password. */
export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    password: strongPassword,
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, confirmMatches)
  .refine((v) => v.password !== v.current, {
    path: ["password"],
    message: "Choose a password different from the current one",
  })
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>

export const otpSchema = z.object({
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
})
