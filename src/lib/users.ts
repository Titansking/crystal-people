// Hardcoded directory (the brief allows this instead of an auth system).
// IDs are stable keys stored in Supabase `reviews.employee_id` / `manager_id`.

export type Role = "manager" | "employee";

export interface User {
  id: string;
  name: string;
  role: Role;
  title: string;
  team: string;
}

export const MANAGER: User = {
  id: "m-01",
  name: "Ananya Mehta",
  role: "manager",
  title: "Operations Manager",
  team: "Operations",
};

const employees: Array<[string, string, string]> = [
  ["Rohan Iyer", "Senior Analyst", "Finance"],
  ["Kavya Nair", "Analyst", "Finance"],
  ["Arjun Malhotra", "Logistics Coordinator", "Supply Chain"],
  ["Sneha Reddy", "Procurement Executive", "Supply Chain"],
  ["Vikram Singh", "Warehouse Lead", "Supply Chain"],
  ["Priya Desai", "HR Executive", "People"],
  ["Aditya Kulkarni", "Software Engineer", "Technology"],
  ["Meera Pillai", "QA Engineer", "Technology"],
  ["Karan Bhatia", "Sales Executive", "Sales"],
  ["Ishita Gupta", "Account Manager", "Sales"],
  ["Nikhil Joshi", "Customer Support Lead", "Customer Care"],
  ["Pooja Verma", "Support Associate", "Customer Care"],
  ["Rahul Chatterjee", "Operations Executive", "Operations"],
  ["Divya Menon", "Operations Executive", "Operations"],
  ["Siddharth Rao", "Data Analyst", "Technology"],
  ["Tanvi Shah", "Marketing Executive", "Marketing"],
  ["Aman Saxena", "Content Specialist", "Marketing"],
  ["Neha Kapoor", "Admin Officer", "Operations"],
  ["Farhan Qureshi", "Quality Inspector", "Operations"],
  ["Lakshmi Krishnan", "Payroll Specialist", "Finance"],
];

export const EMPLOYEES: User[] = employees.map(([name, title, team], i) => ({
  id: `e-${String(i + 1).padStart(2, "0")}`,
  name,
  role: "employee",
  title,
  team,
}));

export const USERS: User[] = [MANAGER, ...EMPLOYEES];

export function findUser(id: string | undefined | null): User | undefined {
  return id ? USERS.find((u) => u.id === id) : undefined;
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
