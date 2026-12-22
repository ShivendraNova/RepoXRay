import { NextRequest, NextResponse } from "next/server";
import { AnalysisError, analyzeRepository } from "@/lib/github";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const repository = request.nextUrl.searchParams.get("repo");
  const ref = request.nextUrl.searchParams.get("ref") ?? undefined;
  if (!repository) {
    return NextResponse.json({ error: "A repository URL is required." }, { status: 400 });
  }

  try {
    const analysis = await analyzeRepository(repository, ref);
    return NextResponse.json(analysis, {
      headers: { "Cache-Control": "private, no-store, max-age=0" },
    });
  } catch (error) {
    if (error instanceof AnalysisError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Repository analysis failed", error);
    return NextResponse.json({ error: "Analysis failed unexpectedly. Please try again." }, { status: 500 });
  }
}
