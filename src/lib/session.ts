import "server-only";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";

export type SessionData = {
  accessToken?: string;
  oauthState?: string;
  user?: { login: string; name: string | null; avatarUrl: string };
};

function sessionOptions(): SessionOptions {
  const password = process.env.SESSION_SECRET;
  if (!password || password.length < 32) {
    throw new Error(
      "SESSION_SECRET must be set in .env.local and be at least 32 characters. See README.",
    );
  }
  return {
    password,
    cookieName: "pr_inbox_session",
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
    },
  };
}

export async function getSession() {
  return getIronSession<SessionData>(await cookies(), sessionOptions());
}

/** Returns the signed-in user and token, or null if not signed in. */
export async function getAuth() {
  const session = await getSession();
  if (!session.accessToken || !session.user) return null;
  return { token: session.accessToken, user: session.user };
}
