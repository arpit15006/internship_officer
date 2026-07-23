// @ts-nocheck — legacy demo seed (pre-restructure vocabulary); superseded by
// the real master seed. Kept runnable but exempt from strict typing.
/**
 * Seed script — generates a large, realistic, DETERMINISTIC dataset so charts,
 * filters, and reports feel real:
 *   - 1 internship cell officer (bcrypt-hashed; creds from .env)
 *   - ~100 advertisements across 10 departments
 *   - ~500 applications spread across statuses, CGPA ranges, and dates
 *
 * Deterministic: a seeded PRNG makes reruns stable. Idempotent: overwrites the
 * mock collections each run. Run with `npm run seed`.
 */
import type {
  Advertisement,
  AdvertisementStatus,
  Application,
  ApplicationStatus,
  Department,
  TimelineEntry,
  User,
} from '@icmp/shared';
import {
  ADVERTISEMENT_STATUSES,
  DEPARTMENTS,
} from '@icmp/shared';
import { env } from './config/env';
import { overwriteCollection } from './repositories/jsonStore';
import { hashPassword } from './utils/auth';
import { makeId } from './utils/ids';
import { logger } from './config/logger';

// --- Deterministic PRNG (mulberry32) -----------------------------------------
function mulberry32(seed: number) {
  return function rng() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20260621);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
const int = (min: number, max: number) => Math.floor(rng() * (max - min + 1)) + min;
const float = (min: number, max: number, dp = 1) =>
  parseFloat((rng() * (max - min) + min).toFixed(dp));

// --- Sample data pools --------------------------------------------------------
const FIRST_NAMES = [
  'Rahul', 'Priya', 'Aarav', 'Ananya', 'Vivaan', 'Diya', 'Aditya', 'Ishita',
  'Arjun', 'Kavya', 'Reyansh', 'Saanvi', 'Kabir', 'Anika', 'Vihaan', 'Myra',
  'Ayaan', 'Aadhya', 'Rohan', 'Navya', 'Karan', 'Riya', 'Dhruv', 'Tara',
  'Ved', 'Sara', 'Yash', 'Mira', 'Krish', 'Pooja',
];
const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Gupta', 'Singh', 'Kumar', 'Reddy', 'Nair',
  'Iyer', 'Das', 'Mehta', 'Joshi', 'Rao', 'Chopra', 'Malhotra', 'Bose',
  'Banerjee', 'Mishra', 'Agarwal', 'Kapoor',
];
const ROLES = [
  'Frontend Intern', 'Backend Intern', 'Full Stack Intern', 'Data Science Intern',
  'ML Engineer Intern', 'DevOps Intern', 'QA Intern', 'Mobile App Intern',
  'UI/UX Design Intern', 'Cloud Engineer Intern', 'Cybersecurity Intern',
  'Embedded Systems Intern', 'Business Analyst Intern', 'Product Intern',
  'Research Intern',
];
const SKILLS = [
  'React', 'Node.js', 'TypeScript', 'Python', 'SQL', 'AWS', 'Docker',
  'Kubernetes', 'TensorFlow', 'Figma', 'Java', 'C++', 'MongoDB', 'GraphQL',
  'Tailwind', 'Next.js', 'Pandas', 'Git', 'Linux', 'REST APIs',
];
const STIPENDS = ['₹10,000/mo', '₹15,000/mo', '₹20,000/mo', '₹25,000/mo', '₹30,000/mo', 'Unpaid'];
const DURATIONS = ['2 months', '3 months', '6 months', '4 months'];
const VENUES = ['Seminar Hall A', 'Room 204, CS Block', 'Online (Google Meet)', 'Placement Cell', 'Auditorium'];

// date helper: days offset from a fixed base (2026-06-21).
const BASE = new Date('2026-06-21T09:00:00.000Z').getTime();
const DAY = 24 * 60 * 60 * 1000;
const daysFromBase = (d: number) => new Date(BASE + d * DAY).toISOString();

