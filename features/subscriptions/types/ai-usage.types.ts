/**
 * AI usage related types for subscriptions.
 */
import type { AccountType } from '@prisma/client';

export interface ChargeAiUsageInput {
  userId: string;
  tokens: number;
  now?: Date;
}

export interface IncrementAiUsageInput {
  callsDelta: number;
  tokensDelta: number;
}

export interface AssertAiQuotaInput {
  userId: string;
  accountType: AccountType;
  now?: Date;
}

export interface AiQuotaStatus {
  periodStart: Date;
  callsUsed: number;
  tokensUsed: number;
  callsLimit: number;
  tokensLimit: number;
}

export interface AiQuotaStatusPayload {
  periodStart: string;
  callsUsed: number;
  tokensUsed: number;
  callsLimit: number;
  tokensLimit: number;
  allowed: boolean;
}
