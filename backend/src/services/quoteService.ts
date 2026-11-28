import { v4 as uuidv4 } from 'uuid';
import { db, QuoteRecord, PolicyRecord } from '../database/db';

export class QuoteService {
  public static calculateLocalPremium(category: string, sumInsured: number, deductible: number, riskTier = 'standard'): number {
    const baseRates: Record<string, number> = { auto: 0.025, property: 0.0095, life: 0.0035, health: 0.016 };
    const tierMultipliers: Record<string, number> = { preferred: 0.85, standard: 1.0, substandard: 1.35, high_risk: 1.8 };
    
    const rate = baseRates[category] || 0.02;
    const mult = tierMultipliers[riskTier] || 1.0;
    const deductibleDiscount = deductible >= 2500 ? 0.22 : deductible >= 1000 ? 0.15 : deductible >= 500 ? 0.08 : 0.0;
    
    const net = sumInsured * rate * mult * (1.0 - deductibleDiscount);
    return Math.round(net * 100) / 100;
  }

  public static async createQuote(params: {
    userId: string;
    agentId?: string;
    productId: string;
    selectedCoverages: any[];
    totalSumInsured: number;
    deductible: number;
    riskTier?: string;
    rulesVersion?: string;
  }): Promise<QuoteRecord> {
    const product = db.products.get(params.productId);
    if (!product) {
      const err: any = new Error(`Product '${params.productId}' does not exist.`);
      err.code = 'PRODUCT_NOT_FOUND';
      err.status = 404;
      throw err;
    }

    if (params.totalSumInsured < product.min_coverage || params.totalSumInsured > product.max_coverage) {
      const err: any = new Error(`Sum insured must be between $${product.min_coverage.toLocaleString()} and $${product.max_coverage.toLocaleString()}`);
      err.code = 'INVALID_COVERAGE_LIMIT';
      err.status = 400;
      throw err;
    }

    const calculatedPremium = this.calculateLocalPremium(
      product.category,
      params.totalSumInsured,
      params.deductible,
      params.riskTier || 'standard'
    );

    const now = new Date();
    const expiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days valid

    const quote: QuoteRecord = {
      id: `qte_${uuidv4().substring(0, 8)}`,
      quote_number: `QTE-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      user_id: params.userId,
      agent_id: params.agentId,
      product_id: params.productId,
      selected_coverages: params.selectedCoverages,
      total_sum_insured: params.totalSumInsured,
      deductible: params.deductible,
      calculated_premium: calculatedPremium,
      status: 'submitted',
      rating_engine_version: params.rulesVersion || product.rules_version,
      expires_at: expiryDate.toISOString(),
      created_at: now.toISOString(),
      updated_at: now.toISOString()
    };

    db.quotes.set(quote.id, quote);
    return quote;
  }

  public static async listQuotes(userId?: string, role?: string): Promise<QuoteRecord[]> {
    const all = Array.from(db.quotes.values());
    if (role === 'policyholder' && userId) {
      return all.filter((q) => q.user_id === userId);
    }
    if (role === 'agent' && userId) {
      return all.filter((q) => q.agent_id === userId || q.user_id === userId);
    }
    return all;
  }

  public static async convertToPolicy(quoteId: string, underwriterId?: string): Promise<PolicyRecord> {
    const quote = db.quotes.get(quoteId);
    if (!quote) {
      const err: any = new Error('Quote not found.');
      err.code = 'NOT_FOUND';
      err.status = 404;
      throw err;
    }

    if (quote.status === 'converted') {
      const err: any = new Error('Quote has already been converted to an active policy.');
      err.code = 'QUOTE_ALREADY_CONVERTED';
      err.status = 400;
      throw err;
    }

    const now = new Date();
    const oneYearLater = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());

    const policy: PolicyRecord = {
      id: `pol_${uuidv4().substring(0, 8)}`,
      policy_number: `POL-${quote.product_id.replace('prd_', '').toUpperCase()}-2026-${Math.floor(100 + Math.random() * 900)}`,
      quote_id: quote.id,
      policyholder_id: quote.user_id,
      underwriter_id: underwriterId,
      product_id: quote.product_id,
      status: 'active',
      start_date: now.toISOString().split('T')[0],
      end_date: oneYearLater.toISOString().split('T')[0],
      total_sum_insured: quote.total_sum_insured,
      annual_premium: quote.calculated_premium,
      payment_frequency: 'annual',
      deductible: quote.deductible,
      terms_version: quote.rating_engine_version,
      issued_at: now.toISOString(),
      created_at: now.toISOString(),
      updated_at: now.toISOString()
    };

    quote.status = 'converted';
    quote.updated_at = now.toISOString();

    db.policies.set(policy.id, policy);
    return policy;
  }
}
