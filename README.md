# OpsPilot

AI-powered service desk on the MERN stack.

## Status

Built: sign-up and sign-in, three roles (requester, agent, admin), tickets, comments, audit log.
AI triage (needs `GEMINI_API_KEY`) suggests a category and priority, and an agent applies it.
Not built yet: RAG answers, approval-gated actions, admin screen for roles.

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
