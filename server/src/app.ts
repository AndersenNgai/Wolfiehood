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
 *      - Some (like user) always require authentication
 *      - Some (like list) require authentication for certain HTTP methods (specifically non-GET)
 *   notFound         reached only if nothing above answered
 *   errorHandler     reached whenever anything above passed on an error
 */
import express from 'express';
import cookieParser from 'cookie-parser';
import authRoutes from './routes/authenticationRoutes';
// import userRoutes from './routes/userRoutes';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler, notFound } from './middleware/errorHandlers';
import { authenticate } from './middleware/checkLogin';

export function createApp({ logRequests = true } = {}) {
    const app = express();

    if (logRequests) app.use(requestLogger);
    app.use(express.json());
    app.use(cookieParser());

    app.use('/api/auth', authRoutes);
    
    // app.use('/api', authenticate); // WE WILL NOT USE THIS
    // app.use('/api/users', userRoutes);
    // app.use('/api/lists', listRoutes);

    app.use(notFound);
    app.use(errorHandler);

    return app;
}
