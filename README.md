# FlowForge

A visual workflow builder. Design an automation on a drag-and-drop canvas, catch broken paths before release, publish a stable version, then preview how it runs step by step.

![FlowForge editor with a request routing workflow on the canvas](docs/screenshot.png)

## What it does

- **Visual canvas:** connect trigger, action, condition, notification and end nodes, with a typed configuration form for each.
- **Validation before publishing:** flags missing triggers, unreachable nodes, cycles and incomplete true/false branches, and links each problem to its node.
- **Autosave with undo and redo:** edits save after a short pause and retry if a save fails. Undo history holds 50 steps.
- **Draft and published versions:** publishing stores a snapshot, so later edits never change the version that runs.
- **Private workspaces without sign-up:** each visitor gets their own workspace, linked to their browser by a secure cookie. Nobody else can see or change it.
- **Execution preview:** walks the published graph, evaluates conditions and shows a log of each step. It is a simulation and does not call external services.

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · React Flow · TanStack Query · React Hook Form · Zod · Supabase (PostgreSQL) · Tailwind CSS · Vitest · Playwright

## How it is built

| Folder | Responsibility |
| --- | --- |
| `domain/workflow` | Workflow types, validation and execution. No React, database or network code. |
| `lib/workflow` | Autosave, history, API client, and conversion between domain, canvas and storage formats |
| `features/workflow-persistence` | Repository for reading and writing workflows |
| `app/api/workflows` | Route handlers for create, read, update, delete, publish and execute |
| `components/workflow` | Canvas, node forms, validation panel and execution preview |

### Design decisions

- **The saved format is the domain model, not React Flow's state.** The canvas library can change without a data migration. See [decision 003](docs/decisions/003-persistence.md).
- **Server data stays in TanStack Query and the draft stays local.** Typing never waits for the network. See [decision 004](docs/decisions/004-server-state-query.md).
- **Two people saving at once cannot silently overwrite each other.** Every save sends the revision it started from. If the stored revision has moved on, the API answers `409 Conflict`.
- **Workspace checks happen on the server.** Every query is limited to the visitor's workspace, and incoming workflows are validated before they are stored.

## Run it locally

You need Node.js 20.12 or later, pnpm 10 and a Supabase project.

1. Install the packages:

   ```bash
   pnpm install
   ```

2. Run the SQL files in `supabase/migrations` against your Supabase project, in name order.
3. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. Both stay on the server.
4. Start the app and open `http://localhost:3000`:

   ```bash
   pnpm dev
   ```

## Deploy

FlowForge runs on Vercel with a Supabase database. Run the SQL files as above, then import the repository into Vercel and set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` as environment variables before you deploy.

`vercel.json` schedules three small database reads a day through `/api/health`, because Supabase pauses free projects after a week of low activity. This lowers the chance of a pause but does not guarantee it. To stop the checks, delete the `crons` list.

## Tests

```bash
pnpm lint
pnpm typecheck
pnpm test        # unit and component tests (Vitest)
pnpm build
pnpm test:e2e    # browser and accessibility tests (Playwright)
```

GitHub Actions runs all of these on every pull request.

## Known limits

- **There is no sign-in.** A workspace belongs to one browser, so clearing cookies or changing device starts a new one.
- Workflows run only as a preview.
