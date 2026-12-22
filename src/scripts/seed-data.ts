// Demo data for the seed script: fictional doctors with realistic Bangladeshi details.

export const departments = [
  { slug: 'cardiology', name: 'Cardiology', blurb: 'Heart rhythm, blood pressure and chest pain' },
  { slug: 'neurology', name: 'Neurology', blurb: 'Migraine, seizures and stroke follow-up' },
  { slug: 'pediatrics', name: 'Pediatrics', blurb: 'Newborn to teen care and vaccinations' },
  { slug: 'dermatology', name: 'Dermatology', blurb: 'Acne, eczema, hair loss and skin allergies' },
  { slug: 'orthopedics', name: 'Orthopedics', blurb: 'Joint pain, fractures and spine care' },
  { slug: 'general-medicine', name: 'General Medicine', blurb: 'Fever, diabetes and routine check-ups' },
];

export interface SeedDoctor {
  name: string;
  she: boolean;
  department: string;
  specialty: string;
  focus: string;
  degrees: string;
  bmdcReg: string;
  years: number;
  patients: number;
  city: string;
  area: string;
  clinic: string;
  address: string;
  schedule: string;
  fee: number;
  modes: ('in-person' | 'online')[];
  expertise: string[];
  past: { role: string; place: string; period: string };
  status?: 'pending';
}

const both: SeedDoctor['modes'] = ['in-person', 'online'];
const inPerson: SeedDoctor['modes'] = ['in-person'];
const online: SeedDoctor['modes'] = ['online'];

