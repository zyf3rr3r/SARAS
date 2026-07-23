/** Registration state management — 2-step flow (Student ID lookup → password
 * setup) based on SMCC's pre-made room assignment model. Registered accounts
 * are kept in-memory + sessionStorage so the prototype login can accept them. */
import { getRoomAssignmentByStudentId, type RoomAssignment } from "@/lib/mockData";
import { useCallback, useState } from "react";

export type RegistrationStep = 1 | 2 | 3;

export interface RegistrationData {
  studentId: string;
  email: string;
  password: string;
  confirmPassword: string;
  agreeTerms: boolean;
}

export interface RegisteredAccount {
  studentId: string;
  email: string;
  password: string;
  assignment: RoomAssignment;
  createdAt: string;
}

const STORAGE_KEY = "saras_registered_accounts";

export function getRegisteredAccounts(): RegisteredAccount[] {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveRegisteredAccount(account: RegisteredAccount) {
  const accounts = getRegisteredAccounts().filter(a => a.studentId !== account.studentId);
  accounts.push(account);
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

/** Student ID format: 10 digits (e.g., 2023501438) or YYYY-NNNNN style. */
export function isValidStudentIdFormat(id: string): boolean {
  const trimmed = id.trim();
  return /^\d{4}-?\d{5,6}$/.test(trimmed);
}

export function isValidSmccEmail(email: string): boolean {
  return /^[A-Za-z0-9._%+-]+@smccnasipit\.edu\.ph$/.test(email.trim());
}

export type PasswordStrength = "weak" | "medium" | "strong";

export function getPasswordStrength(pw: string): PasswordStrength {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 2) return "weak";
  if (score <= 3) return "medium";
  return "strong";
}

export function isPasswordValid(pw: string): boolean {
  return pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw);
}

export function useRegistration() {
  const [step, setStep] = useState<RegistrationStep>(1);
  const [data, setData] = useState<RegistrationData>({
    studentId: "",
    email: "",
    password: "",
    confirmPassword: "",
    agreeTerms: false,
  });
  const [assignment, setAssignment] = useState<RoomAssignment | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const update = useCallback(<K extends keyof RegistrationData>(key: K, value: RegistrationData[K]) => {
    setData(d => ({ ...d, [key]: value }));
  }, []);

  /** Step 1 → Step 2: validate + look up the Student ID in the assignment list. */
  const lookupAndProceed = useCallback((): boolean => {
    const found = getRoomAssignmentByStudentId(data.studentId);
    if (!found) {
      setAssignment(null);
      setLookupError("Student ID not found in exam assignment list");
      return false;
    }
    setAssignment(found);
    setLookupError(null);
    setStep(2);
    return true;
  }, [data.studentId]);

  /** Step 2 → confirmation: persist the account for the prototype login. */
  const createAccount = useCallback((): boolean => {
    if (!assignment) return false;
    saveRegisteredAccount({
      studentId: data.studentId.trim(),
      email: data.email.trim(),
      password: data.password,
      assignment,
      createdAt: new Date().toISOString(),
    });
    setStep(3);
    return true;
  }, [assignment, data]);

  const backToStep1 = useCallback(() => {
    setStep(1);
  }, []);

  return {
    step,
    data,
    update,
    assignment,
    lookupError,
    setLookupError,
    lookupAndProceed,
    createAccount,
    backToStep1,
  };
}
