// app.ts

/**
 * This is NOT the entry point to the server. It is server.ts that actually enters.
 * Meanwhile, this file builds the Express application without starting it.
 *
 * CHAIN OF RESPONSIBILITY
 * -----------------------
 * Every request travels down the app.use() calls below, in order. Each link
 * either answers the request or calls next() to hand it on:
 *
 *   requestLogger    notes the request, always passes it on
 *   express.json()   turns a JSON body into req.body, or passes on an error
 *   cookieParser()   turns the Cookie header into req.cookies
 *   A bunch of routes
 *      - Some (like stocks) never require authentication
 *      - User settings require authentication, while public avatar reads do not
 *      - Some (like list) require authentication for certain HTTP methods (specifically non-GET)
 *   notFound         reached only if nothing above answered
 *   errorHandler     reached whenever anything above passed on an error
 */
import express from 'express';
import cookieParser from 'cookie-parser';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler, notFound } from './middleware/errorHandlers';
import { enforceLogin } from './middleware/checkLogin';
import { requireTables } from './middleware/requireTables';

import authenticationRoutes from './routes/authenticationRoutes';
import userRoutes from './routes/userRoutes';
import marketRoutes from './routes/marketRoutes';
import findStocksRoutes from './routes/findStocksRoutes';
import researchStockRoutes from './routes/researchStockRoutes';
import tradeRoutes from './routes/tradeRoutes';
import portfolioRoutes from './routes/portfolioRoutes';
import listRoutes from './routes/listRoutes';
import trendingRoutes from './routes/trendingRoutes';
import commentRoutes from './routes/commentRoutes';
import investorRoutes from './routes/investorRoutes';

export function createApp({ logRequests = true } = {}) {
    const app = express();

    if (logRequests) app.use(requestLogger);
    app.use(express.json());
    app.use(cookieParser());

    app.use('/api/auth', requireTables('users'), authenticationRoutes);
    app.use('/api/users', requireTables('users'), userRoutes);
    app.use('/api/market', requireTables('stocks', 'prices', 'fundamentals'), marketRoutes);
    app.use('/api/stocks', requireTables('stocks', 'prices'), findStocksRoutes);
    app.use('/api/stocks', requireTables('stocks', 'prices', 'fundamentals', 'lists', 'list_items'), researchStockRoutes);
    app.use('/api/portfolio', requireTables('users', 'holdings', 'prices'), enforceLogin, portfolioRoutes);
    app.use('/api/trades', requireTables('users', 'trades'), enforceLogin, tradeRoutes);
    app.use('/api/lists', requireTables('users', 'lists', 'list_items', 'stocks', 'comments', 'list_likes', 'comment_likes'), listRoutes);
    app.use('/api/trending', requireTables('stocks', 'prices', 'lists', 'list_items'), trendingRoutes);
    app.use('/api/comments', requireTables('users', 'stocks', 'lists', 'comments', 'comment_likes'), commentRoutes);
    app.use('/api/investors', requireTables('users', 'holdings', 'prices', 'lists', 'list_items', 'list_likes', 'comments'), investorRoutes);

    app.use(notFound);
    app.use(errorHandler);

    return app;
}