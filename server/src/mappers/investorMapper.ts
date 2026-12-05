import type { HoldingDTO, InvestorProfileDTO, InvestorSummaryDTO, InvestorsDTO, ListSummaryDTO } from '@wolfiehood/shared';

type SqlNumber = number | string;

export interface InvestorSummaryRow {
    id: string;
    username: string;
    avatar_updated_at: Date | string | null;
    total_return_percent: SqlNumber | null;
    published_lists_count: SqlNumber;
}

export interface InvestorProfileRow extends Omit<InvestorSummaryRow, 'published_lists_count'> {
    share_portfolio: boolean;
}

export interface InvestorHoldingRow {
    symbol: string;
    shares: SqlNumber;
    average_cost: SqlNumber;
    price: SqlNumber | null;
    day_change_percent: SqlNumber | null;
    value: SqlNumber | null;
    gain_percent: SqlNumber | null;
}

export interface InvestorListRow {
    id: string;
    title: string;
    owner_id: string;
    owner_username: string;
    description: string | null;
    published: boolean;
    preview_symbols: string[];
    stocks_count: SqlNumber;
    likes_count: SqlNumber;
    comments_count: SqlNumber;
    updated_at: string;
}

export function toInvestorsDTO(data: { investors: InvestorSummaryRow[]; totalCount: SqlNumber; page: number; totalPages: number }): InvestorsDTO {
    return {
        investors: data.investors.map(toInvestorSummaryDTO),
        totalCount: toNumber(data.totalCount),
        page: data.page,
        totalPages: data.totalPages,
    };
}

export function toInvestorSummaryDTO(row: InvestorSummaryRow): InvestorSummaryDTO {
    return {
        id: row.id,
        username: row.username,
        avatarUrl: avatarUrl(row.id, row.avatar_updated_at),
        totalReturnPercent: nullablePercent(row.total_return_percent),
        publishedListsCount: toNumber(row.published_lists_count),
    };
}

export function toInvestorProfileDTO(
    row: InvestorProfileRow,
    holdings: InvestorHoldingRow[],
    publishedLists: InvestorListRow[],
): InvestorProfileDTO {
    return {
        id: row.id,
        username: row.username,
        avatarUrl: avatarUrl(row.id, row.avatar_updated_at),
        isSharingPortfolio: row.share_portfolio,
        totalReturnPercent: row.share_portfolio ? nullablePercent(row.total_return_percent) : null,
        holdings: row.share_portfolio ? holdings.map(toHoldingDTO) : null,
        publishedLists: publishedLists.map(toListSummaryDTO),
    };
}

function toHoldingDTO(row: InvestorHoldingRow): HoldingDTO {
    return {
        symbol: row.symbol,
        shares: toNumber(row.shares),
        avgCost: toNumber(row.average_cost),
        price: nullableNumber(row.price),
        dayChangePercent: nullableNumber(row.day_change_percent),
        value: nullableNumber(row.value),
        gainPercent: nullableNumber(row.gain_percent),
    };
}

function toListSummaryDTO(row: InvestorListRow): ListSummaryDTO {
    return {
        id: row.id,
        title: row.title,
        ownerId: row.owner_id,
        ownerUsername: row.owner_username,
        description: row.description,
        published: row.published,
        previewSymbols: row.preview_symbols,
        stocksCount: toNumber(row.stocks_count),
        likesCount: toNumber(row.likes_count),
        commentsCount: toNumber(row.comments_count),
        updatedAt: row.updated_at,
    };
}

function avatarUrl(id: string, updatedAt: Date | string | null): string | null {
    if (updatedAt === null) return null;
    const timestamp = updatedAt instanceof Date ? updatedAt.getTime() : new Date(updatedAt).getTime();
    if (!Number.isFinite(timestamp)) throw new Error('Expected a valid avatar update timestamp.');
    return `/api/users/${id}/avatar?v=${timestamp}`;
}

function nullableNumber(value: SqlNumber | null): number | null {
    return value === null ? null : toNumber(value);
}

function nullablePercent(value: SqlNumber | null): number | null {
    if (value === null) return null;
    return Math.round(toNumber(value) * 100) / 100;
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number)) throw new Error(`Expected a finite database number; received ${String(value)}.`);
    return number;
}