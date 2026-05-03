import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/lib/db";
import Violation from "@/models/Violation";

export async function GET() {
  try {
    await connectDB();
    const violations = await Violation.find().sort({ violation_code: 1 });

    return NextResponse.json(
      {
        success: true,
        violations,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
