import { User, Product, Quote, Policy, Claim, ClaimEvidence, Settlement, AuditLog } from './types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

class ApiClient {
  private token: string | null = null;

  public setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) localStorage.setItem('insurecore_token', token);
      else localStorage.removeItem('insurecore_token');
    }
  }

  public getToken(): string | null {
    if (!this.token && typeof window !== 'undefined') {
      this.token = localStorage.getItem('insurecore_token');
    }
    return this.token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers as Record<string, string>),
    };

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error?.message || `Request failed with status ${res.status}`);
    }
    return json.data;
  }

  // Auth
  async login(email: string, password = 'Password123!'): Promise<{ user: User; token: string }> {
    const data = await this.request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.token);
    return data;
  }

  async getPersonas(): Promise<User[]> {
    return this.request<User[]>('/auth/personas');
  }

  // Products
  async getProducts(): Promise<Product[]> {
    return this.request<Product[]>('/products');
  }

  // Quotes
  async getQuotes(): Promise<Quote[]> {
    return this.request<Quote[]>('/quotes');
  }

  async createQuote(params: { productId: string; totalSumInsured: number; deductible: number; riskTier?: string }): Promise<Quote> {
    return this.request<Quote>('/quotes', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  async convertQuoteToPolicy(quoteId: string): Promise<Policy> {
    return this.request<Policy>(`/quotes/${quoteId}/convert`, {
      method: 'POST',
    });
  }

  // Policies
  async getPolicies(): Promise<Policy[]> {
    return this.request<Policy[]>('/policies');
  }

  async requestEndorsement(policyId: string, data: { endorsementType: string; changes: any; effectiveDate: string; premiumDelta: number }) {
    return this.request(`/policies/${policyId}/endorsements`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Claims
  async getClaims(): Promise<Claim[]> {
    return this.request<Claim[]>('/claims');
  }

  async getClaim(id: string): Promise<Claim> {
    return this.request<Claim>(`/claims/${id}`);
  }

  async submitClaim(params: { policyId: string; incidentDate: string; claimType: string; description: string; claimedAmount: number }): Promise<Claim> {
    return this.request<Claim>('/claims', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  async assignClaim(claimId: string): Promise<Claim> {
    return this.request<Claim>(`/claims/${claimId}/assign`, {
      method: 'PUT',
    });
  }

  async assessClaim(claimId: string, params: { notes: string; deductibleApplied: number; approvedAmount: number }): Promise<any> {
    return this.request(`/claims/${claimId}/assess`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  async approveClaim(claimId: string, payableAmount?: number): Promise<Claim> {
    return this.request<Claim>(`/claims/${claimId}/approve`, {
      method: 'PUT',
      headers: {
        'Idempotency-Key': `idemp_appr_${claimId}_${Date.now()}`
      },
      body: JSON.stringify({ payableAmount }),
    });
  }

  async rejectClaim(claimId: string, reason: string): Promise<Claim> {
    return this.request<Claim>(`/claims/${claimId}/reject`, {
      method: 'PUT',
      body: JSON.stringify({ reason }),
    });
  }

  async submitAppeal(claimId: string, reason: string, additionalEvidence?: string): Promise<any> {
    return this.request(`/claims/${claimId}/appeal`, {
      method: 'POST',
      body: JSON.stringify({ reason, additionalEvidence }),
    });
  }

  async uploadEvidence(claimId: string, params: { fileName: string; mimeType: string; fileSizeBytes: number; documentType: string; notes?: string }): Promise<ClaimEvidence> {
    return this.request<ClaimEvidence>(`/claims/${claimId}/evidence`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  // Settlements
  async getSettlements(): Promise<Settlement[]> {
    return this.request<Settlement[]>('/settlements');
  }

  async executeSettlement(claimId: string, paymentMethod = 'direct_deposit', customIdempotencyKey?: string): Promise<Settlement> {
    const idempotencyKey = customIdempotencyKey || `idemp_ui_stl_${claimId}_${Date.now()}`;
    return this.request<Settlement>('/settlements', {
      method: 'POST',
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ claimId, paymentMethod, idempotencyKey }),
    });
  }

  // Analytics & Audit
  async getAnalyticsSummary(): Promise<any> {
    return this.request('/analytics/claims-summary');
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    return this.request<AuditLog[]>('/audit');
  }
}

export const api = new ApiClient();
