import { config } from "dotenv";
import { z } from "zod";

config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  CORS_ORIGIN: z.string().optional(),
  JWT_SECRET: z.string().min(1),
  NORVION_WALLET_ID: z.string().optional(),
  NORVION_SECRET_KEY: z.string().optional(),
  NORVION_SIGNING_KEY: z.string().optional(),
  NORVION_BASE_URL: z.string().url().default("https://norvionsolution.com"),
  NORVION_WEBHOOK_URL: z
    .string()
    .url()
    .refine((value) => value.startsWith("https://"), "Webhook URL must use HTTPS")
    .optional(),
  FRONTEND_URL: z.string().optional(),
  EMAIL_HOST: z.string().optional(),
  EMAIL_USER: z.string().optional(),
  EMAIL_PASS: z.string().optional(),
  CLIENT_URL: z.string().optional(),
  ADMIN_EMAILS: z.string().optional(),
  SITE_URL: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

export const env: Env = envSchema.parse({
  NODE_ENV: process.env.NODE_ENV,
  PORT: process.env.PORT,
  DATABASE_URL: process.env.DATABASE_URL,
  CORS_ORIGIN: process.env.CORS_ORIGIN,
  JWT_SECRET: process.env.JWT_SECRET,
  NORVION_WALLET_ID: process.env.NORVION_WALLET_ID,
  NORVION_SECRET_KEY: process.env.NORVION_SECRET_KEY,
  NORVION_SIGNING_KEY: process.env.NORVION_SIGNING_KEY,
  NORVION_BASE_URL: process.env.NORVION_BASE_URL || undefined,
  NORVION_WEBHOOK_URL: process.env.NORVION_WEBHOOK_URL || undefined,
  FRONTEND_URL: process.env.FRONTEND_URL,
  EMAIL_HOST: process.env.EMAIL_HOST,
  EMAIL_USER: process.env.EMAIL_USER,
  EMAIL_PASS: process.env.EMAIL_PASS,
  CLIENT_URL: process.env.CLIENT_URL,
  ADMIN_EMAILS: process.env.ADMIN_EMAILS,
  SITE_URL: process.env.SITE_URL,
});

