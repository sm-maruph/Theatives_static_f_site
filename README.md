# Theatives Finance Web App v3

React finance dashboard backed by the Supabase finance API.

## Project-connected workflow
1. Create a project in **Projects** with its agreed fee and status.
2. When creating an invoice, select that project.
3. When the client actually pays, add an **Income** transaction and select the same project.
4. When paying a freelancer, marketer, software/project cost, or other project expense, add an **Expense** transaction and select the project.
5. Open **Projects → View** to see agreed fee, invoiced value, received cash, accounts receivable, total project expenses and profit.
6. Once the project is marked **Completed**, fully invoiced, and fully paid, its profit is labelled **Final Project Profit**.

Invoice receivables for linked projects are automatically updated from project-linked income transactions, allocated to the oldest invoice first. The invoice manual-paid field remains as a fallback for older/unlinked records.

## Running the combined site

See the [workspace README](../README.md) for the landing page, admin login, and build commands.

## Important
Finance records are stored in Supabase. Use the sidebar backup controls to export or import records.

## Deploy the frontend and backend from separate repositories

On the frontend Render Web Service, choose Node, leave Root Directory blank if your repository starts at this folder, use `npm ci --include=dev && npm run build` for Build Command and `npm start` for Start Command.

Set `BACKEND_URL` to the backend's HTTPS Render service URL without a path. Set `BACKEND_PROXY_KEY` to the same randomly generated secret configured on the backend. Keep these settings in Render's environment variables. Test `/admin` on the frontend service URL before assigning the custom domain.

For local development against the hosted backend, copy `.env.example` to `.env` in this folder and fill in both variables. Leave both blank to run the local backend. Restart the frontend after changing the file. Use Render's Environment tab for deployed values.

## Deploy as a Render Static Site

- Select the frontend repository. Leave Root Directory blank if the repository starts in this folder.
- Build Command: `npm ci --include=dev && npm run build:static`
- Publish Directory: `static-dist`
- Set `PUBLIC_API_URL=https://api.theatives.com` in the static site's Render environment. This is a public URL. Rebuild whenever it changes.
- Use `https://theatives.com` for the static site and `https://api.theatives.com` for the Node service. The admin session uses an HTTP-only cookie, so use the two custom domains for browser sign-in.
- Remove any catch-all redirect to `/index.html`. If needed, add a rewrite from `/admin` to `/admin/index.html`.

The static build includes the original landing page at `/` and the sign-in and React finance interfaces at `/admin`. The backend handles authentication and data. For local full-stack development, continue to use `npm run dev`.
