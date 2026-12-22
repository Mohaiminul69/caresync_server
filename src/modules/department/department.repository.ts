import { doctorsCollection } from '../doctor/doctor.model.ts';
import { departmentsCollection } from './department.model.ts';

const findAll = () => departmentsCollection.find().sort({ name: 1 }).toArray();

/** Verified doctors per department slug. */
const countVerifiedDoctors = () =>
  doctorsCollection
    .aggregate<{ _id: string; count: number }>([
      { $match: { status: 'verified' } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ])
    .toArray();

export default { findAll, countVerifiedDoctors };
