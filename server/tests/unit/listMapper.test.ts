import { describe, expect, it } from 'vitest';
import {
    toListDetailsDTO,
    toListItemDTO,
    toListSummaryDTO,
    toListsDTO,
    type ListDetailsRow,
    type ListItemRow,
    type ListSummaryRow,
} from '../../src/mappers/listMapper';

const summary: ListSummaryRow = {
    id: '58cceab0-7953-4a00-88b2-4ea6c251b732',
    title: 'Ideas',
    owner_id: '00000000-0000-4000-8000-000000000001',
    owner_username: 'Investor',
    description: null,
    published: true,
    preview_symbols: ['AAA', 'BBB'],
    stocks_count: '12',
    likes_count: '5',
    comments_count: '3',
    updated_at: '2026-12-05 12:00:00+00',
};

describe('listMapper', () => {
    it('maps list summary database values and pagination metadata', () => {
        expect(toListsDTO({ lists: [summary], totalCount: '26', page: 2, totalPages: 2 })).toEqual({
            lists: [{
                id: summary.id,
                title: 'Ideas',
                ownerId: summary.owner_id,
                ownerUsername: 'Investor',
                description: null,
                published: true,
                previewSymbols: ['AAA', 'BBB'],
                stocksCount: 12,
                likesCount: 5,
                commentsCount: 3,
                updatedAt: summary.updated_at,
            }],
            totalCount: 26,
            page: 2,
            totalPages: 2,
        });
    });

    it('maps list details and each stored rating score', () => {
        const details: ListDetailsRow = {
            id: summary.id,
            title: 'Ideas',
            owner_id: summary.owner_id,
            owner_username: 'Investor',
            description: 'Notes',
            published: true,
            likes_count: '1',
            liked: true,
        };
        const items: ListItemRow[] = [
            { symbol: 'AAA', name: 'Alpha', rating_score: '2', target_price: '25.5', note: 'Strong case' },
            { symbol: 'BBB', name: 'Beta', rating_score: 0, target_price: null, note: null },
            { symbol: 'CCC', name: 'Gamma', rating_score: -2, target_price: '3', note: null },
        ];

        expect(toListDetailsDTO(details, items)).toEqual({
            id: summary.id,
            title: 'Ideas',
            ownerId: summary.owner_id,
            ownerUsername: 'Investor',
            description: 'Notes',
            published: true,
            likesCount: 1,
            liked: true,
            items: [
                { symbol: 'AAA', name: 'Alpha', rating: 'STRONGBUY', targetPrice: 25.5, note: 'Strong case' },
                { symbol: 'BBB', name: 'Beta', rating: 'HOLD', targetPrice: null, note: null },
                { symbol: 'CCC', name: 'Gamma', rating: 'STRONGSELL', targetPrice: 3, note: null },
            ],
        });
    });

    it('maps all rating scores through the single item mapper', () => {
        const values = [
            [2, 'STRONGBUY'], [1, 'BUY'], [0, 'HOLD'], [-1, 'SELL'], [-2, 'STRONGSELL'],
        ] as const;
        for (const [score, rating] of values) {
            expect(toListItemDTO({
                symbol: 'AAA', name: 'Alpha', rating_score: score, target_price: null, note: null,
            }).rating).toBe(rating);
        }
    });

    it('rejects unexpected rating scores and non-finite numeric data', () => {
        expect(() => toListItemDTO({
            symbol: 'AAA', name: 'Alpha', rating_score: 8, target_price: null, note: null,
        })).toThrow('Unexpected stock rating score');
        expect(() => toListSummaryDTO({ ...summary, likes_count: 'NaN' }))
            .toThrow('Expected a finite database number');
    });
});
