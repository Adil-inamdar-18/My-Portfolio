
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

type ApiOptions = RequestInit & {
  auth?: boolean;
};

export async function apiRequest<T = unknown>(
  endpoint: string,
  options: ApiOptions = {}
): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error("API URL is not configured.");
  }

  const { auth = false, headers, ...restOptions } = options;

  const isFormData = restOptions.body instanceof FormData;

  const requestHeaders = new Headers(headers);

  if (!isFormData && restOptions.body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
  }

  if (auth && typeof window !== "undefined") {
    const token = localStorage.getItem("adminToken");

    if (token) {
      requestHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...restOptions,
    headers: requestHeaders,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data as T;
}
