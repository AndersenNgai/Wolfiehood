// Use cases 2.28-30

import type { HoldingDTO } from './portfolios';
import type { ListSummaryDTO } from './lists';

/** You get a list of investors */

export interface InvestorsDTO {
  investors: InvestorSummaryDTO[];
  totalCount: number;
  page: number;
  totalPages: number;
}

export interface InvestorSummaryDTO {
  id: number;
  username: string;
  avatarUrl: string | null;
  totalReturnPercent: number | null; // null when isSharingPortfolio is false
  publishedListsCount: number;
}


/** You click on an investor */

export interface InvestorProfileDTO {
  id: number;
  username: string;
  avatarUrl: string | null;
  isSharingPortfolio: boolean;
  totalReturnPercent: number | null; // null when isSharingPortfolio is false
  holdings: HoldingDTO[] | null; // null when isSharingPortfolio is false
  publishedLists: ListSummaryDTO[];
}