import { batches, courseById, totalFee } from "@/lib/mock/academics"

// People sample data (plan modules 2 & 13). Deterministic so server and client agree.

function rng(seed: number) {
  let s = seed
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

export type StudentStatus =
  "Enrolled" | "Active" | "On hold" | "Completed" | "Withdrawn"
export type FeeStatus = "Paid" | "Partial" | "Overdue"

export type StudentDocument = {
  name: string
  status: "Verified" | "Pending" | "Missing"
}

export type Student = {
  id: string
  name: string
  fatherName: string
  gender: "Male" | "Female"
  cnic: string
  dob: string
  phone: string
  email: string
  address: string
  city: string
  country: string
  batchId: string
  status: StudentStatus
  attendance: number
  feeStatus: FeeStatus
  balance: number
  joined: string
  guardianId: string
  documents: StudentDocument[]
}

const maleNames = [
  "Hamza Ali",
  "Ali Raza",
  "Saad Mehmood",
  "Omer Farooq",
  "Danish Kamal",
  "Talha Siddiqui",
  "Usama Javed",
  "Bilal Hussain",
  "Fahad Iqbal",
  "Hassan Abbas",
  "Zain Ahmed",
  "Arslan Shah",
  "Haris Nadeem",
  "Moiz Tariq",
]
const femaleNames = [
  "Areeba Noor",
  "Zainab Iqbal",
  "Maryam Javed",
  "Fatima Zahra",
  "Laiba Aslam",
  "Rimsha Tahir",
  "Hira Khalid",
  "Aiman Saeed",
  "Mahnoor Rizwan",
  "Kinza Arif",
  "Sana Pervaiz",
  "Eman Qureshi",
  "Dua Fatima",
  "Noor ul Ain",
]
const fathers = [
  "Muhammad Ali",
  "Tariq Mehmood",
  "Javed Iqbal",
  "Khalid Hussain",
  "Muhammad Aslam",
  "Abdul Rauf",
  "Shahid Nadeem",
  "Pervaiz Akhtar",
  "Arif Saeed",
  "Rizwan Ahmed",
]
const areas = [
  "Satellite Town",
  "Model Town",
  "Peoples Colony",
  "DC Colony",
  "Wapda Town",
  "Citi Housing",
  "Garden Town",
]
const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

const docNames = [
  "CNIC / B-Form",
  "Matric certificate",
  "Intermediate certificate",
  "Passport photo",
  "Equivalence letter",
]

function makeStudents(): Student[] {
  const r = rng(42)
  const list: Student[] = []
  const running = batches.filter((b) => b.status !== "Upcoming")
  for (let i = 0; i < 28; i++) {
    const female = i % 2 === 1
    const name = (female ? femaleNames : maleNames)[Math.floor(i / 2)]!
    const batch = running[i % running.length]!
    const overseas = batch.id === "l7-mgt-m1" && i % 2 === 0
    const attendance = Math.round(55 + r() * 45)
    const statusRoll = r()
    const status: StudentStatus =
      i === 4
        ? "Enrolled"
        : i === 9
          ? "Withdrawn"
          : i === 13
            ? "On hold"
            : i === 17
              ? "Completed"
              : statusRoll > 0.15
                ? "Active"
                : "Enrolled"
    const feeRoll = r()
    const feeStatus: FeeStatus =
      feeRoll > 0.55 ? "Paid" : feeRoll > 0.2 ? "Partial" : "Overdue"
    const total = totalFee(courseById(batch.courseId))
    const balance =
      feeStatus === "Paid"
        ? 0
        : Math.round((total * (0.15 + r() * 0.35)) / 1000) * 1000
    const id = `BO-${2431 - i}`
    const first = name.split(" ")[0]!.toLowerCase()
    list.push({
      id,
      name,
      fatherName: fathers[i % fathers.length]!,
      gender: female ? "Female" : "Male",
      cnic: `34101-${String(1000000 + Math.floor(r() * 8999999))}-${female ? 2 : 1}`,
      dob: `${1 + Math.floor(r() * 27)} ${months[Math.floor(r() * 12)]} ${batch.id.startsWith("l7") ? 1990 + (i % 6) : 2003 + (i % 5)}`,
      phone: overseas
        ? `+966 5${Math.floor(r() * 9)} ${100 + i} ${4000 + i * 7}`
        : `+92 3${Math.floor(10 + r() * 40)} ${1000000 + i * 37133}`,
      email: `${first}.${id.slice(3)}@student.bo`,
      address: overseas
        ? "Al Olaya District"
        : `House ${10 + i}, ${areas[i % areas.length]}`,
      city: overseas ? "Riyadh" : "Gujranwala",
      country: overseas ? "Saudi Arabia" : "Pakistan",
      batchId: batch.id,
      status,
      attendance: status === "Enrolled" ? 0 : attendance,
      feeStatus,
      balance,
      joined: batch.start,
      guardianId: `G-${String(i + 1).padStart(3, "0")}`,
      documents: docNames.map((d, k) => ({
        name: d,
        status:
          k === 4 && !batch.id.startsWith("hnd")
            ? "Missing"
            : r() > 0.2
              ? "Verified"
              : "Pending",
      })),
    })
  }
  return list
}

export const students = makeStudents()
export const studentById = (id: string) => students.find((s) => s.id === id)

export type Guardian = {
  id: string
  name: string
  relation: "Father" | "Mother" | "Guardian"
  phone: string
  email: string
  studentIds: string[]
  portalAccess: boolean
}

export const guardians: Guardian[] = students.map((s, i) => ({
  id: s.guardianId,
  name: s.fatherName,
  relation: i % 7 === 3 ? "Guardian" : "Father",
  phone: `+92 30${i % 9} ${2000000 + i * 51177}`,
  email: `${s.fatherName.split(" ").at(-1)!.toLowerCase()}${i + 1}@gmail.example`,
  studentIds: [s.id],
  portalAccess: i % 3 !== 2,
}))
export const guardianById = (id: string) => guardians.find((g) => g.id === id)

export type Trainer = {
  id: string
  userId: string
  name: string
  email: string
  phone: string
  subjects: string[]
  type: "Full-time" | "Visiting"
  qualification: string
  ratePerHour: number
  monthlySalary?: number
  hoursThisMonth: number
  status: "Active" | "Invited" | "On leave"
  joined: string
  city: string
}

export const trainers: Trainer[] = [
  {
    id: "T-01",
    userId: "U-007",
    name: "Usman Tariq",
    email: "usman@studyblueocean.com",
    phone: "+92 306 7778899",
    subjects: ["Programming", "Databases", "Networking"],
    type: "Full-time",
    qualification: "MS Computer Science",
    ratePerHour: 2500,
    monthlySalary: 180000,
    hoursThisMonth: 64,
    status: "Active",
    joined: "Aug 2024",
    city: "Gujranwala",
  },
  {
    id: "T-02",
    userId: "U-008",
    name: "Sana Malik",
    email: "sana@studyblueocean.com",
    phone: "+92 307 8889900",
    subjects: ["Marketing", "Strategy", "HRM"],
    type: "Full-time",
    qualification: "MBA Marketing",
    ratePerHour: 2500,
    monthlySalary: 170000,
    hoursThisMonth: 58,
    status: "Active",
    joined: "Jan 2025",
    city: "Gujranwala",
  },
  {
    id: "T-03",
    userId: "U-009",
    name: "Dr. Faisal Riaz",
    email: "faisal@studyblueocean.com",
    phone: "+92 308 9990011",
    subjects: ["Anatomy", "Health & Social Care"],
    type: "Visiting",
    qualification: "MBBS, MPH",
    ratePerHour: 4000,
    hoursThisMonth: 22,
    status: "Active",
    joined: "Mar 2025",
    city: "Madrid",
  },
  {
    id: "T-04",
    userId: "U-010",
    name: "Nadia Hussain",
    email: "nadia@studyblueocean.com",
    phone: "+34 612 345 678",
    subjects: ["Leadership", "Strategic Management"],
    type: "Visiting",
    qualification: "DBA, MBA",
    ratePerHour: 6000,
    hoursThisMonth: 0,
    status: "Invited",
    joined: "Oct 2026",
    city: "Lisbon",
  },
  {
    id: "T-05",
    userId: "",
    name: "Hira Shah",
    email: "hira@studyblueocean.com",
    phone: "+92 309 1112200",
    subjects: ["Travel & Tourism", "Customer Service"],
    type: "Full-time",
    qualification: "MS Tourism",
    ratePerHour: 2000,
    monthlySalary: 140000,
    hoursThisMonth: 48,
    status: "On leave",
    joined: "Feb 2025",
    city: "Gujranwala",
  },
  {
    id: "T-06",
    userId: "",
    name: "Bilal Ahmed",
    email: "bilal@studyblueocean.com",
    phone: "+92 310 2223311",
    subjects: ["Engineering Maths", "Mechanical Principles"],
    type: "Full-time",
    qualification: "MSc Mechanical Engg.",
    ratePerHour: 2500,
    monthlySalary: 175000,
    hoursThisMonth: 60,
    status: "Active",
    joined: "Sep 2025",
    city: "Gujranwala",
  },
]
export const trainerById = (id: string) => trainers.find((t) => t.id === id)

export type StaffMember = {
  id: string
  name: string
  designation: string
  department:
    "Management" | "Academics" | "Accounts" | "Front desk" | "HR" | "Support"
  email: string
  phone: string
  status: "Active" | "On leave" | "Inactive"
  joined: string
  salary: number
  contractEnd: string
}

export const staff: StaffMember[] = [
  {
    id: "S-01",
    name: "Ayesha Khan",
    designation: "Director",
    department: "Management",
    email: "admin@studyblueocean.com",
    phone: "+92 300 1112233",
    status: "Active",
    joined: "Jan 2022",
    salary: 350000,
    contractEnd: "—",
  },
  {
    id: "S-02",
    name: "Kamran Yousaf",
    designation: "Office Manager",
    department: "Management",
    email: "office@studyblueocean.com",
    phone: "+92 301 2223344",
    status: "Active",
    joined: "Mar 2022",
    salary: 160000,
    contractEnd: "Mar 2027",
  },
  {
    id: "S-03",
    name: "Dr. Saima Rauf",
    designation: "Head of Academics",
    department: "Academics",
    email: "academics@studyblueocean.com",
    phone: "+92 302 3334455",
    status: "Active",
    joined: "Jun 2022",
    salary: 240000,
    contractEnd: "Jun 2027",
  },
  {
    id: "S-04",
    name: "Imran Butt",
    designation: "Accounts Officer",
    department: "Accounts",
    email: "accounts@studyblueocean.com",
    phone: "+92 303 4445566",
    status: "Active",
    joined: "Aug 2023",
    salary: 120000,
    contractEnd: "Aug 2027",
  },
  {
    id: "S-05",
    name: "Mehwish Akram",
    designation: "Front Desk Officer",
    department: "Front desk",
    email: "frontdesk@studyblueocean.com",
    phone: "+92 304 5556677",
    status: "Active",
    joined: "Feb 2024",
    salary: 75000,
    contractEnd: "Feb 2027",
  },
  {
    id: "S-06",
    name: "Rabia Nasir",
    designation: "HR Officer",
    department: "HR",
    email: "hr@studyblueocean.com",
    phone: "+92 305 6667788",
    status: "On leave",
    joined: "May 2024",
    salary: 110000,
    contractEnd: "May 2027",
  },
  {
    id: "S-07",
    name: "Waqas Anjum",
    designation: "IT Support",
    department: "Support",
    email: "it@studyblueocean.com",
    phone: "+92 311 7778800",
    status: "Active",
    joined: "Nov 2024",
    salary: 85000,
    contractEnd: "Nov 2026",
  },
  {
    id: "S-08",
    name: "Shabana Riaz",
    designation: "Admissions Counsellor",
    department: "Front desk",
    email: "admissions@studyblueocean.com",
    phone: "+92 312 8889911",
    status: "Active",
    joined: "Jul 2025",
    salary: 70000,
    contractEnd: "Jul 2027",
  },
]
export const staffById = (id: string) => staff.find((s) => s.id === id)

export type Enrolment = {
  id: string
  studentId: string
  batchId: string
  date: string
  invoiceTotal: number
  discount: number
  status: "Active" | "Pending payment" | "Completed" | "Cancelled"
}

export const enrolments: Enrolment[] = students.map((s, i) => {
  const total = totalFee(
    courseById(batches.find((b) => b.id === s.batchId)!.courseId),
  )
  return {
    id: `ENR-${String(1200 - i)}`,
    studentId: s.id,
    batchId: s.batchId,
    date: s.joined,
    invoiceTotal: total,
    discount: i % 6 === 2 ? Math.round(total * 0.2) : 0,
    status:
      s.status === "Withdrawn"
        ? "Cancelled"
        : s.status === "Completed"
          ? "Completed"
          : s.status === "Enrolled"
            ? "Pending payment"
            : "Active",
  }
})

export const studentsInBatch = (batchId: string) =>
  students.filter((s) => s.batchId === batchId)
export const batchesForTrainer = (trainerId: string) =>
  batches.filter((b) => b.trainerIds.includes(trainerId))

/** Trainer shown in the trainer portal until real sessions exist (Usman Tariq). */
export const CURRENT_TRAINER_ID = "T-01"
/** Student shown in the student portal until real sessions exist. */
export const CURRENT_STUDENT_ID = "BO-2431"
