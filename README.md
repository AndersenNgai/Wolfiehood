# Wolfiehood

Robinhood clone for CSE 316 final project.

## Setup

You will need to add keys and run scripts before you are able to start the application.

### Keys to Get

- Download and install PostgreSQL 16 or later. **Remember your password**.
- Create the database the application will use. Open pgAdmin, expand Servers, and enter that postgres password when it asks. Then right click **Databases**, choose **Create** -> **Database...**, name it **wolfiehood**, and on the **Definition** tab make sure the encoding is UTF8. (If you prefer a terminal, `CREATE DATABASE wolfiehood ENCODING 'UTF8';` in psql does the same).
- Clone the remote repo. Do `git clone` and the like, just as in homework 4.
- Create `.env`, which is a copy of `.env.example` (inside `server/`).
- Inside `.env`, in `DATABASE_URL`, replace the last `postgres` in `postgres://postgres:postgres@localhost:5432/wolfiehood` with your own postgres password.
- Inside `.env`, give `JWT_SECRET` a long random value of your own, which `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` will make for you. That secret is the key every login token is signed with. Anyone who knows it can log in as anybody, which is exactly why .env is never committed.
- Go to https://massive.com, create an account, and copy&paste your MASSIVE key into `.env`.
- Put an email (I suggest your Stonybrook email) into `.env` too. You will need it for importing the stock fundamentals.

### Scripts to Execute

Now we need to import real market data and generate pseudorandom data.
- In the terminal, run `npm run import:universe`.
- Then run `npm run import:prices`. This loads daily stock prices since December 7, 2025 (a year before the project is due). **This will take over an hour**. Note that this requires your MASSIVE key.
- Then run `npm run import:fundamentals`. You can run it before the prices, but you must import the universe first. Note that this requires your email.
- Then run `npm run seed:generate` to create sample data. You may add an optional flag `--seed=N` because the data is pseudorandom based on `N`. If you have already created sample data, you can reset it using `npm run seed:reset` (again with optional seed).

## Running and Testing

To start the application, do `npm start` or `npm run dev`.

Run clientside test cases: `npm run test:client`.
Run serverside test cases: `npm run test:server`.
Run end-to-end test cases: `npm run test:e2e`.
- Note: Running e2e tests first requires you to have Playwright installed, which you can do: `npx playwright install`.