export const doctors: SeedDoctor[] = [
  // Cardiology
  { name: 'Dr. Nusrat Jahan', she: true, department: 'cardiology', specialty: 'Cardiologist', focus: 'Interventional Cardiology', degrees: 'MBBS (Dhaka Medical College), MD (Cardiology, BSMMU), FACC', bmdcReg: 'A-48213', years: 12, patients: 2400, city: 'Dhaka', area: 'Panthapath', clinic: 'Green Road Heart Centre', address: 'House 12, Green Road, Panthapath, Dhaka', schedule: 'Sat–Thu, 4:00–8:30 PM', fee: 1200, modes: both, expertise: ['Hypertension', 'Chest pain evaluation', 'Heart failure', 'ECG & Echo review', 'Post-angioplasty care'], past: { role: 'Assistant Registrar', place: 'National Institute of Cardiovascular Diseases', period: '2015 – 2021' } },
  { name: 'Dr. Ayesha Siddiqua', she: true, department: 'cardiology', specialty: 'Cardiologist', focus: 'Preventive Cardiology', degrees: 'MBBS (Sir Salimullah Medical College), FCPS (Medicine), MD (Cardiology)', bmdcReg: 'A-51877', years: 11, patients: 1800, city: 'Dhaka', area: 'Shyamoli', clinic: 'Shyamoli Cardiac Care', address: 'Road 3, Ring Road, Shyamoli, Dhaka', schedule: 'Sun–Thu, 5:00–9:00 PM', fee: 1100, modes: inPerson, expertise: ['Cholesterol management', 'Hypertension', 'Palpitations', 'Women’s heart health'], past: { role: 'Medical Officer', place: 'Shaheed Suhrawardy Medical College Hospital', period: '2014 – 2019' } },
  { name: 'Dr. Kazi Mahfuzur Rahman', she: false, department: 'cardiology', specialty: 'Cardiologist', focus: 'Heart Failure & Echocardiography', degrees: 'MBBS (Chittagong Medical College), D-Card, MD (Cardiology)', bmdcReg: 'A-39054', years: 17, patients: 3900, city: 'Chattogram', area: 'GEC Circle', clinic: 'Port City Heart Clinic', address: '1220 CDA Avenue, GEC Circle, Chattogram', schedule: 'Sat–Wed, 5:00–9:00 PM', fee: 1300, modes: both, expertise: ['Heart failure', 'Echocardiography', 'Valvular heart disease', 'Hypertension'], past: { role: 'Associate Professor', place: 'Chittagong Medical College Hospital', period: '2012 – 2022' } },
  { name: 'Dr. Shamim Ahmed Chowdhury', she: false, department: 'cardiology', specialty: 'Cardiologist', focus: 'Clinical Cardiology', degrees: 'MBBS (Sylhet MAG Osmani Medical College), MD (Cardiology)', bmdcReg: 'A-55302', years: 9, patients: 1300, city: 'Sylhet', area: 'Zindabazar', clinic: 'Surma Heart & Medical Centre', address: 'Zindabazar Main Road, Sylhet', schedule: 'Sat–Thu, 6:00–9:30 PM', fee: 1000, modes: both, expertise: ['Chest pain', 'Hypertension', 'Diabetes and the heart', 'ECG review'], past: { role: 'Registrar', place: 'Sylhet MAG Osmani Medical College Hospital', period: '2017 – 2022' } },

  // Neurology
  { name: 'Dr. Tanvir Ahmed', she: false, department: 'neurology', specialty: 'Neurologist', focus: 'Headache & Epilepsy', degrees: 'MBBS (Dhaka Medical College), FCPS (Neurology)', bmdcReg: 'A-42761', years: 15, patients: 3100, city: 'Dhaka', area: 'Bashundhara', clinic: 'Bashundhara Neuro Clinic', address: 'Block C, Bashundhara R/A, Dhaka', schedule: 'Sat–Thu, 3:00–7:00 PM', fee: 1500, modes: inPerson, expertise: ['Migraine', 'Epilepsy', 'Stroke follow-up', 'Vertigo'], past: { role: 'Assistant Professor', place: 'National Institute of Neurosciences & Hospital', period: '2013 – 2020' } },
  { name: 'Dr. Rafiqul Islam', she: false, department: 'neurology', specialty: 'Neurologist', focus: 'Stroke & Movement Disorders', degrees: 'MBBS (Mymensingh Medical College), MD (Neurology, BSMMU)', bmdcReg: 'A-46120', years: 13, patients: 2200, city: 'Dhaka', area: 'Dhanmondi', clinic: 'Dhanmondi Brain & Spine Centre', address: 'House 41, Road 27, Dhanmondi, Dhaka', schedule: 'Sun–Thu, 4:00–8:00 PM', fee: 1200, modes: both, expertise: ['Stroke recovery', 'Parkinson’s disease', 'Tremor', 'Nerve pain'], past: { role: 'Registrar', place: 'Bangabandhu Sheikh Mujib Medical University', period: '2014 – 2020' } },
  { name: 'Dr. Laila Arjumand', she: true, department: 'neurology', specialty: 'Neurologist', focus: 'Neuromuscular Disorders', degrees: 'MBBS (Rajshahi Medical College), MD (Neurology)', bmdcReg: 'A-52418', years: 10, patients: 1500, city: 'Rajshahi', area: 'Laxmipur', clinic: 'Padma Neuro Care', address: 'Laxmipur More, Rajshahi', schedule: 'Sat–Wed, 5:00–8:30 PM', fee: 1000, modes: both, expertise: ['Peripheral neuropathy', 'Myasthenia gravis', 'Headache', 'Back pain with numbness'], past: { role: 'Medical Officer', place: 'Rajshahi Medical College Hospital', period: '2015 – 2021' } },
  { name: 'Dr. Mizanur Rahman Sarker', she: false, department: 'neurology', specialty: 'Neurologist', focus: 'Epilepsy & Sleep', degrees: 'MBBS (Khulna Medical College), FCPS (Neurology)', bmdcReg: 'A-58934', years: 8, patients: 900, city: 'Khulna', area: 'Sonadanga', clinic: 'Rupsha Neuro & Sleep Clinic', address: 'Majid Sarani, Sonadanga, Khulna', schedule: 'Sun–Thu, 6:00–9:00 PM', fee: 900, modes: online, expertise: ['Epilepsy', 'Insomnia', 'Migraine', 'Memory problems'], past: { role: 'Registrar', place: 'Khulna Medical College Hospital', period: '2018 – 2023' } },

  // Pediatrics
  { name: 'Dr. Farhana Rahman', she: true, department: 'pediatrics', specialty: 'Pediatrician', focus: 'Child Development', degrees: 'MBBS (Dhaka Medical College), DCH, FCPS (Paediatrics)', bmdcReg: 'A-53390', years: 9, patients: 2700, city: 'Dhaka', area: 'Dhanmondi', clinic: 'Little Steps Children’s Clinic', address: 'House 8/A, Road 13, Dhanmondi, Dhaka', schedule: 'Sat–Thu, 5:00–9:00 PM', fee: 1000, modes: both, expertise: ['Newborn care', 'Vaccinations', 'Growth & nutrition', 'Childhood asthma'], past: { role: 'Medical Officer', place: 'Dhaka Shishu Hospital', period: '2016 – 2021' } },
  { name: 'Dr. Nadia Kabir', she: true, department: 'pediatrics', specialty: 'Pediatrician', focus: 'Neonatology', degrees: 'MBBS (Holy Family Red Crescent Medical College), MD (Paediatrics)', bmdcReg: 'A-56021', years: 10, patients: 2100, city: 'Dhaka', area: 'Uttara Sector 7', clinic: 'Uttara Mother & Child Care', address: 'Road 18, Sector 7, Uttara, Dhaka', schedule: 'Sat–Thu, 6:00–9:30 PM', fee: 900, modes: online, expertise: ['Newborn jaundice', 'Breastfeeding support', 'Fever in infants', 'Vaccinations'], past: { role: 'Registrar', place: 'Bangladesh Institute of Child Health', period: '2015 – 2021' } },
  { name: 'Dr. Abdullah Al Mamun', she: false, department: 'pediatrics', specialty: 'Pediatrician', focus: 'Pediatric Gastroenterology', degrees: 'MBBS (Chittagong Medical College), FCPS (Paediatrics)', bmdcReg: 'A-47755', years: 14, patients: 3300, city: 'Chattogram', area: 'Agrabad', clinic: 'Agrabad Child Health Centre', address: 'Sheikh Mujib Road, Agrabad C/A, Chattogram', schedule: 'Sat–Thu, 4:30–8:30 PM', fee: 800, modes: both, expertise: ['Diarrhoea & dehydration', 'Abdominal pain', 'Nutrition', 'Vaccinations'], past: { role: 'Assistant Professor', place: 'Chattogram Maa-O-Shishu Hospital', period: '2012 – 2020' } },
  { name: 'Dr. Sumaiya Haque', she: true, department: 'pediatrics', specialty: 'Pediatrician', focus: 'Adolescent Health', degrees: 'MBBS (Sylhet MAG Osmani Medical College), DCH', bmdcReg: 'A-60418', years: 6, patients: 1100, city: 'Sylhet', area: 'Amberkhana', clinic: 'Sylhet Kids & Teens Clinic', address: 'Amberkhana Point, Sylhet', schedule: 'Sun–Thu, 5:00–8:00 PM', fee: 700, modes: both, expertise: ['Teen health', 'Allergies', 'School-age check-ups', 'Vaccinations'], past: { role: 'Medical Officer', place: 'Sylhet MAG Osmani Medical College Hospital', period: '2019 – 2023' } },

  // Dermatology
  { name: 'Dr. Sabrina Chowdhury', she: true, department: 'dermatology', specialty: 'Dermatologist', focus: 'Cosmetic & Clinical Dermatology', degrees: 'MBBS (Dhaka Medical College), DDV, MD (Dermatology)', bmdcReg: 'A-57212', years: 8, patients: 2000, city: 'Dhaka', area: 'Gulshan 2', clinic: 'Gulshan Skin & Laser Centre', address: 'Road 90, Gulshan 2, Dhaka', schedule: 'Sat–Thu, 4:00–8:00 PM', fee: 1300, modes: online, expertise: ['Acne & scars', 'Pigmentation', 'Hair fall', 'Eczema'], past: { role: 'Medical Officer', place: 'Bangabandhu Sheikh Mujib Medical University', period: '2016 – 2021' } },
  { name: 'Dr. Tahmina Begum', she: true, department: 'dermatology', specialty: 'Dermatologist', focus: 'Pediatric Dermatology', degrees: 'MBBS (Sir Salimullah Medical College), DDV', bmdcReg: 'A-54473', years: 7, patients: 1400, city: 'Dhaka', area: 'Bashundhara', clinic: 'Bashundhara Derma Clinic', address: 'Block D, Bashundhara R/A, Dhaka', schedule: 'Sun–Thu, 5:00–9:00 PM', fee: 1100, modes: both, expertise: ['Childhood eczema', 'Skin allergies', 'Fungal infections', 'Warts'], past: { role: 'Medical Officer', place: 'Sir Salimullah Medical College Mitford Hospital', period: '2017 – 2022' } },
  { name: 'Dr. Arif Hasan', she: false, department: 'dermatology', specialty: 'Dermatologist', focus: 'Venereology & Hair Disorders', degrees: 'MBBS (Rajshahi Medical College), FCPS (Dermatology & Venereology)', bmdcReg: 'A-49961', years: 12, patients: 2600, city: 'Rajshahi', area: 'Shaheb Bazar', clinic: 'Barind Skin Care', address: 'Shaheb Bazar Zero Point, Rajshahi', schedule: 'Sat–Thu, 5:00–9:00 PM', fee: 800, modes: both, expertise: ['Hair loss', 'Psoriasis', 'Scabies', 'Skin infections'], past: { role: 'Registrar', place: 'Rajshahi Medical College Hospital', period: '2013 – 2019' } },
  { name: 'Dr. Rumana Afroz', she: true, department: 'dermatology', specialty: 'Dermatologist', focus: 'Clinical Dermatology', degrees: 'MBBS (Khulna Medical College), DDV', bmdcReg: 'A-61207', years: 5, patients: 700, city: 'Khulna', area: 'Khalishpur', clinic: 'Khulna Skin Point', address: 'Khalishpur Main Road, Khulna', schedule: 'Sat–Wed, 6:00–9:00 PM', fee: 700, modes: online, expertise: ['Acne', 'Melasma', 'Urticaria', 'Nail problems'], past: { role: 'Medical Officer', place: 'Khulna Medical College Hospital', period: '2020 – 2023' } },

  // Orthopedics
  { name: 'Dr. Imran Hossain', she: false, department: 'orthopedics', specialty: 'Orthopedic Surgeon', focus: 'Joint Replacement', degrees: 'MBBS (Dhaka Medical College), MS (Orthopaedics)', bmdcReg: 'A-44309', years: 14, patients: 2900, city: 'Dhaka', area: 'Mohakhali', clinic: 'Mohakhali Bone & Joint Hospital', address: 'Bir Uttam AK Khandakar Road, Mohakhali, Dhaka', schedule: 'Sat–Thu, 3:00–7:00 PM', fee: 1400, modes: inPerson, expertise: ['Knee replacement', 'Arthritis', 'Sports injuries', 'Fracture care'], past: { role: 'Assistant Professor', place: 'National Institute of Traumatology & Orthopaedic Rehabilitation', period: '2012 – 2020' } },
  { name: 'Dr. Kamrul Hasan', she: false, department: 'orthopedics', specialty: 'Orthopedic Surgeon', focus: 'Spine Surgery', degrees: 'MBBS (Mymensingh Medical College), MS (Orthopaedics), Fellowship in Spine (India)', bmdcReg: 'A-40872', years: 16, patients: 3400, city: 'Dhaka', area: 'Gulshan 1', clinic: 'Gulshan Spine & Ortho Centre', address: 'Road 32, Gulshan 1, Dhaka', schedule: 'Sun–Thu, 4:00–8:00 PM', fee: 1000, modes: inPerson, expertise: ['Back pain', 'Disc prolapse', 'Neck pain', 'Scoliosis'], past: { role: 'Associate Professor', place: 'Dhaka Medical College Hospital', period: '2011 – 2021' } },
  { name: 'Dr. Mahmudul Haque', she: false, department: 'orthopedics', specialty: 'Orthopedic Surgeon', focus: 'Trauma & Fracture Care', degrees: 'MBBS (Chittagong Medical College), D-Ortho, MS (Orthopaedics)', bmdcReg: 'A-50638', years: 11, patients: 2300, city: 'Chattogram', area: 'Panchlaish', clinic: 'Panchlaish Ortho Care', address: 'O.R. Nizam Road, Panchlaish, Chattogram', schedule: 'Sat–Wed, 5:00–9:00 PM', fee: 1100, modes: both, expertise: ['Fractures', 'Ligament injuries', 'Shoulder pain', 'Osteoporosis'], past: { role: 'Registrar', place: 'Chittagong Medical College Hospital', period: '2014 – 2020' } },
  { name: 'Dr. Shirin Akter', she: true, department: 'orthopedics', specialty: 'Orthopedic Surgeon', focus: 'Pediatric Orthopedics', degrees: 'MBBS (Rajshahi Medical College), MS (Orthopaedics)', bmdcReg: 'A-59340', years: 7, patients: 1000, city: 'Rajshahi', area: 'Upashahar', clinic: 'Rajshahi Bone & Child Ortho', address: 'Upashahar New Market Road, Rajshahi', schedule: 'Sun–Thu, 5:00–8:30 PM', fee: 900, modes: inPerson, expertise: ['Clubfoot', 'Bow legs', 'Childhood fractures', 'Hip problems'], past: { role: 'Medical Officer', place: 'Rajshahi Medical College Hospital', period: '2017 – 2022' } },

  // General Medicine
  { name: 'Dr. Mahbub Alam', she: false, department: 'general-medicine', specialty: 'Medicine Specialist', focus: 'Diabetes & Internal Medicine', degrees: 'MBBS (Dhaka Medical College), FCPS (Medicine)', bmdcReg: 'A-37718', years: 18, patients: 5200, city: 'Dhaka', area: 'Mirpur 10', clinic: 'Mirpur Family Health Centre', address: 'Mirpur Road, Section 10, Dhaka', schedule: 'Sat–Thu, 4:00–9:00 PM', fee: 700, modes: both, expertise: ['Diabetes', 'Fever', 'Thyroid problems', 'Routine check-ups'], past: { role: 'Assistant Professor', place: 'Shaheed Suhrawardy Medical College Hospital', period: '2010 – 2019' } },
  { name: 'Dr. Shafiq Rahman', she: false, department: 'general-medicine', specialty: 'Medicine Specialist', focus: 'Infectious Diseases', degrees: 'MBBS (Sir Salimullah Medical College), MD (Internal Medicine)', bmdcReg: 'A-36590', years: 20, patients: 6100, city: 'Dhaka', area: 'Banani', clinic: 'Banani Medical Consultation Centre', address: 'Road 11, Banani, Dhaka', schedule: 'Sat–Thu, 5:00–9:00 PM', fee: 600, modes: both, expertise: ['Dengue & typhoid', 'Chronic cough', 'High blood pressure', 'Health screening'], past: { role: 'Consultant', place: 'Dhaka Medical College Hospital', period: '2009 – 2020' } },
  { name: 'Dr. Jannatul Ferdous', she: true, department: 'general-medicine', specialty: 'Medicine Specialist', focus: 'Women’s Health & Endocrinology', degrees: 'MBBS (Chittagong Medical College), FCPS (Medicine)', bmdcReg: 'A-52985', years: 9, patients: 1900, city: 'Chattogram', area: 'Khulshi', clinic: 'Khulshi Health Point', address: 'Zakir Hossain Road, Khulshi, Chattogram', schedule: 'Sun–Thu, 5:00–8:30 PM', fee: 700, modes: online, expertise: ['PCOS', 'Thyroid problems', 'Anaemia', 'Diabetes'], past: { role: 'Medical Officer', place: 'Chittagong Medical College Hospital', period: '2016 – 2021' } },
  { name: 'Dr. Habibur Rahman', she: false, department: 'general-medicine', specialty: 'Medicine Specialist', focus: 'Respiratory Medicine', degrees: 'MBBS (Khulna Medical College), FCPS (Medicine)', bmdcReg: 'A-48802', years: 13, patients: 2800, city: 'Khulna', area: 'Boyra', clinic: 'Boyra General Hospital Chamber', address: 'Boyra Main Road, Khulna', schedule: 'Sat–Thu, 4:30–8:30 PM', fee: 600, modes: both, expertise: ['Asthma', 'COPD', 'Fever', 'Diabetes'], past: { role: 'Registrar', place: 'Khulna Medical College Hospital', period: '2013 – 2019' } },

  // Waiting for admin verification: not shown publicly.
  { name: 'Dr. Ehsanul Karim', she: false, department: 'cardiology', specialty: 'Cardiologist', focus: 'Clinical Cardiology', degrees: 'MBBS (Rangpur Medical College), MD (Cardiology)', bmdcReg: 'A-63120', years: 6, patients: 400, city: 'Dhaka', area: 'Mohammadpur', clinic: 'Mohammadpur Heart Point', address: 'Asad Avenue, Mohammadpur, Dhaka', schedule: 'Sat–Thu, 6:00–9:00 PM', fee: 900, modes: both, expertise: ['Hypertension', 'Chest pain'], past: { role: 'Medical Officer', place: 'Rangpur Medical College Hospital', period: '2018 – 2023' }, status: 'pending' },
  { name: 'Dr. Farzana Yasmin', she: true, department: 'dermatology', specialty: 'Dermatologist', focus: 'Clinical Dermatology', degrees: 'MBBS (Comilla Medical College), DDV', bmdcReg: 'A-64011', years: 4, patients: 300, city: 'Sylhet', area: 'Upashahar', clinic: 'Sylhet Skin Clinic', address: 'Upashahar Main Road, Sylhet', schedule: 'Sun–Thu, 5:00–8:00 PM', fee: 600, modes: online, expertise: ['Acne', 'Eczema'], past: { role: 'Medical Officer', place: 'Comilla Medical College Hospital', period: '2020 – 2024' }, status: 'pending' },
];

