import { z } from "zod";

import { passwordMismatchMessage } from "./passwordMatch";

export const nameSchema = z
  .string()
  .trim()
  .min(2, "Имя должно содержать минимум 2 символа")
  .max(100, "Имя должно содержать не более 100 символов");
export const emailSchema = z.string().email("Введите корректный email");
export const passwordSchema = z.string().min(1, "Введите пароль");

export const registerSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: passwordMismatchMessage,
  });

export type RegisterFormData = z.infer<typeof registerSchema>;
