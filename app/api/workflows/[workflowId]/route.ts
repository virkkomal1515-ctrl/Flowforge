import { NextResponse } from "next/server";
import { workflowRepositoryFor, WorkflowNotFoundError, WorkflowRevisionConflictError } from "@/features/workflow-persistence/repository";
import { InvalidWorkflowError } from "@/lib/workflow/persistence-transforms";
import { getWorkspaceId } from "@/lib/workspace";
import type { Workflow } from "@/domain";

interface RouteContext { params: Promise<{ workflowId: string }> }

export async function GET(_: Request, { params }: RouteContext) {
  const { workflowId } = await params;
  try { return NextResponse.json(await workflowRepositoryFor(await getWorkspaceId()).get(workflowId)); }
  catch (error) {
    if (error instanceof WorkflowNotFoundError) return NextResponse.json({ error: { code: "NOT_FOUND", message: error.message } }, { status: 404 });
    return NextResponse.json({ error: { code: "PERSISTENCE_ERROR", message: "Unable to load workflow." } }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { workflowId } = await params;
  try {
    const body = await request.json() as { workflow?: unknown; expectedRevision?: unknown };
    if (typeof body.expectedRevision !== "number" || !Number.isInteger(body.expectedRevision) || body.expectedRevision < 0) return NextResponse.json({ error: { code: "INVALID_REVISION", message: "A non-negative integer expectedRevision is required." } }, { status: 400 });
    const workflow = body.workflow as Workflow;
    if (!workflow || typeof workflow !== "object" || workflow.id !== workflowId) return NextResponse.json({ error: { code: "WORKFLOW_ID_MISMATCH", message: "Workflow id does not match the route." } }, { status: 400 });
    return NextResponse.json(await workflowRepositoryFor(await getWorkspaceId()).update(workflow, body.expectedRevision));
  } catch (error) {
    if (error instanceof WorkflowRevisionConflictError) return NextResponse.json({ error: { code: "REVISION_CONFLICT", message: error.message } }, { status: 409 });
    if (error instanceof InvalidWorkflowError) return NextResponse.json({ error: { code: "INVALID_WORKFLOW", message: error.message } }, { status: 400 });
    if (error instanceof SyntaxError) return NextResponse.json({ error: { code: "INVALID_JSON", message: "Request body is invalid JSON." } }, { status: 400 });
    return NextResponse.json({ error: { code: "PERSISTENCE_ERROR", message: "Unable to save workflow." } }, { status: 500 });
  }
}

export async function DELETE(_: Request, { params }: RouteContext) {
  const { workflowId } = await params;
  try { await workflowRepositoryFor(await getWorkspaceId()).delete(workflowId); return new NextResponse(null, { status: 204 }); }
  catch { return NextResponse.json({ error: { code: "PERSISTENCE_ERROR", message: "Unable to delete workflow." } }, { status: 500 }); }
}
