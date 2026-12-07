import { describe, expect, it } from 'vitest';
import {
    toInvestorProfileDTO, toInvestorSummaryDTO, toInvestorsDTO,
    type InvestorHoldingRow, type InvestorListRow, type InvestorProfileRow, type InvestorSummaryRow,
} from '../../src/mappers/investorMapper';

const summary: InvestorSummaryRow = {
    id: '20000000-0000-4000-8000-000000000001', username: 'Trader', avatar_updated_at: new Date('2026-12-01T00:00:00Z'),
    total_return_percent: '12.5', published_lists_count: '3',
};
const profile: InvestorProfileRow = { ...summary, share_portfolio: true };
const holding: InvestorHoldingRow = {
    symbol: 'AAA', shares: '2', average_cost: '10.5', price: '12', day_change_percent: null, value: '24', gain_percent: '14.2857',
};
const publishedList: InvestorListRow = {
    id: '30000000-0000-4000-8000-000000000001', title: 'Ideas', owner_id: summary.id, owner_username: 'Trader',
    description: null, published: true, preview_symbols: ['AAA'], stocks_count: '1', likes_count: '2', comments_count: '1',
    updated_at: '2026-12-01T00:00:00.000Z',
};

describe('investorMapper', () => {
    it('maps paginated investor summaries and avatar URLs', () => {
        expect(toInvestorsDTO({ investors: [summary], totalCount: '1', page: 1, totalPages: 1 })).toMatchObject({
            investors: [{ id: summary.id, username: 'Trader', avatarUrl: `/api/users/${summary.id}/avatar?v=${new Date('2026-12-01T00:00:00Z').getTime()}`, totalReturnPercent: 12.5, publishedListsCount: 3 }],
            totalCount: 1, page: 1, totalPages: 1,
        });
        expect(toInvestorSummaryDTO({ ...summary, avatar_updated_at: null }).avatarUrl).toBeNull();
    });

    it('returns holdings and published lists for a shared portfolio', () => {
        expect(toInvestorProfileDTO(profile, [holding], [publishedList])).toMatchObject({
            id: profile.id, isSharingPortfolio: true, totalReturnPercent: 12.5,
            holdings: [{ symbol: 'AAA', shares: 2, avgCost: 10.5, price: 12, value: 24 }],
            publishedLists: [{ id: publishedList.id, title: 'Ideas', stocksCount: 1, likesCount: 2 }],
        });
    });

    it('never returns private holdings or return', () => {
        expect(toInvestorProfileDTO({ ...profile, share_portfolio: false }, [holding], [publishedList])).toMatchObject({
            isSharingPortfolio: false, totalReturnPercent: null, holdings: null, publishedLists: [expect.any(Object)],
        });
    });

    it('rejects invalid numeric database fields', () => {
        expect(() => toInvestorSummaryDTO({ ...summary, published_lists_count: 'NaN' })).toThrow('Expected a finite database number');
    });
});
