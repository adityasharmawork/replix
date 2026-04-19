


import { auth } from "@clerk/nextjs/server";
import { NextRequest, NextResponse } from 'next/server';
import { getRoomData } from '../../../../events/mindmaze/utils/roomData';
import { JDOODLE_LANG_MAP } from '@/lib/jdoodle/constants';

interface SubmissionRequest {
  code: string;
  language: string;
  stdin?: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> }
) {
  try {
    const { userId } = await auth();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { roomId } = await params;

    const roomData = getRoomData(roomId);

    if (!roomData) {
      return NextResponse.json(
        { error: 'Room not found' },
        { status: 404 }
      );
    }

    const body: SubmissionRequest = await request.json();
    const { code, language } = body;

    const clientId = process.env.JDOODLE_CLIENT_ID;
    const clientSecret = process.env.JDOODLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      return NextResponse.json(
        { error: 'Code execution service not configured' },
        { status: 500 }
      );
    }

    // Validate language is supported
    if (!JDOODLE_LANG_MAP[language]) {
      return NextResponse.json(
        { error: 'Unsupported language' },
        { status: 400 }
      );
    }

    const jdoodleRuntime = JDOODLE_LANG_MAP[language];

    // Call JDoodle REST API
    const jdoodleResponse = await fetch('https://api.jdoodle.com/v1/execute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId,
        clientSecret,
        script: code,
        language: jdoodleRuntime.language,
        versionIndex: jdoodleRuntime.versionIndex,
        stdin: roomData.testInput || '',
      }),
    });

    if (!jdoodleResponse.ok) {
      if (jdoodleResponse.status === 429) {
        return NextResponse.json(
          { error: 'Daily execution limit reached. Please try again tomorrow.' },
          { status: 429 }
        );
      }
      throw new Error('JDoodle API request failed');
    }

    const jdoodleResult = await jdoodleResponse.json();

    // JDoodle REST: statusCode 200 = success, non-200 = error
    // Errors (compilation/runtime) appear in the output field
    if (jdoodleResult.statusCode !== 200) {
      return NextResponse.json({
        success: false,
        error: jdoodleResult.output || 'Execution error',
        stdout: '',
        verdict: 'Runtime Error'
      });
    }

    // Compare output with expected output
    const userOutput = (jdoodleResult.output || '').trim();
    const expectedOutput = roomData.expectedOutput.trim();

    const isCorrect = userOutput === expectedOutput;

    return NextResponse.json({
      success: true,
      verdict: isCorrect ? 'Accepted' : 'Wrong Answer',
      userOutput,
      expectedOutput,
      executionTime: jdoodleResult.cpuTime || 0,
      isCorrect,
      testsPassed: isCorrect ? 'All' : '0/' + roomData.testInput.split('\n').filter((line: string) => line.trim()).length
    });

  } catch (error) {
    console.error('Submission error:', error);
    return NextResponse.json(
      { error: 'Submission processing failed' },
      { status: 500 }
    );
  }
}