# OpsPilot

AI-powered service desk on the MERN stack.

## Status

Built: sign-up and sign-in, three roles (requester, agent, admin), tickets, comments, audit log.
AI triage (needs `GEMINI_API_KEY`) suggests a category and priority, and an agent applies it.
RAG replies: staff add help articles, and AI drafts a reply from the closest ones for an agent to edit.
Similarity is computed in the API, which suits a small knowledge base.
Approval-gated actions: AI proposes priority, status or assignee changes, which apply only after a person approves.
Resolving a ticket needs a 6-digit code that only the requester sees. Admins can override, which is logged.
Employee directory: department, designation and manager, edited by admins.
Leave: employees apply, managers (set in the Directory) approve or reject, and yearly balances are tracked. Admins approve for people without a manager.
Team: managers see their direct reports, approve their leave and assign tasks. Everyone has a My work page. An employee marks a task as done, and the manager approves it or sends it back with a note.
Roles: requester, IT support member (agent), IT support manager and admin. Only the IT support manager assigns tickets, and only to IT support members. Admins manage roles.
Dashboards: an employee view for everyone, a team view for managers, and an IT desk view for IT staff.
Admin screen: admins change roles and see recent role changes.
Not built yet: deployment.

The backend API test (roles, ticket visibility, audit trail) passes.

## Run it

Needs Node 20.19+ and MongoDB (local or Atlas).

```bash
cd server
npm install
cp .env.example .env   # set JWT_SECRET, MONGODB_URI, SEED_PASSWORD
npm run seed           # demo data; clears the target database
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

Tests: `cd server && npm test`

Demo accounts (password is your SEED_PASSWORD): admin@opspilot.test, agent@opspilot.test, priya@opspilot.test, rohan@opspilot.test
