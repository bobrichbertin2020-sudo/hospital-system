import fs from 'fs';
import path from 'path';

export type Role = 'ADMIN' | 'DOCTOR' | 'PHARMACIST' | 'RECEPTIONIST' | 'PATIENT' | 'NURSE' | 'DIRECTOR';
export type VisitStatus = 'PENDING' | 'CHECKED_IN' | 'CONSULTING' | 'LAB_PENDING' | 'RECEPTION' | 'PHARMACY' | 'TRANSFER_PENDING' | 'ADMITTED' | 'COMPLETED' | 'TRASHED';
export type PrescriptionStatus = 'PENDING' | 'DISPENSED';
export type BillStatus = 'UNPAID' | 'PAID';

export interface User {
  id: string; email?: string; password?: string; role: Role; tin?: string;
  firstName: string; lastName: string; dateOfBirth?: string; gender?: string;
  phone?: string; address?: string; insurance?: string; insuranceCoverage?: string; createdAt: string;
  isApproved: boolean; hospitalName?: string; hospitalType?: 'PUBLIC' | 'PRIVATE';
  province?: string; district?: string; sector?: string; cell?: string;
  profilePicture?: string; idNumber?: string;
  fingerprintHash?: string;
  specialization?: string;
  isOnline?: boolean;
  lastSeen?: string;
  latitude?: number;
  longitude?: number;
}
export interface Visit {
  id: string; patientId: string; doctorId?: string; status: VisitStatus;
  notes?: string; createdAt: string; updatedAt: string;
}
export interface MedicalRecord {
  id: string; visitId: string; diagnosis: string; symptoms?: string;
  notes?: string; createdAt: string;
}
export interface Prescription {
  id: string; visitId: string; medication: string; dosage: string;
  duration: string; status: PrescriptionStatus; createdAt: string;
}
export interface Bill {
  id: string; visitId: string; amount: number; description: string;
  status: BillStatus; createdAt: string;
  hospitalName?: string;
  hospitalType?: 'PUBLIC' | 'PRIVATE';
  billSource: 'HOSPITAL' | 'PHARMACY';
}

export interface Transfer {
  id: string;
  visitId: string;
  patientId: string;
  doctorId: string;
  diagnosis: string;
  reason: string;
  status: 'PENDING' | 'APPROVED';
  createdAt: string;
}

export interface Admission {
  id: string;
  visitId: string;
  patientId: string;
  ward: string;
  bed: string;
  admittedAt: string;
  dischargedAt?: string;
  dailyRate: number;
  status: 'ACTIVE' | 'DISCHARGED';
}

export interface InpatientLog {
  id: string;
  admissionId: string;
  vitals: {
    temp: string;
    bp: string;
    pulse: string;
  };
  notes: string;
  staffName: string;
  createdAt: string;
}

export interface DailyLog {
  id: string;
  date: string;
  receptionistId: string;
  receptionistName: string;
  visitsCount: number;
  totalRevenue: number;
  snapshot: any; // Entire visit data for that day
  createdAt: string;
}
export interface PasswordReset {
  id: string;
  identifier: string; // email or phone
  code: string;
  expiresAt: string;
  createdAt: string;
}

export interface ProblemReport {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  category: string;
  description: string;
  status: 'PENDING' | 'RESOLVED';
  createdAt: string;
}

