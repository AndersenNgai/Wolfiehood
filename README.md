# Wolfiehood

Robinhood clone for a class final project. Users can:
- Access market overview and index summaries.
- Find and search for stocks, with breakdown by index, sector, stock/ETF, etc.
- Buy and sell stocks with simulated money and view their (simulated) portfolio.
- View and create lists with their opinions about stocks.
- Comment on stocks and lists.
- View trending stocks (i.e. the stocks with the best overall opinions among all users).
- View the top performing (public) investors.

## Setup

You will need to add keys and run scripts before you are able to start the application.

### Keys to Get

- Download and install PostgreSQL 16 or later. Remember your password.
- Now you will create the database. Open PGAdmin, expand **Servers**, and enter your Postgres password when it asks. Then right click **Databases**, choose **Create** -> **Database...**, name it **wolfiehood**, and in the **Definition** tab make sure the encoding is UTF8. Note: Doing `CREATE DATABASE wolfiehood ENCODING 'UTF8';` in psql does the same.
- Clone this repository.
- Create `.env`, which is a copy of `.env.example` (inside `server/`). Keep it in the same directory.
- Inside `.env`, in `DATABASE_URL`, replace the last `postgres` in `postgres://postgres:postgres@localhost:5432/wolfiehood` with your own postgres password.
- Inside `.env`, give `JWT_SECRET` a long random value, which you can make by doing `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. All user login tokens use this value.
- Inside `env`, give `MASSIVE_API_KEY` your MASSIVE key, which you can create by going to https://massive.com and creating an account. You will need it for importing stock prices.
- Inside `env`, give `SEC_CONTACT_EMAIL` an email address. You will need it for importing the stock fundamentals.

### Scripts to Execute

Now we need to import real market data and generate pseudorandom data.
- In the terminal, run `npm run import:universe`. This loads the stocks that we will be using, and can be run multiple times.
- Then run `npm run import:prices`. This loads all daily stock prices since December 7, 2025 (a year before the project is due). **This will take over an hour**. Note that this requires your `MASSIVE_API_KEY`.
- Then run `npm run import:fundamentals`. You can run it before the prices, but you must import the universe first. Note that this requires your `SEC_CONTACT_EMAIL`.
- Then run `npm run seed:generate` to create sample data. You may add an optional flag `--seed=N` because the data is pseudorandom based on `N`. If you have already created sample data, you can reset it using `npm run seed:reset` (again with optional seed).

## Running and Testing

To start the application, do `npm start` or `npm run dev`.<br>
<br>
To run clientside test cases: `npm run test:client`.<br>
To run serverside test cases: `npm run test:server`.<br>
To run end-to-end test cases: `npm run test:e2e`.
- Note: Running e2e tests first requires you to have Playwright installed, which you can do: `npx playwright install`.