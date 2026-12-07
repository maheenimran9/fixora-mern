import homeCleaningImg from '../assets/images/service_home_cleaning_1796538963905.jpg';
import plumbingImg from '../assets/images/service_plumbing_1796538963736.jpg';
import electricalImg from '../assets/images/service_electrical_1796538965129.jpg';
import acRepairImg from '../assets/images/service_ac_repair_1796538964798.jpg';
import applianceRepairImg from '../assets/images/service_appliance_repair_1796538965045.jpg';
import paintingImg from '../assets/images/service_painting_1796538965755.jpg';
import homeTutorImg from '../assets/images/service_home_tutor_1796539580131.jpg';
import doctorAppointmentImg from '../assets/images/service_doctor_appointment_1796539579357.jpg';

export const POPULAR_SEARCH_TAGS = [
  'Deep Cleaning',
  'AC Repair',
  'Plumber',
  'Electrician',
  'Home Tutor (Math)',
  'GP Consultation'
];

export const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Services' },
  { id: 'cleaning', label: 'Deep Cleaning' },
  { id: 'plumbing', label: 'Plumbing' },
  { id: 'electrical', label: 'Electrical' },
  { id: 'ac_repair', label: 'AC Repair' },
  { id: 'appliances', label: 'Appliances & Carpentry' },
  { id: 'painting', label: 'Painting & Pest Control' },
  { id: 'tutoring', label: 'Home Tutor' },
  { id: 'healthcare', label: 'Doctor & Health' }
];

export const SERVICES_LIST = [
  {
    id: 'home-cleaning',
    title: 'Home Cleaning',
    category: 'cleaning',
    categoryLabel: 'Home Services',
    description: 'Deep kitchen and bath scrubs, weekly upkeep, and spotless move-out resets.',
    price: 3000,
    priceRange: 'Rs. 3,000 – 9,000',
    duration: '3–4 hrs',
    rating: 4.9,
    reviewsCount: 382,
    professionalsCount: 32,
    badge: 'Most Booked',
    imageUrl: homeCleaningImg,
    iconName: 'Sparkles',
    popular: true
  },
  {
    id: 'plumbing',
    title: 'Plumbing & Leak Repair',
    category: 'plumbing',
    categoryLabel: 'Home Services',
    description: 'Active pipe leaks, stubborn drains, motor valves, and dripping taps sorted fast.',
    price: 700,
    priceRange: 'Rs. 700 – 2,800',
    duration: '45–90 mins',
    rating: 4.8,
    reviewsCount: 410,
    professionalsCount: 28,
    badge: 'Urgent Dispatch',
    imageUrl: plumbingImg,
    iconName: 'Wrench',
    popular: true
  },
  {
    id: 'electrical',
    title: 'Electrical & Wiring',
    category: 'electrical',
    categoryLabel: 'Home Services',
    description: 'Tripping breakers, loose sockets, UPS wiring, and safety checks.',
    price: 800,
    priceRange: 'Rs. 800 – 3,000',
    duration: '1–2 hrs',
    rating: 4.9,
    reviewsCount: 295,
    professionalsCount: 24,
    badge: 'Licensed Pros',
    imageUrl: electricalImg,
    iconName: 'Zap',
    popular: true
  },
  {
    id: 'ac-repair',
    title: 'AC Servicing & HVAC',
    category: 'ac_repair',
    categoryLabel: 'Home Services',
    description: 'Deep coil servicing, gas refills, and quick cooling fixes for split and window units.',
    price: 2500,
    priceRange: 'Rs. 2,500 – 6,000',
    duration: '1–2 hrs',
    rating: 4.9,
    reviewsCount: 520,
    professionalsCount: 36,
    badge: 'Same-Day Available',
    imageUrl: acRepairImg,
    iconName: 'Fan',
    popular: true
  },
  {
    id: 'appliance-repair',
    title: 'Appliance & Carpentry',
    category: 'appliances',
    categoryLabel: 'Home Services',
    description: 'Fridges, washing machines, woodwork repairs, and door fittings fixed at home.',
    price: 1000,
    priceRange: 'Rs. 1,000 – 4,000',
    duration: '1–2 hrs',
    rating: 4.8,
    reviewsCount: 310,
    professionalsCount: 21,
    badge: 'Clear Diagnosis',
    imageUrl: applianceRepairImg,
    iconName: 'Tv',
    popular: false
  },
  {
    id: 'painting',
    title: 'Painting & Pest Control',
    category: 'painting',
    categoryLabel: 'Home Services',
    description: 'Clean room repaints, damp wall touch-ups, and safe home pest control.',
    price: 2500,
    priceRange: 'Rs. 2,500 – 7,000',
    duration: '1–2 days',
    rating: 4.9,
    reviewsCount: 180,
    professionalsCount: 19,
    badge: 'Clean Finish',
    imageUrl: paintingImg,
    iconName: 'Paintbrush',
    popular: false
  },
  {
    id: 'home-tutor',
    title: 'Home Tutor',
    category: 'tutoring',
    categoryLabel: 'Education',
    description: 'Patient 1-on-1 home tutors for Math, Quran, Coding, and exam preparation.',
    price: 3000,
    priceRange: 'Rs. 3,000 – 12,000',
    duration: '1–2 hrs',
    rating: 4.9,
    reviewsCount: 240,
    professionalsCount: 29,
    badge: 'Vetted Tutors',
    imageUrl: homeTutorImg,
    iconName: 'GraduationCap',
    popular: true
  },
  {
    id: 'doctor-appointment',
    title: 'Doctor Appointment',
    category: 'healthcare',
    categoryLabel: 'Health',
    description: 'PMDC-licensed family doctors for GP consultations, lab tests at home, and physio visits.',
    price: 1000,
    priceRange: 'Rs. 1,000 – 2,500',
    duration: '45–60 mins',
    rating: 4.9,
    reviewsCount: 315,
    professionalsCount: 18,
    badge: 'Home Visits',
    imageUrl: doctorAppointmentImg,
    iconName: 'Stethoscope',
    popular: true
  }
];

