"use server";

import { redirect } from "next/navigation";
import { getAuth } from "@/lib/session";
import { setTrackedRepos } from "@/lib/tracked-repos";

export async function saveTrackedRepos(repos: string[]) {
  const auth = await getAuth();
  if (!auth) redirect("/");
  await setTrackedRepos(auth.user.login, repos);
  redirect("/inbox");
}
