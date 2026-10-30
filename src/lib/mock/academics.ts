// Academic setup sample data (plan module 3), based on studyblueocean.com:
// Pearson BTEC Level 3, HNC (L4), HND (L5) and the Level 7 Diploma.
// Fees are placeholders until the institute confirms its fee structure.

export type Programme = {
  id: string
  level: 3 | 4 | 5 | 7
  name: string
  short: string
  equivalent: string
  duration: string
  progression: string
}

export const programmes: Programme[] = [
  {
    id: "btec-l3",
    level: 3,
    name: "BTEC Level 3 National Diploma",
    short: "BTEC L3",
    equivalent: "Intermediate / A-Level (F.A/F.Sc)",
    duration: "1 year",
    progression: "Level 4 HNC, or HND after equivalency",
  },
  {
    id: "hnc-l4",
    level: 4,
    name: "BTEC Level 4 Higher National Certificate",
    short: "HNC",
    equivalent: "1st year of a Bachelor's degree",
    duration: "1 year",
    progression: "HND / 2nd year of Bachelor's",
  },
  {
    id: "hnd-l5",
    level: 5,
    name: "BTEC Level 5 Higher National Diploma",
    short: "HND",
    equivalent: "2nd year of a Bachelor's degree",
    duration: "1 year (after HNC)",
    progression: "Final-year top-up at UK & international universities",
  },
  {
    id: "l7-dip",
    level: 7,
    name: "Level 7 Extended Diploma in Strategic Management",
    short: "L7 Diploma",
    equivalent: "Postgraduate Diploma (PGD)",
    duration: "6–12 months",
    progression: "MBA top-up",
  },
]

export const pathways = [
  { id: "business", name: "Business Management" },
  { id: "computing", name: "Computing & IT" },
  { id: "health", name: "Health & Social Care" },
  { id: "engineering", name: "Engineering" },
  { id: "travel", name: "Travel, Tourism & Hospitality" },
  { id: "entrepreneurship", name: "Entrepreneurship & Startups" },
] as const

export const academies = [
  {
    id: "gujranwala",
    name: "Blue Ocean Gujranwala",
    type: "Campus",
    timeZone: "Asia/Karachi",
    currency: "PKR" as const,
  },
  {
    id: "online",
    name: "Blue Ocean Online (KSA & Europe)",
    type: "Online",
    timeZone: "Asia/Riyadh",
    currency: "SAR" as const,
  },
]

export type Course = {
  id: string
  code: string
  name: string
  programmeId: string
  pathwayId: string
  academyId: string
  credits: number
  fees: { admission: number; tuition: number; exam: number }
  units: string[]
  status: "Active" | "Draft"
}

const units: Record<string, string[]> = {
  business: [
    "Business & the Business Environment",
    "Marketing Essentials",
    "Human Resource Management",
    "Leadership & Management",
    "Accounting Principles",
    "Managing a Successful Business Project",
  ],
  computing: [
    "Programming",
    "Networking",
    "Professional Practice",
    "Database Design & Development",
    "Security",
    "Planning a Computing Project",
  ],
  health: [
    "Human Lifespan Development",
    "Working in Health & Social Care",
    "Anatomy & Physiology",
    "Meeting Individual Care Needs",
    "Principles of Safe Practice",
  ],
  engineering: [
    "Engineering Design",
    "Engineering Maths",
    "Engineering Science",
    "Managing a Professional Engineering Project",
    "Mechanical Principles",
  ],
  travel: [
    "The World of Travel & Tourism",
    "Global Destinations",
    "Principles of Customer Service",
    "Travel & Tourism Business Environment",
  ],
  entrepreneurship: [
    "Entrepreneurial Ventures",
    "Innovation & Commercialisation",
    "Business Strategy",
    "Start-up Finance",
  ],
}

const l7Units = [
  "Strategic Management",
  "Strategic Leadership",
  "Research Methods",
  "Strategic Marketing",
  "Finance for Strategic Managers",
  "Strategic Change Management",
]

const fee = {
  "btec-l3": [15000, 165000, 20000],
  "hnc-l4": [20000, 320000, 30000],
  "hnd-l5": [20000, 350000, 30000],
  "l7-dip": [25000, 420000, 35000],
} as const

