import { env } from '../../config/env.ts';
import { HttpError } from '../../lib/http-error.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import doctorRepository from '../doctor/doctor.repository.ts';
import { AVATAR_MAX_BYTES, AVATAR_TYPES, type ProfileUpdate } from './profile.model.ts';
import profileRepository from './profile.repository.ts';

const get = async (user: AuthUser) => {
  const [account, doctor] = await Promise.all([
    profileRepository.findById(user.id),
    user.role === 'operator' ? doctorRepository.findByUserId(user.id) : null,
  ]);
  if (!account) throw new HttpError(404, 'USER_NOT_FOUND', 'Account not found.');
  return {
    name: String(account.name ?? ''),
    email: String(account.email ?? ''),
    image: (account.image as string | null) ?? null,
    role: user.role,
    phone: String(account.phone ?? ''),
    // A doctor's bio is the one patients read on their public profile.
    bio: String(account.bio || doctor?.bio || ''),
    memberSince: account.createdAt ?? null,
    doctor: doctor ? { slug: doctor.slug, status: doctor.status } : null,
  };
};

const update = async (user: AuthUser, input: ProfileUpdate) => {
  await profileRepository.update(user.id, input);
  if (user.role === 'operator') {
    const doctor = await doctorRepository.findByUserId(user.id);
    if (doctor) {
      // Keep the public doctor page in step with the account.
      const sync: { image?: string | null; bio?: string } = {};
      if (input.image !== undefined) sync.image = input.image;
      if (input.bio) sync.bio = input.bio;
      if (Object.keys(sync).length > 0) await doctorRepository.update(doctor._id!, sync);
    }
  }
  return get(user);
};

/** Uploads a base64 data URL to ImgBB and returns the hosted image URL. */
const uploadAvatar = async (dataUrl: string) => {
  if (!env.IMGBB_API_KEY) {
    throw new HttpError(503, 'UPLOAD_NOT_CONFIGURED', 'Photo upload is not available. Paste an image link instead.');
  }
  const match = /^data:([a-z/]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match || !(AVATAR_TYPES as readonly string[]).includes(match[1])) {
    throw new HttpError(400, 'INVALID_IMAGE', 'Choose a PNG, JPG or WebP image.');
  }
  const base64 = match[2];
  if (Buffer.byteLength(base64, 'base64') > AVATAR_MAX_BYTES) {
    throw new HttpError(400, 'IMAGE_TOO_LARGE', 'Choose an image under 2 MB.');
  }

  const body = new URLSearchParams({ image: base64 });
  const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(env.IMGBB_API_KEY)}`, {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  const json = (await res?.json().catch(() => null)) as { data?: { display_url?: string; url?: string } } | null;
  const url = json?.data?.display_url ?? json?.data?.url;
  if (!res?.ok || !url) {
    throw new HttpError(502, 'UPLOAD_FAILED', 'The photo could not be uploaded. Please try again.');
  }
  return { url };
};

export default { get, update, uploadAvatar };
