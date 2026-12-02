
import { apiRequest } from "./api";

interface Admin {
  _id: string;
  name: string;
  email: string;
  role: string;
}

interface LoginResponse {
  success: boolean;
  message: string;
  token: string;
  admin: Admin;
}

interface ProfileResponse {
  success: boolean;
  admin: Admin;
}

export async function loginAdmin(
  email: string,
  password: string
): Promise<LoginResponse> {
  const response = await apiRequest<LoginResponse>("/admin/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  if (!response.token) {
    throw new Error("Authentication token was not received.");
  }

  localStorage.setItem("adminToken", response.token);

  return response;
}

export async function getAdminProfile(): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>("/admin/me", {
    method: "GET",
    auth: true,
  });
}

export function logoutAdmin(): void {
  localStorage.removeItem("adminToken");
}

export function isAdminLoggedIn(): boolean {
  return Boolean(localStorage.getItem("adminToken"));
}

