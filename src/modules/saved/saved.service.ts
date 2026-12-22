import { ObjectId } from 'mongodb';
import { HttpError } from '../../lib/http-error.ts';
import type { AuthUser } from '../../middlewares/auth.ts';
import doctorRepository from '../doctor/doctor.repository.ts';
import { toPublicDoctor } from '../doctor/doctor.presenter.ts';
import savedRepository from './saved.repository.ts';

const notFound = () => new HttpError(404, 'DOCTOR_NOT_FOUND', 'Doctor not found.');

const list = async (user: AuthUser) => (await savedRepository.listDoctors(user.id)).map(toPublicDoctor);

const ids = async (user: AuthUser) => (await savedRepository.listIds(user.id)).map((id) => id.toHexString());

const add = async (user: AuthUser, doctorId: string) => {
  if (!ObjectId.isValid(doctorId)) throw notFound();
  const doctor = await doctorRepository.findById(new ObjectId(doctorId));
  if (!doctor || doctor.status !== 'verified') throw notFound();
  await savedRepository.add(user.id, doctor._id!);
};

const remove = async (user: AuthUser, doctorId: string) => {
  if (!ObjectId.isValid(doctorId)) throw notFound();
  await savedRepository.remove(user.id, new ObjectId(doctorId));
};

export default { list, ids, add, remove };
