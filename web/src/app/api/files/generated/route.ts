import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "Generated downloads are disabled", message: "Only original source files are allowed." },
    { status: 410 },
  );
}