export interface ProfileRequest {
  id: string;
  userId: string;
  userName: string;
  currentRole: string;
  type: 'NAME' | 'ROLE' | 'BOTH';
  requestedChanges: {
    firstName?: string;
    lastName?: string;
    role?: string;
  };
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

const NOW = new Date().toISOString();
const YESTERDAY = new Date(Date.now() - 86400000).toISOString();

const initUsers: any[] = [
  // Admin — Ministry of Health (system-wide)
  { id: 'u1', email: 'admin@moh.gov.rw',   password: 'admin123',  role: 'ADMIN',        firstName: 'Hategekimana', lastName: 'Bertin',   phone: '+250788000001', gender: 'Male',   createdAt: YESTERDAY, isApproved: true, province: 'Kigali City', district: 'Gasabo',   sector: 'Kimironko', cell: 'Kibagabaga', hospitalName: 'Ministry of Health',  hospitalType: 'PUBLIC' },
  // All clinical staff — same hospital so same-hospital workflows function correctly
  { id: 'u2', email: 'doctor@moh.gov.rw',  password: 'doctor123', role: 'DOCTOR',       firstName: 'Marie',         lastName: 'Uwimana', phone: '+250788000002', gender: 'Female', createdAt: YESTERDAY, isApproved: true, province: 'Kigali City', district: 'Gasabo',   sector: 'Kimironko', cell: 'Kibagabaga', hospitalName: 'Kibagabaga Hospital', hospitalType: 'PUBLIC', isOnline: true, latitude: -1.9366, longitude: 30.1171 },
  { id: 'u3', email: 'recep@moh.gov.rw',   password: 'recep123',  role: 'RECEPTIONIST', firstName: 'Alice',         lastName: 'Nkusi',   phone: '+250788000003', gender: 'Female', createdAt: YESTERDAY, isApproved: true, province: 'Kigali City', district: 'Gasabo',   sector: 'Kimironko', cell: 'Kibagabaga', hospitalName: 'Kibagabaga Hospital', hospitalType: 'PUBLIC', isOnline: true, latitude: -1.9370, longitude: 30.1165 },
  { id: 'u4', email: 'pharm@moh.gov.rw',   password: 'pharm123',  role: 'PHARMACIST',   firstName: 'Eric',          lastName: 'Habimana',phone: '+250788000004', gender: 'Male',   createdAt: YESTERDAY, isApproved: true, province: 'Kigali City', district: 'Gasabo',   sector: 'Kimironko', cell: 'Kibagabaga', hospitalName: 'Kibagabaga Hospital', hospitalType: 'PUBLIC', isOnline: false, latitude: -1.9362, longitude: 30.1178 },
  { id: 'u5', email: 'nurse@moh.gov.rw',   password: 'nurse123',  role: 'NURSE',        firstName: 'Jean',          lastName: 'Butera',  phone: '+250788000005', gender: 'Male',   createdAt: YESTERDAY, isApproved: true, province: 'Kigali City', district: 'Gasabo',   sector: 'Kimironko', cell: 'Kibagabaga', hospitalName: 'Kibagabaga Hospital', hospitalType: 'PUBLIC', isOnline: true, latitude: -1.9368, longitude: 30.1175 },
  { id: 'u6', email: 'director@moh.gov.rw', password: 'director123', role: 'DIRECTOR',    firstName: 'Paul',          lastName: 'Kagabo',  phone: '+250788000006', gender: 'Male',   createdAt: YESTERDAY, isApproved: false, province: 'Kigali City', district: 'Gasabo',   sector: 'Kimironko', cell: 'Kibagabaga', hospitalName: 'Kibagabaga Hospital', hospitalType: 'PUBLIC', isOnline: true, latitude: -1.9355, longitude: 30.1160 },
  
  // Initial Patients
  { id: 'p1', role: 'PATIENT', firstName: 'Jean', lastName: 'Habimana', tin: '1234567890123', idNumber: '1199080012345678', gender: 'Male', phone: '+250788000010', province: 'Kigali City', district: 'Gasabo', sector: 'Remera', insurance: 'RSSB', insuranceCoverage: '85', createdAt: YESTERDAY, hospitalName: 'Kibagabaga Hospital', isApproved: true },
  { id: 'p2', role: 'PATIENT', firstName: 'Marie', lastName: 'Umuhoza', tin: '9876543210987', idNumber: '2199580087654321', gender: 'Female', phone: '+250788000011', province: 'Eastern', district: 'Rwamagana', sector: 'Kigabiro', insurance: 'Mutuelle', insuranceCoverage: '100', createdAt: YESTERDAY, hospitalName: 'Masaka Hospital', isApproved: true },
  { id: 'p3', role: 'PATIENT', firstName: 'Eric', lastName: 'Mugisha', tin: '1112223334445', idNumber: '1198580055555555', gender: 'Male', phone: '+250788000012', province: 'Southern', district: 'Huye', sector: 'Ngoma', insurance: 'MMI', insuranceCoverage: '90', createdAt: YESTERDAY, hospitalName: 'CHUK', isApproved: true },
  { id: 'p4', role: 'PATIENT', firstName: 'Alice', lastName: 'Gasana', tin: '5556667778889', idNumber: '2200080099999999', gender: 'Female', phone: '+250788000013', province: 'Kigali City', district: 'Nyarugenge', sector: 'Nyamirambo', insurance: 'NONE', insuranceCoverage: '0', createdAt: YESTERDAY, hospitalName: 'Nyarugenge Hospital', isApproved: true },
];

const DB_PATH = path.join(process.cwd(), 'database.json');

const g = globalThis as any;

let saveTimeout: NodeJS.Timeout | null = null;

const saveDb = () => {
  if (saveTimeout) clearTimeout(saveTimeout);
  
  saveTimeout = setTimeout(async () => {
    try {
      // Use async write to avoid blocking the event loop
      await fs.promises.writeFile(DB_PATH, JSON.stringify(g.__hmsDb, null, 2));
    } catch (e) {
      console.error("Failed to save database:", e);
    }
  }, 100); // 100ms debounce
};

// Initialize or load from file
if (!g.__hmsDb) {
  if (fs.existsSync(DB_PATH)) {
    try {
      g.__hmsDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
    } catch (e) {}
  }
}

// FORCE RESET: This ensures that if we add new mock users (like DIRECTOR),
// they get added to the system even if a database file already exists.
if (!g.__hmsDb || g.__hmsDb.users.length < initUsers.length) {
  g.__hmsDb = {
    users: [...initUsers],
    visits: [],
    records: [],
    prescriptions: [],
    bills: [],
    transfers: [],
    admissions: [],
    inpatientLogs: [],
    dailyLogs: [],
    passwordResets: [],
    problemReports: [],
    profileRequests: [],
  };
  saveDb();
}

saveDb();

// Proxy handler to catch mutations and save
const createAutoSaveProxy = (obj: any): any => {
  return new Proxy(obj, {
    get(target, prop) {
      const val = target[prop];
      if (typeof val === 'function') {
        // Wrap array methods that mutate
        if (Array.isArray(target) && ['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse'].includes(prop as string)) {
          return (...args: any[]) => {
            const result = val.apply(target, args);
            saveDb();
            return result;
          };
        }
        return val.bind(target);
      }
      if (typeof val === 'object' && val !== null) {
        return createAutoSaveProxy(val);
      }
      return val;
    },
    set(target, prop, value) {
      target[prop] = value;
      saveDb();
      return true;
    },
    deleteProperty(target, prop) {
      delete target[prop];
      saveDb();
      return true;
    }
  });
};

export const db = createAutoSaveProxy(g.__hmsDb) as {
  users: User[];
  visits: Visit[];
  records: MedicalRecord[];
  prescriptions: Prescription[];
  bills: Bill[];
  transfers: Transfer[];
  admissions: Admission[];
  inpatientLogs: InpatientLog[];
  dailyLogs: DailyLog[];
  passwordResets: PasswordReset[];
  problemReports: ProblemReport[];
  profileRequests: ProfileRequest[];
};

export const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;