export const TRUSTED_PROS = [
  {
    id: 'P0168',
    name: 'Fahad Rizvi',
    initials: 'FR',
    role: 'Deep Cleaning Specialist',
    rating: '4.9',
    yearsExperience: 6,
    areasServed: 'DHA, Lyari, Nazimabad',
    specialty: 'Deep Cleaning'
  },
  {
    id: 'P0069',
    name: 'Noor Sheikh',
    initials: 'NS',
    role: 'Senior Plumbing Specialist',
    rating: '4.9',
    yearsExperience: 11,
    areasServed: 'Saddar, FB Area, Gulistan-e-Johar',
    specialty: 'Plumber'
  },
  {
    id: 'P0037',
    name: 'Amna Farooqui',
    initials: 'AF',
    role: 'Master Electrician',
    rating: '4.9',
    yearsExperience: 5,
    areasServed: 'DHA, North Nazimabad',
    specialty: 'Electrician'
  },
  {
    id: 'P0149',
    name: 'Kiran Zaidi',
    initials: 'KZ',
    role: 'AC & HVAC Technician',
    rating: '4.5',
    yearsExperience: 16,
    areasServed: 'DHA, FB Area, Gulistan-e-Johar',
    specialty: 'AC Repair'
  },
  {
    id: 'P0034',
    name: 'Ahmed Siddiqui',
    initials: 'AS',
    role: 'Verified Math Tutor',
    rating: '4.9',
    yearsExperience: 6,
    areasServed: 'Saddar, Nazimabad, FB Area',
    specialty: 'Home Tutor (Math)'
  },
  {
    id: 'P0161',
    name: 'Dr. Asad Baig',
    initials: 'AB',
    role: 'GP Home Consultation',
    rating: '4.9',
    yearsExperience: 11,
    areasServed: 'Korangi, Nazimabad, Saddar',
    specialty: 'GP Consultation'
  }
];

