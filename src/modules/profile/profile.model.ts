/** Fields a user may change on their own account. Role, email and suspension are not among them. */
export interface ProfileUpdate {
  name?: string;
  phone?: string;
  bio?: string;
  image?: string | null;
}

export const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
/** Decoded size limit for an uploaded photo. */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
