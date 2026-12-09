import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { octokitFor } from "@/lib/github";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const session = await getSession();
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/?error=${encodeURIComponent(reason)}`, url.origin));

  if (!code || !state || state !== session.oauthState) {
    return fail("Sign-in was interrupted or expired. Please try again.");
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: `${url.origin}/api/auth/callback`,
    }),
  });
  const tokenJson = (await tokenRes.json()) as { access_token?: string; error_description?: string };
  if (!tokenJson.access_token) {
    return fail(tokenJson.error_description ?? "GitHub did not return an access token.");
  }

  const { data: me } = await octokitFor(tokenJson.access_token).users.getAuthenticated();
  session.accessToken = tokenJson.access_token;
  session.user = { login: me.login, name: me.name, avatarUrl: me.avatar_url };
  session.oauthState = undefined;
  await session.save();

  return NextResponse.redirect(new URL("/settings/repos", url.origin));
}
