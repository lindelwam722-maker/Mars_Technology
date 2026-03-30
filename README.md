# Mars Technology Link (Pty) - MERN Starter

This is a MERN starter with a professional multi-page marketing site, a lead-capture API, and an admin dashboard.

## Structure
- client: React + Vite frontend
- server: Express + MongoDB backend

## Local setup
1. Install dependencies in root, client, and server.
2. Copy `server/.env.example` to `server/.env` and set `MONGO_URI` if you want persistence.
3. Optional: copy `client/.env.example` to `client/.env` and set `VITE_API_URL` if the API is on a different domain.
4. Run `npm run dev` from the root.

## Production notes
- Build the client with `npm run build`.
- Serve the client from a CDN or static host.
- Host the server on a Node.js host and set `MONGO_URI` and `CORS_ORIGIN`.
- If the frontend and backend share a domain, `CORS_ORIGIN` can be omitted.

## Contact form
The form posts to `POST /api/contact`. If MongoDB is not configured, the server will still accept the request and log it.

## Admin dashboard
- Login at `/admin` using `ADMIN_EMAIL` and `ADMIN_PASSWORD` or `ADMIN_PASSWORD_HASH`.
- View leads from `GET /api/admin/leads` (protected).
- Publish projects via `POST /api/projects` (protected).

## Multiple admins
- Create the first admin using `POST /api/admin/bootstrap` with `BOOTSTRAP_TOKEN`.
- Create additional admins from the dashboard.

## Image uploads
- Project images are stored in `server/uploads` and served from `/uploads/...`.
- For production, use object storage (S3, Cloudinary) and set `imageUrl` instead.
