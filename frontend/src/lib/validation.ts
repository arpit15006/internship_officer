/**
 * Re-export shared Zod schemas for React Hook Form resolvers.
 * Schemas are NOT redefined here — single source of truth lives in @icmp/shared.
 */
export {
  loginSchema,
  changePasswordSchema,
  createAdvertisementSchema,
  updateAdvertisementSchema,
  rejectSchema,
  roundCompleteSchema,
  sendEmailSchema,
  type LoginInput,
  type ChangePasswordInput,
  type CreateAdvertisementInput,
  type UpdateAdvertisementInput,
  type RejectInput,
  type RoundCompleteInput,
  type SendEmailInput,
} from "@icmp/shared";
