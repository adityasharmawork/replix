import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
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
    const { script, language, versionIndex, stdin } = await request.json();

    if (!script || !language || versionIndex === undefined) {
      return NextResponse.json(
        { error: "Missing required fields: script, language, versionIndex" },
        { status: 400 }
      );
    }

    if (typeof script === "string" && script.length > 100_000) {
      return NextResponse.json(
        { error: "Script too large (max 100KB)" },
        { status: 413 }
      );
    }

    if (stdin && typeof stdin === "string" && stdin.length > 50_000) {
      return NextResponse.json(
        { error: "Input too large (max 50KB)" },
        { status: 413 }
      );
    }

    if (isNaN(Number(versionIndex))) {
      return NextResponse.json(
        { error: "Invalid versionIndex" },
        { status: 400 }
      );
    }

    const response = await fetch("https://api.jdoodle.com/v1/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clientId,
        clientSecret,
        script,
        language,
        versionIndex,
        stdin: stdin || "",
      }),
    });

    const data = await response.json();

    if (response.status === 429) {
      return NextResponse.json(
        { error: "Daily execution limit reached. Please try again tomorrow." },
        { status: 429 }
      );
    }

    if (response.status === 401) {
      return NextResponse.json(
        { error: "JDoodle API authentication failed" },
        { status: 502 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("JDoodle execute error:", error);
    return NextResponse.json(
      { error: "Failed to execute code" },
      { status: 500 }
    );
  }
}
