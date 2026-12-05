import type { ListDetailsDTO, ListItemDTO, ListSummaryDTO, ListsDTO, StockRating } from '@wolfiehood/shared';

type SqlNumber = number | string;

const SCORE_TO_RATING: Record<number, StockRating> = {
    2: 'STRONGBUY',
    1: 'BUY',
    0: 'HOLD',
    [-1]: 'SELL',
    [-2]: 'STRONGSELL',
};

export interface ListSummaryRow {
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

export interface ListsData {
    lists: ListSummaryRow[];
    totalCount: SqlNumber;
    page: number;
    totalPages: number;
}

export interface ListDetailsRow {
    id: string;
    title: string;
    owner_id: string;
    owner_username: string;
    description: string | null;
    published: boolean;
    likes_count: SqlNumber;
    liked: boolean;
}

export interface ListItemRow {
    symbol: string;
    name: string;
    rating_score: SqlNumber;
    target_price: SqlNumber | null;
    note: string | null;
}

export function toListsDTO(data: ListsData): ListsDTO {
    return {
        lists: data.lists.map(toListSummaryDTO),
        totalCount: toNumber(data.totalCount),
        page: data.page,
        totalPages: data.totalPages,
    };
}

export function toListSummaryDTO(row: ListSummaryRow): ListSummaryDTO {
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

export function toListDetailsDTO(row: ListDetailsRow, itemRows: ListItemRow[]): ListDetailsDTO {
    return {
        id: row.id,
        title: row.title,
        ownerId: row.owner_id,
        ownerUsername: row.owner_username,
        description: row.description,
        published: row.published,
        likesCount: toNumber(row.likes_count),
        liked: row.liked,
        items: itemRows.map(toListItemDTO),
    };
}

export function toListItemDTO(row: ListItemRow): ListItemDTO {
    const score = toNumber(row.rating_score);
    const rating = SCORE_TO_RATING[score];
    if (!rating) throw new Error(`Unexpected stock rating score: ${score}.`);

    return {
        symbol: row.symbol,
        name: row.name,
        rating,
        targetPrice: row.target_price === null ? null : toNumber(row.target_price),
        note: row.note,
    };
}

function toNumber(value: SqlNumber): number {
    const number = Number(value);
    if (!Number.isFinite(number)) {
        throw new Error(`Expected a finite database number; received ${String(value)}.`);
    }
    return number;
}