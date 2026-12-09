import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return new NextResponse(
      "GITHUB_CLIENT_ID is not set. Copy .env.local.example to .env.local and fill it in (see README).",
      { status: 500 },
    );
  }

  const session = await getSession();
  const state = randomBytes(16).toString("hex");
  session.oauthState = state;
  await session.save();

  const origin = new URL(request.url).origin;
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", `${origin}/api/auth/callback`);
  url.searchParams.set("scope", "repo read:org read:user");
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");
  return NextResponse.redirect(url);
}