function course(
  programmeId: keyof typeof fee,
  pathwayId: string,
  academyId = "gujranwala",
  status: Course["status"] = "Active",
): Course {
  const p = programmes.find((x) => x.id === programmeId)!
  const pw = pathways.find((x) => x.id === pathwayId)!
  const [admission, tuition, exam] = fee[programmeId]
  const isL7 = programmeId === "l7-dip"
  return {
    id: `${programmeId}-${pathwayId}`,
    code: `${p.short.replace(/\s/g, "").toUpperCase()}-${pathwayId.slice(0, 3).toUpperCase()}`,
    name: isL7 ? p.name : `${p.short} in ${pw.name}`,
    programmeId,
    pathwayId,
    academyId,
    credits: { 3: 180, 4: 120, 5: 120, 7: 120 }[p.level],
    fees: { admission, tuition, exam },
    units: isL7 ? l7Units : units[pathwayId]!,
    status,
  }
}

export const courses: Course[] = [
  course("btec-l3", "business"),
  course("btec-l3", "computing"),
  course("btec-l3", "health"),
  course("btec-l3", "travel"),
  course("hnc-l4", "business"),
  course("hnc-l4", "computing"),
  course("hnc-l4", "engineering"),
  course("hnc-l4", "health"),
  course("hnd-l5", "business"),
  course("hnd-l5", "computing"),
  course("hnd-l5", "engineering"),
  course("hnc-l4", "entrepreneurship", "gujranwala", "Draft"),
  course("l7-dip", "business", "online"),
]

export type Intake = {
  id: string
  name: string
  start: string
  end: string
  status: "Closed" | "Running" | "Open for admission"
}

export const intakes: Intake[] = [
  {
    id: "spring-2026",
    name: "Spring 2026",
    start: "02 Feb 2026",
    end: "31 Jan 2027",
    status: "Running",
  },
  {
    id: "fall-2026",
    name: "Fall 2026",
    start: "21 Sep 2026",
    end: "20 Sep 2027",
    status: "Running",
  },
  {
    id: "spring-2027",
    name: "Spring 2027",
    start: "08 Feb 2027",
    end: "07 Feb 2028",
    status: "Open for admission",
  },
]

export type Room = {
  id: string
  name: string
  type: "Physical" | "Online"
  capacity: number
  location: string
  features: string[]
}

export const rooms: Room[] = [
  {
    id: "room-1",
    name: "Room 1",
    type: "Physical",
    capacity: 30,
    location: "Ground floor",
    features: ["Projector", "Whiteboard"],
  },
  {
    id: "room-3",
    name: "Room 3",
    type: "Physical",
    capacity: 25,
    location: "First floor",
    features: ["Smart board"],
  },
  {
    id: "room-4",
    name: "Room 4",
    type: "Physical",
    capacity: 35,
    location: "First floor",
    features: ["Projector", "Sound system"],
  },
  {
    id: "lab-2",
    name: "Computer Lab 2",
    type: "Physical",
    capacity: 24,
    location: "Second floor",
    features: ["24 PCs", "Projector"],
  },
  {
    id: "hall",
    name: "Seminar Hall",
    type: "Physical",
    capacity: 120,
    location: "Ground floor",
    features: ["Stage", "Sound system", "Projector"],
  },
  {
    id: "zoom-1",
    name: "Zoom Room A",
    type: "Online",
    capacity: 100,
    location: "Zoom",
    features: ["Cloud recording"],
  },
  {
    id: "meet-1",
    name: "Google Meet B",
    type: "Online",
    capacity: 100,
    location: "Google Meet",
    features: ["Recording to Drive"],
  },
]

export type StudyMode = "Full-time" | "Part-time" | "Blended"

export type Batch = {
  id: string
  code: string
  courseId: string
  intakeId: string
  mode: StudyMode
  capacity: number
  roomId: string
  trainerIds: string[]
  start: string
  end: string
  status: "Upcoming" | "Running" | "Completed"
}

