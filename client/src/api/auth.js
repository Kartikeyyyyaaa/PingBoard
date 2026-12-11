import { api } from "./client";

export async function register(credentials) {
  const { data } = await api.post("/auth/register", credentials);
  return data;
}

export async function login(credentials) {
  const { data } = await api.post("/auth/login", credentials);
  return data;
}

export async function getMe() {
  const { data } = await api.get("/auth/me");
  return data.user;
}