export const patientNames = [
  'Rakib Hasan', 'Shirin Sultana', 'Mahmudul Karim', 'Sharmin Akter', 'Tanjila Islam', 'Fahim Hossain',
  'Nazmul Huda', 'Rehana Parvin', 'Sajib Ahmed', 'Moushumi Das', 'Arafat Rahman', 'Jesmin Nahar',
  'Towhid Alam', 'Sadia Afrin', 'Rashedul Kabir', 'Nasrin Jahan', 'Imtiaz Uddin', 'Popy Roy',
];

export const reviewComments = [
  'Explained everything in simple words and changed the medicine dose. The call started on time.',
  'Very patient and thorough. The prescription and test list were in my dashboard before I got home.',
  'Listened to the whole history without rushing. Follow-up booking took two minutes.',
  'Clear advice and no unnecessary tests. My mother felt comfortable asking questions.',
  'The clinic was easy to find and the wait was short because the slot was confirmed.',
  'Good doctor, but the chamber was crowded in the evening. Advice was helpful.',
  'Took time to explain the reports and what to watch for at home.',
  'The video consultation was smooth and the digital prescription was accepted by the pharmacy.',
  'Friendly with my child and gave a clear plan for the next two weeks.',
  'Answered all my questions about side effects. I would book again.',
];