export const batches: Batch[] = [
  {
    id: "hnc-com-c1",
    code: "HNC Computing C1",
    courseId: "hnc-l4-computing",
    intakeId: "fall-2026",
    mode: "Full-time",
    capacity: 25,
    roomId: "lab-2",
    trainerIds: ["T-01"],
    start: "21 Sep 2026",
    end: "20 Sep 2027",
    status: "Running",
  },
  {
    id: "hnc-com-c2",
    code: "HNC Computing C2",
    courseId: "hnc-l4-computing",
    intakeId: "spring-2026",
    mode: "Part-time",
    capacity: 25,
    roomId: "lab-2",
    trainerIds: ["T-01"],
    start: "02 Feb 2026",
    end: "31 Jan 2027",
    status: "Running",
  },
  {
    id: "hnd-com-d1",
    code: "HND Computing D1",
    courseId: "hnd-l5-computing",
    intakeId: "fall-2026",
    mode: "Full-time",
    capacity: 20,
    roomId: "lab-2",
    trainerIds: ["T-01", "T-06"],
    start: "21 Sep 2026",
    end: "20 Sep 2027",
    status: "Running",
  },
  {
    id: "hnd-bus-b2",
    code: "HND Business B2",
    courseId: "hnd-l5-business",
    intakeId: "fall-2026",
    mode: "Full-time",
    capacity: 30,
    roomId: "room-4",
    trainerIds: ["T-02"],
    start: "21 Sep 2026",
    end: "20 Sep 2027",
    status: "Running",
  },
  {
    id: "hnc-bus-b1",
    code: "HNC Business B1",
    courseId: "hnc-l4-business",
    intakeId: "spring-2026",
    mode: "Blended",
    capacity: 30,
    roomId: "room-4",
    trainerIds: ["T-02"],
    start: "02 Feb 2026",
    end: "31 Jan 2027",
    status: "Running",
  },
  {
    id: "btec-hea-h1",
    code: "BTEC L3 Health H1",
    courseId: "btec-l3-health",
    intakeId: "fall-2026",
    mode: "Full-time",
    capacity: 25,
    roomId: "room-1",
    trainerIds: ["T-03"],
    start: "21 Sep 2026",
    end: "20 Sep 2027",
    status: "Running",
  },
  {
    id: "btec-tra-t1",
    code: "BTEC L3 Travel T1",
    courseId: "btec-l3-travel",
    intakeId: "spring-2026",
    mode: "Full-time",
    capacity: 25,
    roomId: "room-3",
    trainerIds: ["T-05"],
    start: "02 Feb 2026",
    end: "31 Jan 2027",
    status: "Running",
  },
  {
    id: "hnc-eng-e1",
    code: "HNC Engineering E1",
    courseId: "hnc-l4-engineering",
    intakeId: "fall-2026",
    mode: "Full-time",
    capacity: 25,
    roomId: "room-1",
    trainerIds: ["T-06"],
    start: "21 Sep 2026",
    end: "20 Sep 2027",
    status: "Running",
  },
  {
    id: "l7-mgt-m1",
    code: "L7 Strategic Mgmt M1",
    courseId: "l7-dip-business",
    intakeId: "fall-2026",
    mode: "Blended",
    capacity: 30,
    roomId: "zoom-1",
    trainerIds: ["T-04"],
    start: "05 Oct 2026",
    end: "04 Apr 2027",
    status: "Running",
  },
  {
    id: "hnc-bus-b3",
    code: "HNC Business B3",
    courseId: "hnc-l4-business",
    intakeId: "spring-2027",
    mode: "Full-time",
    capacity: 30,
    roomId: "room-4",
    trainerIds: [],
    start: "08 Feb 2027",
    end: "07 Feb 2028",
    status: "Upcoming",
  },
]

export const programmeOf = (courseId: string) =>
  programmes.find(
    (p) => p.id === courses.find((c) => c.id === courseId)?.programmeId,
  )!
export const courseById = (id: string) => courses.find((c) => c.id === id)!
export const batchById = (id: string) => batches.find((b) => b.id === id)!
export const intakeById = (id: string) => intakes.find((i) => i.id === id)!
export const roomById = (id: string) => rooms.find((r) => r.id === id)!
export const pathwayById = (id: string) => pathways.find((p) => p.id === id)!
export const totalFee = (c: Course) =>
  c.fees.admission + c.fees.tuition + c.fees.exam
