import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/http-error.ts';
import { addDays, dhakaNow, formatDate, formatTime, isPast, toMinutes } from '../../lib/time.ts';
import appointmentRepository from '../appointment/appointment.repository.ts';
import type { ConsultMode, Doctor } from '../doctor/doctor.model.ts';
import doctorRepository from '../doctor/doctor.repository.ts';
import type { Slot, SlotState } from './slot.model.ts';
import slotRepository from './slot.repository.ts';

export const MAX_DAYS_AHEAD = 60;

export interface NewSlot {
  date: string;
  startTime: string;
  endTime: string;
  fee: number;
  mode: ConsultMode;
}

/** The logged-in operator's doctor profile; slots always belong to it. */
export async function getOwnDoctor(userId: string, mustBeVerified = false) {
  const doctor = await doctorRepository.findByUserId(userId);
  if (!doctor) {
    throw new HttpError(403, 'NO_DOCTOR_PROFILE', 'Your doctor profile has not been set up yet.');
  }
  if (mustBeVerified && doctor.status !== 'verified') {
    throw new HttpError(403, 'NOT_VERIFIED', 'You can add slots once your profile is verified.');
  }
  return doctor;
}

/** Adds open / held / booked to each slot, from the bookings that hold them. */
async function withState(slots: Slot[]) {
  const holders = await appointmentRepository.findHoldersForSlots(slots.map((s) => s._id!));
  const now = new Date();
  const stateBySlot = new Map<string, SlotState>();
  for (const h of holders) {
    const expired = h.status === 'pending' && h.holdExpiresAt !== null && h.holdExpiresAt < now;
    if (!expired) stateBySlot.set(h.slotId.toHexString(), h.status === 'pending' ? 'held' : 'booked');
  }
  return slots.map((s) => ({ slot: s, state: stateBySlot.get(s._id!.toHexString()) ?? ('open' as SlotState) }));
}

const toPublicSlot = ({ slot, state }: { slot: Slot; state: SlotState }) => ({
  id: slot._id!.toHexString(),
  date: slot.date,
  startTime: slot.startTime,
  endTime: slot.endTime,
  fee: slot.fee,
  mode: slot.mode,
  // Patients only need to know whether they can book it.
  available: state === 'open',
});

/** Bookable view of a verified doctor's upcoming slots. Public. */
const availability = async (doctor: Doctor, from: string, days: number) => {
  const today = dhakaNow().date;
  const start = from < today ? today : from;
  const slots = await slotRepository.findInRange(doctor._id!, start, addDays(start, days - 1));
  const upcoming = slots.filter((s) => !isPast(s.date, s.startTime));
  return (await withState(upcoming)).map(toPublicSlot);
};

const listMine = async (userId: string, from: string, to: string) => {
  const doctor = await getOwnDoctor(userId);
  const slots = await slotRepository.findInRange(doctor._id!, from, to);
  return (await withState(slots)).map(({ slot, state }) => ({
    id: slot._id!.toHexString(),
    date: slot.date,
    startTime: slot.startTime,
    endTime: slot.endTime,
    fee: slot.fee,
    mode: slot.mode,
    state,
  }));
};

const create = async (userId: string, input: NewSlot) => {
  const doctor = await getOwnDoctor(userId, true);

  if (!doctor.modes.includes(input.mode)) {
    throw new HttpError(400, 'MODE_NOT_OFFERED', 'Your profile does not offer this consultation mode.');
  }
  const minutes = toMinutes(input.endTime) - toMinutes(input.startTime);
  if (minutes < 10 || minutes > 240) {
    throw new HttpError(400, 'INVALID_DURATION', 'A slot must be between 10 minutes and 4 hours long.');
  }
  if (isPast(input.date, input.startTime)) {
    throw new HttpError(400, 'SLOT_IN_PAST', 'This time has already passed. Pick a later time.');
  }
  if (input.date > addDays(dhakaNow().date, MAX_DAYS_AHEAD)) {
    throw new HttpError(400, 'TOO_FAR_AHEAD', `Slots can be added up to ${MAX_DAYS_AHEAD} days ahead.`);
  }

  const overlap = await slotRepository.findOverlap(doctor._id!, input.date, input.startTime, input.endTime);
  if (overlap) {
    throw new HttpError(
      409,
      'SLOT_OVERLAP',
      `You already have a slot on ${formatDate(overlap.date)} from ${formatTime(overlap.startTime)} to ${formatTime(overlap.endTime)}. Pick a time that doesn’t overlap.`
    );
  }

  try {
    const slot = await slotRepository.insert({ doctorId: doctor._id!, ...input, createdAt: new Date() });
    return { id: slot._id.toHexString(), ...input, state: 'open' as SlotState };
  } catch (err) {
    // Two requests for the same start time at once: the unique index stops the second.
    if (slotRepository.isDuplicate(err)) {
      throw new HttpError(409, 'SLOT_OVERLAP', 'You already have a slot starting at this time.');
    }
    throw err;
  }
};

const remove = async (userId: string, slotId: string) => {
  const doctor = await getOwnDoctor(userId);
  const slot = ObjectId.isValid(slotId) ? await slotRepository.findById(new ObjectId(slotId)) : null;
  if (!slot || !slot.doctorId.equals(doctor._id!)) {
    throw new HttpError(404, 'SLOT_NOT_FOUND', 'This slot could not be found.');
  }
  const [{ state }] = await withState([slot]);
  if (state !== 'open') {
    throw new HttpError(409, 'SLOT_LOCKED', 'This slot has a booking and cannot be removed.');
  }
  await slotRepository.remove(slot._id!);
};

export default { availability, listMine, create, remove };
