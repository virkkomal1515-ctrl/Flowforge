import { NextResponse } from "next/server";
import { workflowRepositoryFor } from "@/features/workflow-persistence/repository";
import type { Workflow } from "@/domain";
import { InvalidWorkflowError } from "@/lib/workflow/persistence-transforms";
import { getWorkspaceId } from "@/lib/workspace";

export async function GET() {
  try {
    return NextResponse.json({ workflows: await workflowRepositoryFor(await getWorkspaceId()).list() });
  } catch {
    return NextResponse.json({ error: { code: "PERSISTENCE_ERROR", message: "Unable to load workflows." } }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const workflow = (await request.json()) as Workflow;
    const created = await workflowRepositoryFor(await getWorkspaceId()).create(workflow);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (error instanceof InvalidWorkflowError) return NextResponse.json({ error: { code: "INVALID_WORKFLOW", message: error.message } }, { status: 400 });
    if (error instanceof SyntaxError) return NextResponse.json({ error: { code: "INVALID_JSON", message: "Request body is invalid JSON." } }, { status: 400 });
    return NextResponse.json({ error: { code: "PERSISTENCE_ERROR", message: "Unable to create workflow." } }, { status: 500 });
  }
}