export const CUSTOMER_MONOGRAMS = ['FS', 'NM', 'IF', 'SA'];

export const REVIEWS = [
  {
    id: 'R000095',
    name: 'Adeel Farooqui',
    initials: 'AF',
    role: 'Saddar, Karachi',
    rating: 5,
    date: 'Jan 2025',
    serviceUsed: 'Deep Cleaning',
    comment: 'Bohat acha kaam kiya, shukriya! The crew arrived on time and left every room spotless.'
  },
  {
    id: 'R000103',
    name: 'Komal Hussain',
    initials: 'KH',
    role: 'Gulshan-e-Iqbal, Karachi',
    rating: 5,
    date: 'Jan 2025',
    serviceUsed: 'Plumber',
    comment: 'Technician was polite and quick. Fixed our kitchen line leak without any mess.'
  },
  {
    id: 'R000023',
    name: 'Imran Farooqui',
    initials: 'IF',
    role: 'DHA, Karachi',
    rating: 4,
    date: 'Jan 2025',
    serviceUsed: 'Electrician',
    comment: 'Bohat acha kaam kiya, shukriya! Sorted our UPS breaker wiring cleanly within the slot.'
  },
  {
    id: 'R000034',
    name: 'Sadia Ansari',
    initials: 'SA',
    role: 'DHA, Karachi',
    rating: 4,
    date: 'Jan 2025',
    serviceUsed: 'Home Tutor (Math)',
    comment: 'Excellent service, will book again. Clear explanations and punctual weekly sessions.'
  },
  {
    id: 'R000006',
    name: 'Noor Mirza',
    initials: 'NM',
    role: 'Gulistan-e-Johar, Karachi',
    rating: 4,
    date: 'Jan 2025',
    serviceUsed: 'GP Consultation',
    comment: 'Great experience, highly recommended for calm and thorough family checkups at home.'
  },
  {
    id: 'R000004',
    name: 'Fatima Shah',
    initials: 'FS',
    role: 'Korangi, Karachi',
    rating: 4,
    date: 'Jan 2025',
    serviceUsed: 'Dental Check-up',
    comment: 'Very professional, came on time and walked through every step before starting.'
  }
];

export const FAQS = [
  {
    question: 'What is Sahulat’s refund and no-show policy?',
    answer: 'You receive a full refund if your provider does not arrive within 60 minutes of the booked slot. For incomplete work reviewed within 48 hours, partial refunds up to 50% are issued to the original method within 3–5 working days (Raast/wallets) or 7 days (cards).'
  },
  {
    question: 'Can I cancel or reschedule a booked slot?',
    answer: 'Yes. Cancellation or rescheduling is free up to 2 hours before your arrival window. A PKR 200 late cancellation fee applies only to Home Services within 2 hours of the slot, with zero late fees for Health or Education.'
  },
  {
    question: 'How does pricing work before a pro starts?',
    answer: 'Every service shows a clear PKR starting range upfront, and your provider confirms the final quote before starting work. Charging above the confirmed quote is strictly not allowed.'
  },
  {
    question: 'Which payment methods are accepted on Sahulat?',
    answer: 'Sahulat supports Raast, JazzCash, Easypaisa, debit/credit cards, Sahulat Wallet, and Cash on Service. If an amount is deducted during a failed attempt, it auto-reverses within 24 hours.'
  },
  {
    question: 'How are Verified providers checked for safety?',
    answer: 'Every provider marked Verified has passed CNIC identity verification and credential screening. Customers can also request a female provider for home visits where available.'
  },
  {
    question: 'What are Sahulat’s support hours and escalation process?',
    answer: 'Digital support is available 24/7 and our human care team operates daily from 9:00 AM to 9:00 PM. Any urgent safety or pricing report is escalated immediately.'
  }
];