function fullName() {
  return `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
}
function enrollment(dept: Department, i: number) {
  const code = dept.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 3);
  return `2023${code}${String(1000 + i).padStart(4, '0')}`;
}
function uniqueSkills(n: number): string[] {
  const set = new Set<string>();
  while (set.size < n) set.add(pick(SKILLS));
  return [...set];
}

async function generate() {
  // --- Officer --------------------------------------------------------------
  const passwordHash = await hashPassword(env.seed.password);
  const officer: User = {
    id: 'usr_officer_001',
    email: env.seed.email.toLowerCase(),
    name: env.seed.name,
    role: 'internship_cell',
    passwordHash,
    createdAt: daysFromBase(-200),
    updatedAt: daysFromBase(-200),
  };

  // --- Advertisements (~100) ------------------------------------------------
  const ads: Advertisement[] = [];
  const statusWeights: AdvertisementStatus[] = [
    'Published', 'Published', 'Published', 'Published', 'Draft', 'Closed', 'Archived',
  ];
  for (let i = 0; i < 100; i++) {
    const dept = pick(DEPARTMENTS);
    const title = `${pick(ROLES)}`;
    const createdOffset = -int(5, 180);
    const status = (i < 7 ? ADVERTISEMENT_STATUSES[i % 4] : pick(statusWeights)) as AdvertisementStatus;
    ads.push({
      id: `adv_${String(i + 1).padStart(3, '0')}`,
      title,
      department: dept,
      vacancy: int(2, 20),
      stipend: pick(STIPENDS),
      duration: pick(DURATIONS),
      requiredSkills: uniqueSkills(int(2, 5)),
      description: `We are looking for a motivated ${title} to join our ${dept} team. You will work on real-world projects and collaborate with experienced mentors.`,
      responsibilities: 'Build features, write tests, participate in code reviews, and document your work.',
      eligibilityCriteria: `Minimum CGPA ${float(6, 7.5)}, currently enrolled, available for the full duration.`,
      interviewDate: daysFromBase(int(7, 60)),
      interviewTime: pick(['10:00', '11:30', '14:00', '15:30']),
      venue: pick(VENUES),
      applicationDeadline: daysFromBase(int(3, 30)),
      status,
      createdBy: officer.id,
      createdByName: officer.name,
      isDeleted: rng() < 0.03, // a few soft-deleted to prove the flow
      deletedAt: null,
      applicationsCount: 0,
      createdAt: daysFromBase(createdOffset),
      updatedAt: daysFromBase(createdOffset + 1),
    });
  }
  ads.forEach((a) => {
    if (a.isDeleted) a.deletedAt = daysFromBase(-int(1, 10));
  });

  // --- Applications (~500) --------------------------------------------------
  const apps: Application[] = [];
  const statusPool: ApplicationStatus[] = [
    'Pending', 'Pending', 'Under Review', 'Under Review',
    'Shortlisted', 'Shortlisted', 'Rejected', 'Round1Completed',
  ];
  // Only attach applications to non-deleted ads.
  const liveAds = ads.filter((a) => !a.isDeleted);

  for (let i = 0; i < 500; i++) {
    const ad = pick(liveAds);
    const name = fullName();
    const status = pick(statusPool);
    const appliedOffset = -int(1, 90);
    const cgpa = float(5.5, 9.8, 2);
    const attendance = int(60, 100);

    const timeline: TimelineEntry[] = [
      {
        id: makeId('tl'),
        at: daysFromBase(appliedOffset),
        type: 'applied',
        title: 'Application submitted',
        description: `Applied for ${ad.title}`,
        by: 'system',
      },
    ];
    let rejection: Application['rejection'] = null;
    let roundOne: Application['roundOne'] = null;

    if (status === 'Shortlisted' || status === 'Round1Completed') {
      timeline.push({
        id: makeId('tl'),
        at: daysFromBase(appliedOffset + 2),
        type: 'shortlisted',
        title: 'Shortlisted',
        description: 'Application shortlisted for the next round.',
        by: officer.id,
      });
    }
    if (status === 'Round1Completed') {
      roundOne = {
        date: daysFromBase(appliedOffset + 5).slice(0, 10),
        time: pick(['10:00', '14:00']),
        venue: pick(VENUES),
        contactPerson: pick(['Dr. Mehta', 'Prof. Iyer', 'Ms. Sharma', 'Mr. Verma']),
        remarks: pick(['Strong technical round.', 'Good communication skills.', 'Cleared with distinction.']),
        completedAt: daysFromBase(appliedOffset + 5),
        completedBy: officer.id,
      };
      timeline.push({
        id: makeId('tl'),
        at: roundOne.completedAt,
        type: 'round1',
        title: 'Round 1 Completed',
        description: `Held at ${roundOne.venue}. ${roundOne.remarks}`,
        by: officer.id,
      });
    }
    if (status === 'Rejected') {
      const reasons = ['Low CGPA', 'Attendance Criteria Not Met', 'Position Filled', 'Incomplete Application'] as const;
      rejection = {
        reason: pick(reasons),
        detail: '',
        rejectedAt: daysFromBase(appliedOffset + 3),
        rejectedBy: officer.id,
      };
      timeline.push({
        id: makeId('tl'),
        at: rejection.rejectedAt,
        type: 'rejected',
        title: 'Rejected',
        description: `Reason: ${rejection.reason}`,
        by: officer.id,
      });
    }

    const appId = `app_${String(i + 1).padStart(4, '0')}`;
    apps.push({
      id: appId,
      applicationId: appId,
      studentId: `std_${String(i + 1).padStart(4, '0')}`,
      advertisementId: ad.id,
      advertisementTitle: ad.title,
      studentName: name,
      enrollmentNumber: enrollment(ad.department, i),
      email: `${name.toLowerCase().replace(/\s+/g, '.')}.${i}@university.edu`,
      phone: `+9198${int(10000000, 99999999)}`,
      department: ad.department,
      cgpa,
      attendance,
      education: [
        {
          degree: 'B.Tech',
          institution: 'University Institute of Technology',
          year: pick(['2024', '2025', '2026']),
          cgpa,
        },
        {
          degree: 'Higher Secondary',
          institution: 'City Public School',
          year: pick(['2020', '2021']),
          cgpa: float(7, 9.5, 1),
        },
      ],
      references: [
        {
          name: `Prof. ${pick(LAST_NAMES)}`,
          designation: 'Faculty Mentor',
          email: `mentor${i}@university.edu`,
          phone: `+9197${int(10000000, 99999999)}`,
        },
      ],
      resume: null,
      status,
      appliedDate: daysFromBase(appliedOffset),
      timeline,
      rejection,
      roundOne,
      createdAt: daysFromBase(appliedOffset),
      updatedAt: daysFromBase(appliedOffset),
    });
  }

  // Recompute denormalized counters.
  const counts = new Map<string, number>();
  for (const a of apps) counts.set(a.advertisementId, (counts.get(a.advertisementId) ?? 0) + 1);
  for (const ad of ads) ad.applicationsCount = counts.get(ad.id) ?? 0;

  return { officer, ads, apps };
}

async function main() {
  logger.info('Seeding mock database…');
  const { officer, ads, apps } = await generate();

  // Always write JSON store fallback
  await overwriteCollection('users', [officer]);
  await overwriteCollection('advertisements', ads);
  await overwriteCollection('applications', apps);
  await overwriteCollection('auditLogs', []);
  await overwriteCollection('emailLogs', []);
  const notificationData = [
    {
      id: makeId('notif'),
      title: 'Welcome to ICMP',
      message: 'Your Internship Cell Portal is ready. Start by reviewing applications.',
      type: 'system',
      entityId: null,
      link: '/dashboard',
      read: false,
      createdAt: new Date(BASE).toISOString(),
    },
  ];
  await overwriteCollection('notifications', notificationData);

  // If Mongo DB mode is active, also seed MongoDB
  if (env.db === 'mongo') {
    logger.info('Seeding MongoDB database…');
    const { connectMongo, disconnectMongo } = await import('./db/mongoose');
    const {
      UserModel,
      AdvertisementModel,
      ApplicationModel,
      NotificationModel,
      AuditLogModel,
      EmailLogModel,
    } = await import('./db/models');

    await connectMongo();

    await UserModel.deleteMany({ role: { $nin: ['admin', 'coordinator'] } });
    await UserModel.create(officer);

    await AdvertisementModel.deleteMany({});
    await AdvertisementModel.insertMany(ads);

    await ApplicationModel.deleteMany({});
    await ApplicationModel.insertMany(apps);

    await NotificationModel.deleteMany({});
    await NotificationModel.insertMany(notificationData);

    await AuditLogModel.deleteMany({});
    await EmailLogModel.deleteMany({});

    await disconnectMongo();
    logger.info('MongoDB seed complete');
  }

  logger.info(
    `Seed complete: 1 officer, ${ads.length} advertisements, ${apps.length} applications`,
  );
  logger.info(`Login -> ${officer.email} / ${env.seed.password}`);
  process.exit(0);
}

main().catch((err) => {
  logger.error('Seed failed', { err });
  process.exit(1);
});
