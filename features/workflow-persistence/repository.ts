import type { Workflow } from "@/domain";
import { fromPersistence, parseWorkflowInput, publishedFromPersistence, toPersistence, type PersistedWorkflowDto } from "@/lib/workflow/persistence-transforms";
import { supabaseRequest } from "@/lib/supabase/server";

export class WorkflowNotFoundError extends Error { constructor(id: string) { super(`Workflow ${id} was not found.`); this.name = "WorkflowNotFoundError"; } }
export class WorkflowRevisionConflictError extends Error { constructor() { super("Workflow has changed since it was loaded."); this.name = "WorkflowRevisionConflictError"; } }
export class WorkflowPersistenceError extends Error { constructor(message: string) { super(message); this.name = "WorkflowPersistenceError"; } }
export class WorkflowNotPublishedError extends Error { constructor() { super("Workflow has no published version."); this.name = "WorkflowNotPublishedError"; } }

export interface WorkflowRepository {
  list(): Promise<Workflow[]>;
  create(workflow: Workflow): Promise<Workflow>;
  get(id: string): Promise<Workflow>;
  update(workflow: Workflow, expectedRevision: number): Promise<Workflow>;
  publish(workflow: Workflow, expectedRevision: number): Promise<Workflow>;
  getPublished(id: string): Promise<Workflow>;
  delete(id: string): Promise<void>;
}

function toError(error: string): WorkflowPersistenceError { return new WorkflowPersistenceError(`Workflow persistence failed: ${error}`); }
function mapResult(result: { data: PersistedWorkflowDto[] | null; error: string | null }): Workflow {
  if (result.error) throw toError(result.error);
  const persisted = result.data?.[0];
  if (!persisted) throw toError("Storage returned no workflow.");
  try { return fromPersistence(persisted); } catch (error) { throw toError(error instanceof Error ? error.message : "Invalid persisted workflow."); }
}

/** Every query is limited to one workspace, so a visitor can never read or change another visitor's workflows. */
export function workflowRepositoryFor(workspaceId: string): WorkflowRepository {
  const inWorkspace = `workspace_id=eq.${encodeURIComponent(workspaceId)}`;
  return {
    async list() {
      const result = await supabaseRequest<PersistedWorkflowDto[]>(`workflows?${inWorkspace}&select=*&order=updated_at.desc`);
      if (result.error) throw toError(result.error);
      try { return (result.data ?? []).map(fromPersistence); } catch (error) { throw toError(error instanceof Error ? error.message : "Invalid persisted workflow."); }
    },
    async create(input) { const workflow = parseWorkflowInput(input); return mapResult(await supabaseRequest<PersistedWorkflowDto[]>("workflows", { method: "POST", body: JSON.stringify({ ...toPersistence(workflow), workspace_id: workspaceId }) })); },
    async get(id) {
      const result = await supabaseRequest<PersistedWorkflowDto[]>(`workflows?${inWorkspace}&id=eq.${encodeURIComponent(id)}&select=*`);
      if (result.error) throw toError(result.error);
      const persisted = result.data?.[0];
      if (!persisted) throw new WorkflowNotFoundError(id);
      try { return fromPersistence(persisted); } catch (error) { throw toError(error instanceof Error ? error.message : "Invalid persisted workflow."); }
    },
    async update(input, expectedRevision) {
      const workflow = parseWorkflowInput(input);
      const draft = { ...workflow, status: "draft" as const };
      const result = await supabaseRequest<PersistedWorkflowDto[]>(`workflows?${inWorkspace}&id=eq.${encodeURIComponent(workflow.id)}&revision=eq.${expectedRevision}`, { method: "PATCH", body: JSON.stringify({ ...toPersistence(draft), revision: expectedRevision + 1, status: "draft" }) });
      if (result.error) throw toError(result.error);
      if (!result.data?.[0]) throw new WorkflowRevisionConflictError();
      try { return fromPersistence(result.data[0]); } catch (error) { throw toError(error instanceof Error ? error.message : "Invalid persisted workflow."); }
    },
    async publish(input, expectedRevision) {
      const workflow = parseWorkflowInput(input);
      const publishedAt = workflow.publishedAt ?? new Date().toISOString();
      const result = await supabaseRequest<PersistedWorkflowDto[]>(`workflows?${inWorkspace}&id=eq.${encodeURIComponent(workflow.id)}&revision=eq.${expectedRevision}`, {
        method: "PATCH",
        body: JSON.stringify({ ...toPersistence(workflow), status: "published", published_at: publishedAt, published_revision: expectedRevision, published_graph: structuredClone({ nodes: workflow.nodes, edges: workflow.edges }) }),
      });
      if (result.error) throw toError(result.error);
      if (!result.data?.[0]) throw new WorkflowRevisionConflictError();
      try { return fromPersistence(result.data[0]); } catch (error) { throw toError(error instanceof Error ? error.message : "Invalid persisted workflow."); }
    },
    async getPublished(id) {
      const result = await supabaseRequest<PersistedWorkflowDto[]>(`workflows?${inWorkspace}&id=eq.${encodeURIComponent(id)}&select=*`);
      if (result.error) throw toError(result.error);
      if (!result.data?.[0]) throw new WorkflowNotFoundError(id);
      try { return publishedFromPersistence(result.data[0]); } catch { throw new WorkflowNotPublishedError(); }
    },
    async delete(id) {
      const result = await supabaseRequest<unknown[]>(`workflows?${inWorkspace}&id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
      if (result.error) throw toError(result.error);
    },
  };
}
