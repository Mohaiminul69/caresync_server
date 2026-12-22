import departmentRepository from './department.repository.ts';

const listWithCounts = async () => {
  const [departments, counts] = await Promise.all([
    departmentRepository.findAll(),
    departmentRepository.countVerifiedDoctors(),
  ]);
  const bySlug = new Map(counts.map((c) => [c._id, c.count]));
  return departments.map((d) => ({
    slug: d.slug,
    name: d.name,
    blurb: d.blurb,
    doctorCount: bySlug.get(d.slug) ?? 0,
  }));
};

export default { listWithCounts };
