import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  UserModel,
  INITIAL_CUSTOMER_DEMO_WALLET,
  STANDARD_AVAILABILITY_SLOTS
} from '../models/User.js';
import { BookingModel } from '../models/Booking.js';
import { BookingReceiptModel } from '../models/BookingReceipt.js';
import { WalletTransactionModel } from '../models/WalletTransaction.js';
import { ReviewModel } from '../models/Review.js';
import { ServiceModel } from '../models/Service.js';

let dataPackSeedPromise = null;

function formatIsoDateOffset(daysOffset = 0) {
  const dt = new Date(Date.now() + daysOffset * 86400000);
  return dt.toISOString().slice(0, 10);
}

const DATA_PACK_PROVIDERS = [
  {
    key: 'P0168',
    name: 'Fahad Rizvi',
    email: 'fahad.rizvi@sahulat.pk',
    phone: '0300-4112201',
    city: 'Karachi',
    area: 'DHA, Lyari, Nazimabad',
    businessName: 'Rizvi Deep Clean Karachi',
    serviceCategory: 'Home Cleaning',
    yearsExperience: '6',
    shortDescription: 'Deep kitchen, bath, and residential move-out cleaning across DHA, Nazimabad, and Clifton.',
    approvalStatus: 'Approved',
    isVerified: true,
    verificationStatus: 'Verified',
    availabilitySlots: [
      '08:00 AM - 10:00 AM',
      '10:00 AM - 12:00 PM',
      '01:00 PM - 03:00 PM',
      '03:00 PM - 05:00 PM'
    ]
  },
  {
    key: 'P0069',
    name: 'Noor Sheikh',
    email: 'noor.sheikh@sahulat.pk',
    phone: '0321-4112202',
    city: 'Karachi',
    area: 'Saddar, FB Area, Gulistan-e-Johar',
    businessName: 'Sheikh Plumbing & Pipe Care',
    serviceCategory: 'Plumbing & Leak Repair',
    yearsExperience: '11',
    shortDescription: 'Leak diagnostics, motor valve repairs, drain clearing, and geyser installations.',
    approvalStatus: 'Approved',
    isVerified: true,
    verificationStatus: 'Verified',
    availabilitySlots: STANDARD_AVAILABILITY_SLOTS
  },
  {
    key: 'P0037',
    name: 'Amna Farooqui',
    email: 'amna.farooqui@sahulat.pk',
    phone: '0333-4112203',
    city: 'Karachi',
    area: 'DHA, North Nazimabad',
    businessName: 'Farooqui Electrical & UPS Solutions',
    serviceCategory: 'Electrical & Wiring',
    yearsExperience: '5',
    shortDescription: 'Breaker diagnostics, UPS & inverter wiring, DB board safety, and lighting fixtures.',
    approvalStatus: 'Approved',
    isVerified: true,
    verificationStatus: 'Verified',
    availabilitySlots: STANDARD_AVAILABILITY_SLOTS
  },
  {
    key: 'P0149',
    name: 'Kiran Zaidi',
    email: 'kiran.zaidi@sahulat.pk',
    phone: '0345-4112204',
    city: 'Karachi',
    area: 'DHA, FB Area, Gulistan-e-Johar',
    businessName: 'Zaidi Cooling & AC Care',
    serviceCategory: 'AC Servicing & HVAC',
    yearsExperience: '16',
    shortDescription: 'Inverter split AC jet-wash servicing, refrigerant top-up, and compressor tuning.',
    approvalStatus: 'Approved',
    isVerified: true,
    verificationStatus: 'Verified',
    availabilitySlots: [
      '10:00 AM - 12:00 PM',
      '01:00 PM - 03:00 PM',
      '03:00 PM - 05:00 PM',
      '05:00 PM - 07:00 PM'
    ]
  },
  {
    key: 'P0034',
    name: 'Ahmed Siddiqui',
    email: 'ahmed.siddiqui@sahulat.pk',
    phone: '0312-4112205',
    city: 'Karachi',
    area: 'Saddar, Nazimabad, FB Area',
    businessName: 'Siddiqui Math & O/A Level Tutoring',
    serviceCategory: 'Home Tutor',
    yearsExperience: '6',
    shortDescription: '1-on-1 home tutoring for Matric, FSc, and O/A Level Mathematics.',
    approvalStatus: 'Approved',
    isVerified: true,
    verificationStatus: 'Verified',
    availabilitySlots: [
      '01:00 PM - 03:00 PM',
      '03:00 PM - 05:00 PM',
      '05:00 PM - 07:00 PM'
    ]
  },
  {
    key: 'P0161',
    name: 'Dr. Asad Baig',
    email: 'asad.baig@sahulat.pk',
    phone: '0301-4112206',
    city: 'Karachi',
    area: 'Korangi, Nazimabad, Saddar',
    businessName: 'Baig Family Home Healthcare',
    serviceCategory: 'Doctor Appointment',
    yearsExperience: '11',
    shortDescription: 'PMDC-verified general physician offering unhurried home health consultations.',
    approvalStatus: 'Pending',
    isVerified: false,
    verificationStatus: 'Pending Verification',
    availabilitySlots: STANDARD_AVAILABILITY_SLOTS
  }
];

