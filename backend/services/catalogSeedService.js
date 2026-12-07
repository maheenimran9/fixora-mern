import { ServiceCategoryModel } from '../models/ServiceCategory.js';
import { ServiceModel } from '../models/Service.js';

const DEFAULT_CATEGORIES = [
  {
    name: 'Home Cleaning',
    slug: 'home-cleaning',
    description: 'Deep kitchen & bathroom scrubs, weekly upkeep, and move-out resets.',
    iconName: 'Sparkles',
    displayOrder: 1
  },
  {
    name: 'Plumbing & Leak Repair',
    slug: 'plumbing-leak-repair',
    description: 'Pipe leaks, blocked drains, motor valves, and geyser & tap fittings.',
    iconName: 'Wrench',
    displayOrder: 2
  },
  {
    name: 'Electrical & Wiring',
    slug: 'electrical-wiring',
    description: 'Tripping breakers, UPS & inverter wiring, sockets, and safety inspections.',
    iconName: 'Zap',
    displayOrder: 3
  },
  {
    name: 'AC Servicing & HVAC',
    slug: 'ac-servicing-hvac',
    description: 'Jet-wash coil servicing, gas pressure recharge, and inverter AC repair.',
    iconName: 'Wind',
    displayOrder: 4
  },
  {
    name: 'Appliance Repair',
    slug: 'appliance-repair',
    description: 'Refrigerators, washing machines, microwaves, and water dispenser service.',
    iconName: 'Tv',
    displayOrder: 5
  },
  {
    name: 'Interior & Exterior Painting',
    slug: 'interior-exterior-painting',
    description: 'Clean room repaints, damp-wall treatment, and weather-shield coatings.',
    iconName: 'Paintbrush',
    displayOrder: 6
  },
  {
    name: 'Home Tutor',
    slug: 'home-tutor',
    description: 'Vetted 1-on-1 home tutors for school subjects, Matric/FSc, and O/A levels.',
    iconName: 'BookOpen',
    displayOrder: 7
  },
  {
    name: 'Doctor Appointment',
    slug: 'doctor-appointment',
    description: 'PMDC-licensed family physicians for unhurried residential home checkups.',
    iconName: 'Stethoscope',
    displayOrder: 8
  }
];

const DEFAULT_SERVICES = [
  {
    slug: 'home-cleaning',
    title: 'Home Cleaning',
    categorySlug: 'home-cleaning',
    duration: '3–4 hrs',
    price: 3500,
    description: 'Deep kitchen and bath scrubs, weekly upkeep, and spotless move-out resets.'
  },
  {
    slug: 'plumbing',
    title: 'Plumbing & Leak Repair',
    categorySlug: 'plumbing-leak-repair',
    duration: '45–90 mins',
    price: 1500,
    description: 'Active pipe leaks, stubborn drains, motor valves, and dripping taps sorted fast.'
  },
  {
    slug: 'electrical',
    title: 'Electrical & Wiring',
    categorySlug: 'electrical-wiring',
    duration: '1–2 hrs',
    price: 1800,
    description: 'Tripping breakers, UPS & inverter wiring, sockets, and safety inspections.'
  },
  {
    slug: 'ac-repair',
    title: 'AC Servicing & HVAC',
    categorySlug: 'ac-servicing-hvac',
    duration: '1–2 hrs',
    price: 2500,
    description: 'Master jet-wash coil servicing, gas pressure check, and cooling repairs.'
  },
  {
    slug: 'appliance-repair',
    title: 'Appliance Repair',
    categorySlug: 'appliance-repair',
    duration: '1–2 hrs',
    price: 2000,
    description: 'Refrigerators, washing machines, microwaves, and dispenser diagnostics at home.'
  },
  {
    slug: 'painting',
    title: 'Interior & Exterior Painting',
    categorySlug: 'interior-exterior-painting',
    duration: '1–2 days',
    price: 6500,
    description: 'Clean room repaints, damp-wall treatment, and neat protective finishes.'
  },
  {
    slug: 'home-tutor',
    title: 'Home Tutor',
    categorySlug: 'home-tutor',
    duration: '1–2 hrs',
    price: 3000,
    description: 'Patient 1-on-1 home tutors for Math, Quran, Coding, and O/A levels.'
  },
  {
    slug: 'doctor-appointment',
    title: 'Doctor Appointment',
    categorySlug: 'doctor-appointment',
    duration: '45–60 mins',
    price: 1500,
    description: 'PMDC-licensed family physicians for unhurried residential home checkups.'
  }
];

let seedPromise = null;

export async function seedDefaultCatalogIfEmpty() {
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const existingCategories = await ServiceCategoryModel.findAll({
        includeInactive: true
      });

      if (existingCategories.length > 0) {
        return { seeded: false, categories: existingCategories.length };
      }

      const categoryMap = new Map();
      for (const cat of DEFAULT_CATEGORIES) {
        const created = await ServiceCategoryModel.create(cat);
        categoryMap.set(created.slug, created);
      }

      const existingServices = await ServiceModel.findAll({
        includeInactive: true
      });
      if (existingServices.length === 0) {
        for (const srv of DEFAULT_SERVICES) {
          const category = categoryMap.get(srv.categorySlug);
          if (!category) continue;
          await ServiceModel.create({
            slug: srv.slug,
            title: srv.title,
            categoryId: category.id,
            categoryName: category.name,
            description: srv.description,
            price: srv.price,
            duration: srv.duration,
            imageUrl: '',
            isActive: true
          });
        }
      }

      return { seeded: true, categories: categoryMap.size };
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}

export async function ensureDefaultCatalog() {
  const result = await seedDefaultCatalogIfEmpty();
  const categories = await ServiceCategoryModel.findAll({ includeInactive: true });
  const services = await ServiceModel.findAll({ includeInactive: true });
  return {
    ...result,
    categoriesCount: categories.length,
    servicesCount: services.length
  };
}
