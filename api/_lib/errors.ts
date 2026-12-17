import { z } from "zod";

export class ApiError extends Error {
  constructor(
    public status: number,
    public error: string,
    message?: string,
  ) {
    super(message || error);
    this.name = "ApiError";
  }
}

export function validateRequest<T extends z.ZodSchema>(
  schema: T,
  data: unknown,
): z.infer<T> {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      throw new ApiError(
        400,
        "Validation Error",
        error.errors.map((err) => err.message).join(", "),
      );
    }
    throw error;
  }
}
