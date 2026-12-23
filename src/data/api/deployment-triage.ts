import type { DeploymentTriage } from "@/domain/types";

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5301").replace(
  /\/$/,
  "",
);

/** The web app has no login screen yet. It reads the API token from this key when present. */
export const ACCESS_TOKEN_STORAGE_KEY = "releaseforge.accessToken";

function authHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};

  const token = window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function failureMessage(status: number): string {
  if (status === 401 || status === 403)
    return "Sign in to the API to use the failure triage.";
  if (status === 400) return "Only a failed deployment can be explained.";

  return `The triage request failed (${status}).`;
}

export const deploymentTriageApi = {
  async start(deploymentId: string): Promise<{ id: string }> {
    const response = await fetch(
      `${API_BASE_URL}/api/deployments/${deploymentId}/triage`,
      {
        method: "POST",
        headers: authHeaders(),
      },
    );

    if (!response.ok) throw new Error(failureMessage(response.status));

    return (await response.json()) as { id: string };
  },

  async get(deploymentId: string): Promise<DeploymentTriage | null> {
    const response = await fetch(
      `${API_BASE_URL}/api/deployments/${deploymentId}/triage`,
      { headers: authHeaders() },
    );

    if (response.status === 404) return null;
    if (!response.ok) throw new Error(failureMessage(response.status));

    return (await response.json()) as DeploymentTriage;
  },
};
