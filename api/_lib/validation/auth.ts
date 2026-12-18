import { z } from "zod";

export const LoginSchema = z
  .object({
    email: z.string().email("Введите корректный email"),
    password: z.string().min(1, "Введите пароль"),
  })
  .strict();

export const RegisterSchema = LoginSchema.extend({
  password: z
    .string()
    .min(16, "Пароль должен быть не короче 16 символов")
    .regex(
      /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/,
      "Пароль должен содержать хотя бы один спецсимвол",
    ),
  name: z
    .string()
    .trim()
    .min(2, "Имя должно содержать минимум 2 символа")
    .max(100, "Имя должно содержать не более 100 символов"),
});

export const EmptyAuthSchema = z.object({}).strict();