const DATA_PACK_CUSTOMERS = [
  {
    key: 'C00001',
    name: 'Areeba Memon',
    email: 'areeba.memon@example.pk',
    phone: '0348-2721960',
    city: 'Karachi',
    area: 'North Nazimabad'
  },
  {
    key: 'C00002',
    name: 'Yasir Mirza',
    email: 'yasir.mirza@example.pk',
    phone: '0347-5025425',
    city: 'Karachi',
    area: 'Gulshan-e-Iqbal'
  },
  {
    key: 'C00017',
    name: 'Imran Farooqui',
    email: 'imran.farooqui@example.pk',
    phone: '0330-2546333',
    city: 'Karachi',
    area: 'DHA'
  },
  {
    key: 'C00021',
    name: 'Sadia Ansari',
    email: 'sadia.ansari@example.pk',
    phone: '0312-6133900',
    city: 'Karachi',
    area: 'PECHS'
  },
  {
    key: 'C00027',
    name: 'Adeel Farooqui',
    email: 'adeel.farooqui@example.pk',
    phone: '0333-9117501',
    city: 'Karachi',
    area: 'Saddar'
  }
];

export async function seedDataPackSampleIfEmpty() {
  if (dataPackSeedPromise) return dataPackSeedPromise;

  dataPackSeedPromise = (async () => {
    try {
      const existingProviders = await UserModel.findProviders({});
      const existingBookings = await BookingModel.findAll();

      if (existingProviders.length > 0 || existingBookings.length > 0) {
        return { seeded: false, reason: 'Existing providers or bookings present.' };
      }

      const rawPassword =
        process.env.SEED_DEMO_PASSWORD || crypto.randomBytes(12).toString('hex');
      const passwordHash = await bcrypt.hash(rawPassword, 10);
      const now = new Date().toISOString();

      const services = await ServiceModel.findAll({ includeInactive: false });
      const serviceByCategory = new Map();
      for (const s of services) {
        if (!serviceByCategory.has(s.categoryName)) {
          serviceByCategory.set(s.categoryName, s);
        }
      }

      const providerMap = new Map();
      for (const p of DATA_PACK_PROVIDERS) {
        const existing = await UserModel.findByEmail(p.email);
        if (existing) {
          providerMap.set(p.key, existing);
          continue;
        }
        const isApproved = p.approvalStatus === 'Approved';
        const created = await UserModel.create({
          name: p.name,
          email: p.email,
          phone: p.phone,
          password: passwordHash,
          role: 'Provider',
          city: p.city,
          area: p.area,
          businessName: p.businessName,
          serviceCategory: p.serviceCategory,
          shortDescription: p.shortDescription,
          yearsExperience: p.yearsExperience,
          isEmailVerified: true
        });
        const updated = await UserModel.updateById(created.id, {
          workingHours: '08:00 AM - 07:00 PM',
          availabilitySlots: p.availabilitySlots,
          ...(isApproved
            ? {
                approvalStatus: 'Approved',
                isVerified: true,
                verificationStatus: 'Verified',
                reviewedBy: 'maheenimran.dev@gmail.com',
                reviewedAt: now
              }
            : {})
        });
        if (isApproved) {
          await UserModel.appendVerificationHistory(created.id, {
            status: 'VERIFIED',
            actorName: 'Sahulat Trust & Safety',
            actorRole: 'Admin',
            note: 'Identity and credentials verified from Sahulat Data Pack.'
          });
        }
        providerMap.set(p.key, updated || created);
      }

      const customerMap = new Map();
      for (const c of DATA_PACK_CUSTOMERS) {
        const existing = await UserModel.findByEmail(c.email);
        if (existing) {
          customerMap.set(c.key, existing);
          continue;
        }
        const created = await UserModel.create({
          name: c.name,
          email: c.email,
          phone: c.phone,
          password: passwordHash,
          role: 'Customer',
          city: c.city,
          area: c.area,
          isEmailVerified: true,
          walletBalance: INITIAL_CUSTOMER_DEMO_WALLET
        });
        customerMap.set(c.key, created);
      }

      const sampleBookings = [
        {
          customerKey: 'C00027',
          providerKey: 'P0168',
          address: 'Apartment 4B, Abdullah Haroon Road, Saddar, Karachi',
          scheduledDate: formatIsoDateOffset(-5),
          scheduledTime: '10:00 AM - 12:00 PM',
          estimatedPrice: 4450,
          finalStatus: 'Completed',
          paid: true,
          description: 'Full 3-bedroom apartment deep clean before family guests.',
          review: { rating: 5, comment: 'Bohat acha kaam kiya, shukriya!' }
        },
        {
          customerKey: 'C00002',
          providerKey: 'P0069',
          address: 'Block 13-D, Gulshan-e-Iqbal, Karachi',
          scheduledDate: formatIsoDateOffset(-3),
          scheduledTime: '01:00 PM - 03:00 PM',
          estimatedPrice: 2090,
          finalStatus: 'Completed',
          paid: true,
          description: 'Kitchen sink trap leak and water motor valve check.',
          review: { rating: 5, comment: 'Technician was polite and quick.' }
        },
        {
          customerKey: 'C00017',
          providerKey: 'P0037',
          address: 'Street 12, Phase 6, DHA, Karachi',
          scheduledDate: formatIsoDateOffset(-2),
          scheduledTime: '03:00 PM - 05:00 PM',
          estimatedPrice: 2420,
          finalStatus: 'Completed',
          paid: true,
          description: 'UPS changeover breaker replacement and load check.',
          review: { rating: 4, comment: 'Bohat acha kaam kiya, shukriya!' }
        },
        {
          customerKey: 'C00021',
          providerKey: 'P0034',
          address: 'Block 2, PECHS, Karachi',
          scheduledDate: formatIsoDateOffset(-1),
          scheduledTime: '05:00 PM - 07:00 PM',
          estimatedPrice: 4650,
          finalStatus: 'Completed',
          paid: true,
          description: 'O-Level Mathematics calculus & past-paper tutoring session.',
          review: { rating: 4, comment: 'Excellent service, will book again.' }
        },
        {
          customerKey: 'C00001',
          providerKey: 'P0149',
          address: 'Block H, North Nazimabad, Karachi',
          scheduledDate: formatIsoDateOffset(1),
          scheduledTime: '10:00 AM - 12:00 PM',
          estimatedPrice: 2500,
          finalStatus: 'In Progress',
          paid: true,
          description: '1.5-ton inverter AC coil wash and cooling pressure check.'
        },
        {
          customerKey: 'C00002',
          providerKey: 'P0168',
          address: 'Block 13-D, Gulshan-e-Iqbal, Karachi',
          scheduledDate: formatIsoDateOffset(1),
          scheduledTime: '01:00 PM - 03:00 PM',
          estimatedPrice: 3500,
          finalStatus: 'Accepted',
          paid: false,
          description: 'Post-renovation living room and kitchen deep sanitization.'
        }
      ];

      for (let i = 0; i < sampleBookings.length; i++) {
        const spec = sampleBookings[i];
        const customer = customerMap.get(spec.customerKey);
        const provider = providerMap.get(spec.providerKey);
        if (!customer || !provider) continue;

        const svc = serviceByCategory.get(provider.serviceCategory);

        const createdBooking = await BookingModel.create({
          customerId: customer.id,
          customerName: customer.name,
          customerEmail: customer.email,
          customerPhone: customer.phone,
          providerId: provider.id,
          providerName: provider.name,
          providerBusinessName: provider.businessName,
          providerPhone: provider.phone,
          serviceId: svc?.id || '',
          serviceCategory: provider.serviceCategory,
          serviceTitle: svc?.title || provider.serviceCategory,
          visitType: 'single',
          description: spec.description,
          city: customer.city,
          area: customer.area,
          address: spec.address,
          scheduledDate: spec.scheduledDate,
          scheduledTime: spec.scheduledTime,
          estimatedPrice: spec.estimatedPrice
        });

        await BookingReceiptModel.createOrGetForBooking(createdBooking);

        if (spec.paid) {
          const debit = await UserModel.debitWalletAtomic(customer.id, spec.estimatedPrice);
          if (debit.ok) {
            const txnRes = await WalletTransactionModel.createEntry({
              idempotencyKey: `datapack-debit-${i}-${createdBooking.id}`,
              transactionType: 'DEBIT',
              bookingId: createdBooking.id,
              trackingId: createdBooking.trackingId,
              customerId: customer.id,
              customerName: customer.name,
              providerId: provider.id,
              providerName: provider.businessName || provider.name,
              serviceTitle: createdBooking.serviceTitle,
              amount: spec.estimatedPrice,
              previousBalance: debit.previousBalance,
              newBalance: debit.newBalance,
              paymentMethod: 'Sahulat Wallet',
              paymentStatus: 'Completed',
              notes: `Payment settled for ${createdBooking.trackingId}`
            });
            await BookingModel.updatePaymentStatus(createdBooking.id, {
              paymentStatus: 'Paid',
              paymentTransactionId: txnRes.transaction?.transactionId || '',
              paidAt: now
            });
          }
        }

        const transitionChain =
          spec.finalStatus === 'Completed'
            ? ['Accepted', 'On the way', 'In Progress', 'Completed']
            : spec.finalStatus === 'In Progress'
              ? ['Accepted', 'On the way', 'In Progress']
              : spec.finalStatus === 'Accepted'
                ? ['Accepted']
                : [];

        let prev = 'Requested';
        for (const nextStatus of transitionChain) {
          await BookingModel.appendStatusTransition(createdBooking.id, {
            previousStatus: prev,
            nextStatus,
            changedBy: provider.id,
            changedByRole: 'Provider',
            note: `Status updated to ${nextStatus}.`
          });
          prev = nextStatus;
        }

        if (spec.finalStatus === 'Completed' && spec.paid) {
          const fee = Math.round(spec.estimatedPrice * 0.1);
          const earning = spec.estimatedPrice - fee;
          const credit = await UserModel.creditWalletAtomic(provider.id, earning);
          if (credit.ok) {
            await WalletTransactionModel.createEntry({
              idempotencyKey: `datapack-earning-${i}-${createdBooking.id}`,
              transactionType: 'EARNING',
              bookingId: createdBooking.id,
              trackingId: createdBooking.trackingId,
              customerId: customer.id,
              customerName: customer.name,
              providerId: provider.id,
              providerName: provider.businessName || provider.name,
              serviceTitle: createdBooking.serviceTitle,
              amount: spec.estimatedPrice,
              previousBalance: credit.previousBalance,
              newBalance: credit.newBalance,
              platformFee: fee,
              providerEarning: earning,
              paymentMethod: 'Sahulat Wallet',
              paymentStatus: 'Completed',
              notes: `Provider payout (90%) settled for ${createdBooking.trackingId}`
            });
          }
        }

        if (spec.review && spec.finalStatus === 'Completed') {
          await ReviewModel.create({
            bookingId: createdBooking.id,
            trackingId: createdBooking.trackingId,
            customerId: customer.id,
            customerName: customer.name,
            customerAvatarUrl: '',
            providerId: provider.id,
            serviceTitle: createdBooking.serviceTitle,
            rating: spec.review.rating,
            comment: spec.review.comment
          });
        }
      }

      for (const provider of providerMap.values()) {
        const stats = await ReviewModel.calculateProviderStats(provider.id);
        if (stats.totalReviews > 0) {
          await UserModel.updateById(provider.id, {
            averageRating: stats.averageRating,
            totalReviews: stats.totalReviews
          });
        }
      }

      return {
        seeded: true,
        providers: providerMap.size,
        customers: customerMap.size,
        bookings: sampleBookings.length
      };
    } finally {
      dataPackSeedPromise = null;
    }
  })();

  return dataPackSeedPromise;
}
