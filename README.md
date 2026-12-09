# Tasker

A Kanban task board built with React, TypeScript and Supabase, set up as the staff board for a (fictional) soccer club in the middle of its season. Every visitor gets an anonymous guest account, and Row Level Security keeps each guest's tasks private.

**Live demo:** _add your Vercel URL here_

## Features

**Board**
- Four columns: To Do, In Progress, In Review, Done
- Drag cards between columns or reorder them within a column (mouse, touch and keyboard)
- Order is saved, so cards stay where you put them after a refresh
- Group the board into swimlanes by assignee or priority. Dragging a card into another lane reassigns it or changes its priority.
- Quick add at the bottom of every column, plus a full create dialog (press `C`)

**Tasks**
- Title, description, priority (low / normal / high), due date
- Detail panel with inline editing, comments, and a history of every change
- Due date badges: red when overdue, amber when due today or within 2 days

**Team and labels**
- Add team members with a name and color, and assign one or more of them to a task
- Create custom labels and put as many as you want on a task

**Finding things**
- Search by title or key (`/` jumps to the search box)
- Filter by priority, assignee, label, or due state (overdue, due soon, no date)
- Click an avatar in the toolbar to show only that person's tasks

**Matchday**
- Next-match bar with a live countdown, home/away, prep progress (how many tasks linked to that match are done) and how many players are unavailable
- Fixtures list; any task can be linked to a match, and the board can be filtered by match
- Squad availability view: every player is Available, Doubtful, Injured or Suspended, with a note and expected return date

**Working fast**
- `Cmd/Ctrl + K` command menu: search any task by title or key, switch views, open dialogs, export, change theme
- Every card has a ⋯ menu to open it, move it to another column, or delete it
- Undo for moves and deletes, right in the toast. Deletes wait 6 seconds before they reach the database, so Undo is instant and loses nothing (comments and history included)
- Export the current (filtered) tasks to CSV

**Live sync**
- Supabase Realtime pushes every change, so two tabs or two devices on the same guest board stay in step without a refresh. A small "Live" badge shows the connection

**Sample data**
- An empty board offers **Load sample season**: 16 tasks, 6 staff, 8 labels, 3 fixtures and a 16-player squad for a club's coaching staff mid-season (match prep, training, medical, scouting, media, travel, kit). It goes through the normal API, so RLS still applies.

**Views**
- Board, sortable List, and Summary (totals, completion, overdue count, status and priority breakdowns, workload per person, recent activity)
- Light and dark themes, responsive down to phone width

## Tech

| Part | Choice |
|---|---|
| UI | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 with CSS variables for theming |
| Drag and drop | dnd-kit |
| Backend | Supabase (Postgres, anonymous auth, RLS) |
| Icons / font | lucide-react, Inter |
| Hosting | Vercel |

There's no separate API server. The frontend talks to Supabase directly with the public anon key, and the database enforces who can see what.

## Run it locally

You need Node 20 or newer and a free Supabase project.

1. **Create the database.** In Supabase, open the SQL Editor, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and run it. It's safe to run more than once.
2. **Turn on guest accounts.** Go to Authentication → Sign In / Providers and enable **Allow anonymous sign-ins**.
3. **Add your keys.**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Project Settings → API. Use the anon key, never the service role key.
4. **Start it.**
   ```bash
   npm install
   npm run dev
   ```
   Open http://localhost:5173.

Other scripts: `npm test` (unit tests), `npm run typecheck`, `npm run lint`, `npm run build`.

## Tests and CI

Unit tests (Vitest) cover the logic that's easy to get subtly wrong: card ordering between neighbours, due-date states, the filter rules (AND across groups, OR inside a group), match countdowns, and CSV escaping (including formula injection). GitHub Actions runs type check, lint, tests and a production build on every push to `main` (`.github/workflows/ci.yml`).

## Database

Nine tables, all with RLS turned on:

- `tasks`: the cards. `number` gives each guest readable keys (RFC-1, RFC-2, ...), and `position` stores the order inside a column.
- `team_members` and `labels`: per-guest lists
- `task_assignees` and `task_labels`: link tables, so a task can have several of each
- `comments`
- `activity_log`: written only by database triggers
- `matches` (fixtures) and `players` (squad availability). `tasks.match_id` links a task to a match; the task policy checks that the match belongs to the same guest.

Each table's policy allows a row only when `user_id = auth.uid()`. The link tables also check that both the task and the member or label belong to the same guest, so nobody can attach their data to someone else's task. `user_id` defaults to `auth.uid()`, so the browser never sends it.

The activity log comes from Postgres triggers, not from the frontend. That means it can't be faked from the browser, and it still records changes made some other way.

## Project layout

```
src/
  lib/          supabase client, typed data access (api.ts), types, helpers
  state/        board data + optimistic updates, UI state, toasts
  components/   Board (drag and drop), TaskCard, TaskDrawer, Toolbar, dialogs, views, shell
supabase/
  schema.sql    full schema, RLS policies and triggers
```

## Tradeoffs

- **Guest accounts are tied to one browser.** Clearing site data or switching devices starts a new empty board. The fix is to let a guest upgrade to email sign-in, which Supabase supports by linking an identity to the anonymous user.
- **Comments and history show "You".** Every guest is a single person, so there's no author to show yet. With real accounts these would show the commenter's name.
- **Team members are just names.** They can't sign in themselves. Real teams would need invites and a shared workspace table, and the RLS policies would change from "my rows" to "rows in a workspace I belong to".
- **Live sync refetches instead of patching.** Any change refetches the board (debounced, and held back while the tab's own writes are in flight). That's simple and always correct at this size; a big board would apply each change event directly instead.
- **Undo for deletes is client-side.** The delete is held for 6 seconds and sent when the tab closes. A server-side soft delete (`deleted_at`) would also survive a crash, at the cost of filtering it everywhere.
- **Ordering uses fractional positions.** Each drop picks a number halfway between its neighbours. That's cheap and only writes one row per move, but after thousands of moves in the same spot the gaps get tiny. A background renumbering job would fix that.
