import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function POST() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = process.env.JDOODLE_CLIENT_ID;
  const clientSecret = process.env.JDOODLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { error: "JDoodle API credentials not configured" },
      { status: 500 }
    );
  }

  try {
    const response = await fetch("https://api.jdoodle.com/v1/auth-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, clientSecret }),
    });

    if (!response.ok) {
      const status = response.status;
      if (status === 429) {
        return NextResponse.json(
          { error: "Daily execution limit reached. Please try again tomorrow." },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: "Failed to get auth token from JDoodle" },
        { status: 502 }
      );
    }

    // JDoodle returns either JSON {"token":"..."} or a plain string
    const responseText = await response.text();
    let token: string;
    try {
      const parsed = JSON.parse(responseText);
      token = parsed.token || responseText;
    } catch {
      token = responseText;
    }
    return NextResponse.json({ token });
  } catch (error) {
    console.error("JDoodle token error:", error);
    return NextResponse.json(
      { error: "Failed to get auth token" },
      { status: 500 }
    );
  }
}
