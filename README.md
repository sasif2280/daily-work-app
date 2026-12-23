# Daily Work SPA

React single-page app with a Node.js API and PostgreSQL database for a team of up to 20 people.

## Local setup

1. Install PostgreSQL and create a database named `daily_work`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` and `JWT_SECRET`.
3. Run `npm install`.
4. Run `npm run migrate`.
5. Run `npm run seed`.
6. Run `npm run dev`.
7. Open `http://localhost:5173`.

Seed login: `alex@example.com` / `ChangeMe123!`

## Production

Set `DATABASE_URL`, `JWT_SECRET`, `PORT`, `NODE_ENV=production`, and `FRONTEND_URL` on the API host. Build and start the app with:

```sh
npm install
npm run migrate
npm run build
npm start
```

## Railway deployment

1. Push this project to GitHub.
2. Create a Railway project and add PostgreSQL.
3. Deploy the GitHub repository into the same project.
4. Use Railway's `DATABASE_URL` variable reference for `DATABASE_URL`.
5. Set `JWT_SECRET`, `NODE_ENV=production`, `FRONTEND_URL`, and `PORT`.
6. Build and deploy the service.
7. Run migrations once and seed the initial users once.
