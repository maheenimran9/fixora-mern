import homeCleaningImg from '../assets/images/service_home_cleaning_1796538963905.jpg';
import plumbingImg from '../assets/images/service_plumbing_1796538963736.jpg';
import electricalImg from '../assets/images/service_electrical_1796538965129.jpg';
import acRepairImg from '../assets/images/service_ac_repair_1796538964798.jpg';
import applianceRepairImg from '../assets/images/service_appliance_repair_1796538965045.jpg';
import paintingImg from '../assets/images/service_painting_1796538965755.jpg';
import homeTutorImg from '../assets/images/service_home_tutor_1796539580131.jpg';
import doctorAppointmentImg from '../assets/images/service_doctor_appointment_1796539579357.jpg';

export const POPULAR_SEARCH_TAGS = [
  'Home Cleaning',
  'Home Tutor',
  'Doctor Appointment',
  'AC Servicing',
  'Plumbing Leak',
  'Electrical Repair'
];

export const CATEGORY_FILTERS = [
  { id: 'all', label: 'All Services' },
  { id: 'cleaning', label: 'Cleaning' },
  { id: 'plumbing', label: 'Plumbing' },
  { id: 'electrical', label: 'Electrical' },
  { id: 'ac_repair', label: 'Cooling & HVAC' },
  { id: 'appliances', label: 'Appliances' },
  { id: 'painting', label: 'Painting' },
  { id: 'tutoring', label: 'Home Tutor' },
  { id: 'healthcare', label: 'Doctor Visits' }
];

export const SERVICES_LIST = [
  {
    id: 'home-cleaning',
    title: 'Home Cleaning',
    category: 'cleaning',
    categoryLabel: 'Cleaning',
    description: 'Deep kitchen and bath scrubs, weekly upkeep, and spotless move-out resets.',
    price: 89,
    duration: '3–4 hrs',
    rating: 4.9,
    reviewsCount: 382,
    professionalsCount: 86,
    badge: 'Most Booked',
    imageUrl: homeCleaningImg,
    iconName: 'Sparkles',
    popular: true
  },
  {
    id: 'plumbing',
    title: 'Plumbing',
    category: 'plumbing',
    categoryLabel: 'Plumbing & Leaks',
    description: 'Active pipe leaks, stubborn drains, and dripping taps sorted fast.',
    price: 39,
    duration: '45–90 mins',
    rating: 4.8,
    reviewsCount: 410,
    professionalsCount: 41,
    badge: 'Urgent Dispatch',
    imageUrl: plumbingImg,
    iconName: 'Wrench',
    popular: true
  },
  {
    id: 'electrical',
    title: 'Electrical',
    category: 'electrical',
    categoryLabel: 'Wiring & Fixes',
    description: 'Tripping breakers, loose sockets, UPS wiring, and safety checks.',
    price: 45,
    duration: '1–2 hrs',
    rating: 4.9,
    reviewsCount: 295,
    professionalsCount: 33,
    badge: 'Licensed Pros',
    imageUrl: electricalImg,
    iconName: 'Zap',
    popular: true
  },
  {
    id: 'ac-repair',
    title: 'AC Repair',
    category: 'ac_repair',
    categoryLabel: 'Cooling & HVAC',
    description: 'Deep coil servicing, gas refills, and quick cooling fixes for split and window units.',
    price: 49,
    duration: '1–2 hrs',
    rating: 4.9,
    reviewsCount: 520,
    professionalsCount: 58,
    badge: 'Same-Day Available',
    imageUrl: acRepairImg,
    iconName: 'Fan',
    popular: true
  },
  {
    id: 'appliance-repair',
    title: 'Appliance Repair',
    category: 'appliances',
    categoryLabel: 'Fridge & Washer',
    description: 'Fridges, washing machines, microwaves, and ovens fixed at home.',
    price: 55,
    duration: '1–2 hrs',
    rating: 4.8,
    reviewsCount: 310,
    professionalsCount: 27,
    badge: 'Clear Diagnosis',
    imageUrl: applianceRepairImg,
    iconName: 'Tv',
    popular: false
  },
  {
    id: 'painting',
    title: 'Painting',
    category: 'painting',
    categoryLabel: 'Interior & Exterior',
    description: 'Clean room repaints, damp wall touch-ups, and neat finishes.',
    price: 129,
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
    categoryLabel: 'Education & Tutoring',
    description: 'Patient 1-on-1 home tutors for school subjects, O/A levels, and exam prep.',
    price: 40,
    duration: '1–2 hrs',
    rating: 4.9,
    reviewsCount: 240,
    professionalsCount: 45,
    badge: 'Vetted Tutors',
    imageUrl: homeTutorImg,
    iconName: 'GraduationCap',
    popular: true
  },
  {
    id: 'doctor-appointment',
    title: 'Doctor Appointment',
    category: 'healthcare',
    categoryLabel: 'Home Healthcare',
    description: 'Licensed family doctors who come to your home for calm, unhurried checkups.',
    price: 75,
    duration: '45–60 mins',
    rating: 4.9,
    reviewsCount: 315,
    professionalsCount: 22,
    badge: 'Home Visits',
    imageUrl: doctorAppointmentImg,
    iconName: 'Stethoscope',
    popular: true
  }
];

export const TRUSTED_PROS = [
  {
    id: 'pro-1',
    name: 'Emily Johnson',
    initials: 'EJ',
    role: 'Certified Cleaning Lead',
    rating: '4.9',
    completedJobs: 640,
    specialty: 'Deep Sanitization'
  },
  {
    id: 'pro-2',
    name: 'Sophia Lee',
    initials: 'SL',
    role: 'Master Electrician & HVAC',
    rating: '5.0',
    completedJobs: 980,
    specialty: 'Panels & Climate Control'
  },
  {
    id: 'pro-3',
    name: 'Marcus Vance',
    initials: 'MV',
    role: 'Senior Plumbing Specialist',
    rating: '4.9',
    completedJobs: 750,
    specialty: 'Hydronics & Fixtures'
  },
  {
    id: 'pro-4',
    name: 'Dr. Elena Reed',
    initials: 'ER',
    role: 'Home Visit Physician',
    rating: '4.9',
    completedJobs: 512,
    specialty: 'General Family Medicine'
  }
];

export const CUSTOMER_MONOGRAMS = ['SJ', 'MT', 'AP', 'DK'];

export const REVIEWS = [
  {
    id: 'rev-1',
    name: 'Sarah Jenkins',
    initials: 'SJ',
    role: 'Homeowner, Northside District',
    rating: 5,
    date: '2 days ago',
    serviceUsed: 'Home Cleaning',
    comment: 'Our two-bedroom apartment needed a full move-in reset. The crew arrived right at the start of the window with non-toxic supplies and left every hardwood floor and bath fixture spotless.'
  },
  {
    id: 'rev-2',
    name: 'Michael Torres',
    initials: 'MT',
    role: 'Architect & Property Manager',
    rating: 5,
    date: '1 week ago',
    serviceUsed: 'AC Servicing & HVAC',
    comment: 'Two upstairs bedrooms were barely cooling before summer peak. The technician tested static pressure with digital gauges, cleared the drain line, and matched the quoted scope to the dollar.'
  },
  {
    id: 'rev-3',
    name: 'Amara Patel',
    initials: 'AP',
    role: 'Product Consultant, West End',
    rating: 5,
    date: '2 weeks ago',
    serviceUsed: 'Plumbing & Leak Repair',
    comment: 'Resolved a concealed kitchen shutoff leak that two prior contractors missed. Clean protective drop cloths, clear walk-through of the repair, and zero follow-up drips.'
  }
];

export const FAQS = [
  {
    question: 'How quickly can a Fixora professional arrive?',
    answer: 'For urgent residential repairs and doctor home visits, our dispatch team targets a 60 to 120 minute arrival window depending on district availability. You can also schedule tutoring and standard appointments up to 14 days ahead.'
  },
  {
    question: 'How are Fixora specialists, tutors, and doctors vetted?',
    answer: 'Every specialist completes identity verification, background screening, academic or medical license validation where required, and a practical assessment before joining the network.'
  },
  {
    question: 'What does the 30-day workmanship guarantee cover?',
    answer: 'If any completed repair or cleaning checklist item falls short of the agreed scope within 30 days, we assign a technician to inspect and correct the issue at no additional labor cost.'
  },
  {
    question: 'How are service estimates calculated?',
    answer: 'Each service category starts from a clear base rate for diagnostics, consultation, or session time. Before any work begins on site, your specialist confirms the full written scope so there are never unexpected doorstep surcharges.'
  }
];
