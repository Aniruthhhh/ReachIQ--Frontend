import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = process.env.INSFORGE_API_KEY || 'ik_b871a768b0c3f2aff9abafe7dcd4681a';
const BASE_URL = (process.env.INSFORGE_API_BASE_URL || 'https://j9qbinn3.us-east.insforge.app').replace(/\/$/, '') + '/api/database/records';

// Helper to interact with InsForge PostgreSQL REST API
async function fetchFromInsForge(endpoint: string, options?: RequestInit) {
  const url = `${BASE_URL}/${endpoint}`;
  const res = await fetch(url, {
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      ...options?.headers
    },
    ...options
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`InsForge Database REST API returned ${res.status}: ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

const RELATION_FIELDS = new Set([
  'segment',
  'campaigns',
  'communications',
  'events',
  'customer',
  'orders',
  'health',
  'predictions',
  'campaign'
]);

function formatRecord(modelName: string, record: any): any {
  if (!record) return record;
  if (Array.isArray(record)) {
    return record.map(r => formatRecord(modelName, r));
  }
  const formatted: any = {};
  for (const [key, val] of Object.entries(record)) {
    if (RELATION_FIELDS.has(key)) {
      continue;
    }
    if (val !== null && typeof val === 'object' && !(val instanceof Date)) {
      continue;
    }
    formatted[key] = val;
  }
  return formatted;
}

// Segmentation Filter Logic (Ported from campaigns.ts)
function filterCustomersByQuery(allCustomers: any[], queryStr: string): any[] {
  const q = queryStr.toLowerCase();
  return allCustomers.filter(customer => {
    // 1. Check total spent
    if (q.includes('total_spent > 10000') || q.includes('total_spent > 25000') || q.includes('spent > 10000') || q.includes('spent > 25000')) {
      const min = q.includes('25000') ? 25000 : 10000;
      if (customer.total_spent <= min) return false;
    } else if (q.includes('spent') || q.includes('spend')) {
      const match = q.match(/(?:spent|spend|gt|above|>\s*)\s*₹?\s*(\d+)/) || q.match(/₹?(\d+)/);
      if (match) {
        const amt = parseInt(match[1]);
        if (customer.total_spent <= amt) return false;
      }
    }

    // 2. Check last purchase / inactivity days
    if (q.includes('days_since_purchase > 60') || q.includes('inactive 60') || q.includes('purchased in 60') || q.includes('60 days')) {
      if (!customer.last_purchase) return false;
      const diffDays = (Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays <= 60) return false;
    } else if (q.includes('days_since_purchase > 90') || q.includes('inactive 90') || q.includes('90 days')) {
      if (!customer.last_purchase) return false;
      const diffDays = (Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays <= 90) return false;
    } else if (q.includes('days_since_purchase < 30') || q.includes('recent') || q.includes('30 days')) {
      if (!customer.last_purchase) return false;
      const diffDays = (Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays >= 30) return false;
    } else if (q.includes('day')) {
      const match = q.match(/(\d+)\s*day/);
      if (match) {
        const days = parseInt(match[1]);
        if (!customer.last_purchase) return false;
        const diffDays = (Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24);
        if (q.includes('<') || q.includes('within') || q.includes('less than')) {
          if (diffDays >= days) return false;
        } else {
          if (diffDays <= days) return false;
        }
      }
    }

    // 3. Check engagement score
    if (q.includes('engagement_score > 0.7') || q.includes('engagement > 0.7')) {
      if (customer.engagement_score <= 0.7) return false;
    }

    // 4. Check order count
    if (q.includes('order_count_90d') || q.includes('frequent')) {
      const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
      const orderCount = (customer.orders || []).filter((o: any) => new Date(o.created_at).getTime() >= ninetyDaysAgo).length;
      const required = q.includes('order_count_90d >= 5') ? 5 : 3;
      if (orderCount < required) return false;
    }

    // 5. Check city
    const cities = ['chennai', 'bangalore', 'mumbai', 'delhi', 'hyderabad', 'pune'];
    for (const city of cities) {
      if (q.includes(city)) {
        if (customer.city.toLowerCase() !== city) return false;
      }
    }

    return true;
  });
}

async function getSegmentCustomers(segmentId: string | null): Promise<any[]> {
  const allCustomers = await fetchFromInsForge('customers?limit=1000');
  const allOrders = await fetchFromInsForge('orders?limit=5000');
  allCustomers.forEach((c: any) => {
    c.orders = allOrders.filter((o: any) => o.customer_id === c.id);
  });

  if (!segmentId) {
    return allCustomers.slice(0, 80);
  }

  const segments = await fetchFromInsForge(`segments?id=eq.${segmentId}`);
  const segment = segments?.[0];

  if (!segment) {
    return allCustomers.slice(0, 80);
  }

  return filterCustomersByQuery(allCustomers, segment.query);
}

function personalizeMessage(template: string, customer: any): string {
  if (!template) return '';
  return template
    .replace(/{name}/gi, customer.name || '')
    .replace(/{city}/gi, customer.city || '')
    .replace(/{total_spent}/gi, customer.total_spent !== undefined ? customer.total_spent.toString() : '0')
    .replace(/{email}/gi, customer.email || '')
    .replace(/{phone}/gi, customer.phone || '');
}

const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenerativeAI(apiKey);
};

// GET Route handlers
export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const { path: pathSegments } = await params;
    const path = pathSegments?.join('/') || '';

    // 1. GET /api/customers
    if (path === 'customers') {
      const searchParams = req.nextUrl.searchParams;
      const page = parseInt(searchParams.get('page') || '1');
      const limit = parseInt(searchParams.get('limit') || '20');
      const search = searchParams.get('search');
      const city = searchParams.get('city');
      const minSpend = searchParams.get('minSpend');
      const maxSpend = searchParams.get('maxSpend');

      const allCustomers = await fetchFromInsForge('customers?limit=1000');
      const allOrders = await fetchFromInsForge('orders?limit=5000');

      const orderCounts: Record<string, number> = {};
      allOrders.forEach((o: any) => {
        orderCounts[o.customer_id] = (orderCounts[o.customer_id] || 0) + 1;
      });

      allCustomers.forEach((c: any) => {
        c._count = { orders: orderCounts[c.id] || 0 };
      });

      let filtered = allCustomers;
      if (search) {
        const s = search.toLowerCase();
        filtered = filtered.filter((c: any) =>
          c.name.toLowerCase().includes(s) ||
          c.email.toLowerCase().includes(s) ||
          c.phone.toLowerCase().includes(s)
        );
      }
      if (city) {
        filtered = filtered.filter((c: any) => c.city.toLowerCase() === city.toLowerCase());
      }
      if (minSpend) {
        filtered = filtered.filter((c: any) => c.total_spent >= parseFloat(minSpend));
      }
      if (maxSpend) {
        filtered = filtered.filter((c: any) => c.total_spent <= parseFloat(maxSpend));
      }

      // Sort by spent desc
      filtered.sort((a: any, b: any) => b.total_spent - a.total_spent);

      const total = filtered.length;
      const skip = (page - 1) * limit;
      const customers = filtered.slice(skip, skip + limit);

      return NextResponse.json({
        customers,
        total,
        page,
        totalPages: Math.ceil(total / limit)
      });
    }

    // 2. GET /api/customers/:id
    if (path.startsWith('customers/')) {
      const id = path.split('/')[1];
      const customers = await fetchFromInsForge(`customers?id=eq.${id}`);
      const customer = customers?.[0];
      if (!customer) {
        return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
      }

      const orders = await fetchFromInsForge(`orders?customer_id=eq.${id}&limit=10&order=created_at.desc`);
      const communications = await fetchFromInsForge(`communications?customer_id=eq.${id}&limit=20&order=updated_at.desc`);
      
      const campaigns = await fetchFromInsForge('campaigns?limit=100');
      const events = await fetchFromInsForge('events?limit=2000');

      customer.orders = orders || [];
      customer.communications = (communications || []).map((comm: any) => {
        comm.campaign = campaigns?.find((camp: any) => camp.id === comm.campaign_id) || null;
        comm.events = events?.filter((ev: any) => ev.communication_id === comm.id) || [];
        return comm;
      });

      // AI summary
      const daysSinceLastPurchase = customer.last_purchase
        ? Math.floor((Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24))
        : 999;
      const churnProbability = Math.min(
        0.95,
        (daysSinceLastPurchase / 180) * 0.6 + (1 - customer.engagement_score) * 0.4
      );

      customer.aiSummary = {
        churnProbability: Math.round(churnProbability * 100),
        insight: churnProbability > 0.6
          ? `${customer.name.split(' ')[0]} is a ${customer.total_spent > 10000 ? 'high-value' : 'regular'} customer showing signs of declining engagement. Immediate re-engagement recommended.`
          : `${customer.name.split(' ')[0]} is an active customer with strong purchase history. Focus on upsell and loyalty programs.`,
        suggestedAction: churnProbability > 0.6
          ? 'Send personalized win-back offer with 20% discount'
          : 'Enroll in loyalty program and send early access to new collection',
      };

      return NextResponse.json(customer);
    }

    // 3. GET /api/campaigns
    if (path === 'campaigns') {
      const campaigns = await fetchFromInsForge('campaigns?order=created_at.desc');
      const segments = await fetchFromInsForge('segments?limit=100');
      const communications = await fetchFromInsForge('communications?limit=5000');

      const commGroups: Record<string, any[]> = {};
      communications.forEach((comm: any) => {
        if (!commGroups[comm.campaign_id]) commGroups[comm.campaign_id] = [];
        commGroups[comm.campaign_id].push(comm);
      });

      const enriched = campaigns.map((campaign: any) => {
        const campaignComms = commGroups[campaign.id] || [];
        const statMap: Record<string, number> = {};
        campaignComms.forEach((c: any) => {
          statMap[c.status] = (statMap[c.status] || 0) + 1;
        });
        const total = campaignComms.length;

        return {
          ...campaign,
          segment: segments?.find((s: any) => s.id === campaign.segment_id) || null,
          _count: { communications: total },
          stats: {
            sent: total,
            delivered: (statMap['delivered'] || 0) + (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0),
            opened: (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0),
            clicked: (statMap['clicked'] || 0) + (statMap['converted'] || 0),
            converted: statMap['converted'] || 0,
            failed: statMap['failed'] || 0,
          }
        };
      });

      return NextResponse.json(enriched);
    }

    // 4. GET /api/campaigns/:id/stats
    if (path.startsWith('campaigns/') && path.endsWith('/stats')) {
      const id = path.split('/')[1];
      const communications = await fetchFromInsForge(`communications?campaign_id=eq.${id}&limit=5000`);

      const statMap: Record<string, number> = {};
      communications.forEach((s: any) => { statMap[s.status] = (statMap[s.status] || 0) + 1; });
      const total = communications.length;

      const delivered = (statMap['delivered'] || 0) + (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0);
      const opened = (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0);
      const clicked = (statMap['clicked'] || 0) + (statMap['converted'] || 0);
      const converted = statMap['converted'] || 0;

      return NextResponse.json({
        sent: total,
        delivered,
        opened,
        clicked,
        converted,
        failed: statMap['failed'] || 0,
        openRate: total > 0 ? ((opened / total) * 100).toFixed(1) : '0',
        clickRate: total > 0 ? ((clicked / total) * 100).toFixed(1) : '0',
        conversionRate: total > 0 ? ((converted / total) * 100).toFixed(1) : '0',
      });
    }

    // 5. GET /api/campaigns/:id
    if (path.startsWith('campaigns/')) {
      const id = path.split('/')[1];
      const campaigns = await fetchFromInsForge(`campaigns?id=eq.${id}`);
      const campaign = campaigns?.[0];
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
      }

      const segments = await fetchFromInsForge(`segments?id=eq.${campaign.segment_id}`);
      campaign.segment = segments?.[0] || null;

      const communications = await fetchFromInsForge(`communications?campaign_id=eq.${id}&limit=100`);
      const customers = await fetchFromInsForge('customers?limit=1000');
      const events = await fetchFromInsForge('events?limit=2000');

      campaign.communications = (communications || []).map((comm: any) => {
        comm.customer = customers?.find((c: any) => c.id === comm.customer_id) || null;
        comm.events = events?.filter((ev: any) => ev.communication_id === comm.id) || [];
        return comm;
      });

      return NextResponse.json(campaign);
    }

    // 6. GET /api/segments
    if (path === 'segments') {
      const segments = await fetchFromInsForge('segments?order=created_at.desc');
      const allCustomers = await fetchFromInsForge('customers?limit=1000');
      const allOrders = await fetchFromInsForge('orders?limit=5000');
      allCustomers.forEach((c: any) => {
        c.orders = allOrders.filter((o: any) => o.customer_id === c.id);
      });

      const enriched = segments.map((seg: any) => {
        const matching = filterCustomersByQuery(allCustomers, seg.query);
        const size = matching.length;
        return {
          ...seg,
          audienceSize: size,
          avgSpend: size > 0 ? Math.round(matching.reduce((a, b) => a + b.total_spent, 0) / size) : 0,
          revenueOpportunity: size * 3200,
          engagementScore: size > 0 ? (matching.reduce((a, b) => a + b.engagement_score, 0) / size).toFixed(2) : '0.00',
        };
      });

      return NextResponse.json(enriched);
    }

    // 7. GET /api/segments/:id/preview
    if (path.startsWith('segments/') && path.endsWith('/preview')) {
      const id = path.split('/')[1];
      const segments = await fetchFromInsForge(`segments?id=eq.${id}`);
      const segment = segments?.[0];
      if (!segment) {
        return NextResponse.json({ error: 'Segment not found' }, { status: 404 });
      }

      const matching = await getSegmentCustomers(segment.id);
      return NextResponse.json({
        segmentName: segment.name,
        totalCount: matching.length,
        customers: matching.slice(0, 10).map((c: any) => ({
          id: c.id,
          name: c.name,
          email: c.email,
          city: c.city,
          total_spent: c.total_spent,
          engagement_score: c.engagement_score
        }))
      });
    }

    // 8. GET /api/analytics/overview
    if (path === 'analytics/overview') {
      const customers = await fetchFromInsForge('customers?limit=1000');
      const campaigns = await fetchFromInsForge('campaigns?limit=1000');
      const orders = await fetchFromInsForge('orders?limit=5000');
      const communications = await fetchFromInsForge('communications?limit=5000');
      const events = await fetchFromInsForge('events?limit=5000');

      const activeCount = campaigns.filter((c: any) => c.status === 'active').length;
      const conversions = events.filter((e: any) => e.event_type === 'converted').length;
      const avgOrderVal = orders.reduce((sum: number, o: any) => sum + o.amount, 0) / (orders.length || 1);
      const revenueInfluenced = conversions * avgOrderVal;

      const totalComms = communications.length;
      const converted = communications.filter((c: any) => c.status === 'converted').length;
      const conversionRate = totalComms > 0 ? (converted / totalComms) * 100 : 0;

      const sixtyDaysAgo = Date.now() - 60 * 24 * 60 * 60 * 1000;
      const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;

      const highValueAtRisk = customers.filter((c: any) => 
        c.total_spent > 10000 && 
        c.last_purchase && 
        (new Date(c.last_purchase).getTime() < sixtyDaysAgo)
      ).length;

      const dormant = customers.filter((c: any) => 
        c.last_purchase && 
        (new Date(c.last_purchase).getTime() < ninetyDaysAgo)
      ).length;

      return NextResponse.json({
        kpis: {
          totalCustomers: customers.length,
          activeCampaigns: activeCount,
          revenueInfluenced: Math.round(revenueInfluenced),
          conversionRate: parseFloat(conversionRate.toFixed(1)),
        },
        opportunities: [
          {
            id: '1',
            title: `${highValueAtRisk} high-value customers at risk of churning`,
            description: `These customers spent ₹10,000+ but haven't purchased in 60+ days`,
            potentialRevenue: highValueAtRisk * 8500,
            action: 'Launch Win-Back Campaign',
            urgency: 'high',
            icon: 'alert',
          },
          {
            id: '2',
            title: `${dormant} dormant customers ready to re-engage`,
            description: `Last active 90+ days ago. WhatsApp outperforms email by 3x for this group`,
            potentialRevenue: dormant * 3200,
            action: 'Send Re-engagement Campaign',
            urgency: 'medium',
            icon: 'users',
          },
          {
            id: '3',
            title: 'VIP customers under-targeted this month',
            description: "Top 10% spenders haven't received a campaign in 30 days",
            potentialRevenue: 312000,
            action: 'Create Exclusive VIP Offer',
            urgency: 'medium',
            icon: 'star',
          },
        ],
        insights: [
          { text: 'WhatsApp engagement increased 18% this month', trend: 'up' },
          { text: 'Email open rates dropped 11% vs last month', trend: 'down' },
          { text: 'VIP customers generated 38% of total revenue', trend: 'up' },
          { text: 'Customers aged 18–25 engage most on WhatsApp', trend: 'neutral' },
          { text: 'Chennai & Bangalore drive 52% of conversions', trend: 'up' },
        ],
      });
    }

    // 9. GET /api/analytics/trends
    if (path === 'analytics/trends') {
      const searchParams = req.nextUrl.searchParams;
      const days = parseInt(searchParams.get('days') || '30');
      const events = await fetchFromInsForge('events?limit=5000');

      const trends = [];
      for (let i = days; i >= 0; i -= Math.max(1, Math.floor(days / 10))) {
        const targetDate = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const dayStart = new Date(targetDate.setHours(0, 0, 0, 0)).getTime();
        const dayEnd = new Date(targetDate.setHours(23, 59, 59, 999)).getTime();

        const dayEvents = events.filter((e: any) => {
          const t = new Date(e.timestamp).getTime();
          return t >= dayStart && t <= dayEnd;
        });

        const sent = dayEvents.filter((e: any) => e.event_type === 'sent').length;
        const opened = dayEvents.filter((e: any) => e.event_type === 'opened').length;
        const converted = dayEvents.filter((e: any) => e.event_type === 'converted').length;

        trends.push({
          date: new Date(dayStart).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
          sent,
          opened,
          converted,
          revenue: converted * 2800,
        });
      }

      return NextResponse.json(trends);
    }

    // 10. GET /api/analytics/channel-comparison
    if (path === 'analytics/channel-comparison') {
      const communications = await fetchFromInsForge('communications?limit=5000');
      const channels: Record<string, any> = {};

      communications.forEach((comm: any) => {
        const channel = comm.channel;
        const status = comm.status;
        if (!channels[channel]) {
          channels[channel] = { channel, sent: 0, delivered: 0, opened: 0, clicked: 0, converted: 0 };
        }
        channels[channel].sent += 1;
        if (['delivered', 'opened', 'clicked', 'converted'].includes(status)) channels[channel].delivered += 1;
        if (['opened', 'clicked', 'converted'].includes(status)) channels[channel].opened += 1;
        if (['clicked', 'converted'].includes(status)) channels[channel].clicked += 1;
        if (status === 'converted') channels[channel].converted += 1;
      });

      const result = Object.values(channels).map((c: any) => ({
        ...c,
        openRate: c.sent > 0 ? parseFloat(((c.opened / c.sent) * 100).toFixed(1)) : 0,
        clickRate: c.sent > 0 ? parseFloat(((c.clicked / c.sent) * 100).toFixed(1)) : 0,
        conversionRate: c.sent > 0 ? parseFloat(((c.converted / c.sent) * 100).toFixed(1)) : 0,
      }));

      return NextResponse.json(result);
    }

    // 11. GET /api/analytics/campaigns
    if (path === 'analytics/campaigns') {
      const searchParams = req.nextUrl.searchParams;
      const days = parseInt(searchParams.get('days') || '30');
      const since = Date.now() - days * 24 * 60 * 60 * 1000;

      const campaigns = await fetchFromInsForge('campaigns?limit=1000');
      const communications = await fetchFromInsForge('communications?limit=5000');

      const filteredCampaigns = campaigns.filter((c: any) => new Date(c.created_at).getTime() >= since);

      const commGroups: Record<string, any[]> = {};
      communications.forEach((c: any) => {
        if (!commGroups[c.campaign_id]) commGroups[c.campaign_id] = [];
        commGroups[c.campaign_id].push(c);
      });

      const enriched = filteredCampaigns.map((campaign: any) => {
        const campaignComms = commGroups[campaign.id] || [];
        const statMap: Record<string, number> = {};
        campaignComms.forEach((c: any) => {
          statMap[c.status] = (statMap[c.status] || 0) + 1;
        });
        const total = campaignComms.length || 1;

        const delivered = (statMap['delivered'] || 0) + (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0);
        const opened = (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0);
        const clicked = (statMap['clicked'] || 0) + (statMap['converted'] || 0);
        const converted = statMap['converted'] || 0;

        return {
          id: campaign.id,
          name: campaign.name,
          channel: campaign.channel,
          status: campaign.status,
          sent: campaignComms.length,
          delivered,
          opened,
          clicked,
          converted,
          openRate: parseFloat(((opened / total) * 100).toFixed(1)),
          clickRate: parseFloat(((clicked / total) * 100).toFixed(1)),
          conversionRate: parseFloat(((converted / total) * 100).toFixed(1)),
          revenueInfluenced: converted * 2800,
        };
      });

      return NextResponse.json(enriched);
    }

    // 12. GET /api/opportunities
    if (path === 'opportunities') {
      let opportunities = await fetchFromInsForge('opportunities?order=created_at.desc');
      if (opportunities.length === 0) {
        const customers = await fetchFromInsForge('customers?limit=1000');
        const sixtyDaysAgo = Date.now() - 60 * 24 * 60 * 60 * 1000;
        const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;

        const highValueAtRiskCount = customers.filter((c: any) => 
          c.total_spent > 10000 && 
          c.last_purchase && 
          (new Date(c.last_purchase).getTime() < sixtyDaysAgo)
        ).length;

        const dormantCount = customers.filter((c: any) => 
          c.last_purchase && 
          (new Date(c.last_purchase).getTime() < ninetyDaysAgo)
        ).length;

        const defaultOpps = [
          {
            id: 'opp_' + Math.random().toString(36).substring(2, 15),
            type: 'VIP Churn Prevention',
            audience: `${highValueAtRiskCount} VIP customers at risk of churning`,
            potentialrevenue: highValueAtRiskCount * 8500,
            priority: 'High',
            channel: 'whatsapp',
            suggestedcampaign: 'Win-Back Special',
            created_at: new Date().toISOString()
          },
          {
            id: 'opp_' + Math.random().toString(36).substring(2, 15),
            type: 'Dormant Re-engagement',
            audience: `${dormantCount} dormant customers ready to re-engage`,
            potentialrevenue: dormantCount * 3200,
            priority: 'Medium',
            channel: 'whatsapp',
            suggestedcampaign: 'Loyalty Reward Campaign',
            created_at: new Date().toISOString()
          },
          {
            id: 'opp_' + Math.random().toString(36).substring(2, 15),
            type: 'VIP Under-Targeted Alert',
            audience: 'Top 10% spenders under-targeted this month',
            potentialrevenue: Math.round(customers.length * 0.1 * 6000),
            priority: 'Medium',
            channel: 'email',
            suggestedcampaign: 'Premium Members Sale',
            created_at: new Date().toISOString()
          }
        ];

        await fetchFromInsForge('opportunities', {
          method: 'POST',
          body: JSON.stringify(defaultOpps)
        });

        opportunities = await fetchFromInsForge('opportunities?order=created_at.desc');
      }

      // Map back to camelCase for the frontend UI consistency
      const mapped = opportunities.map((opp: any) => ({
        id: opp.id,
        type: opp.type,
        audience: opp.audience,
        potentialRevenue: opp.potentialrevenue,
        priority: opp.priority,
        channel: opp.channel,
        suggestedCampaign: opp.suggestedcampaign,
        created_at: opp.created_at
      }));

      return NextResponse.json(mapped);
    }

    // 13. GET /api/opportunities/:id
    if (path.startsWith('opportunities/')) {
      const id = path.split('/')[1];
      const opportunities = await fetchFromInsForge(`opportunities?id=eq.${id}`);
      const opp = opportunities?.[0];
      if (!opp) {
        return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
      }
      return NextResponse.json({
        id: opp.id,
        type: opp.type,
        audience: opp.audience,
        potentialRevenue: opp.potentialrevenue,
        priority: opp.priority,
        channel: opp.channel,
        suggestedCampaign: opp.suggestedcampaign,
        created_at: opp.created_at
      });
    }

    // 14. GET /api/insights
    if (path === 'insights') {
      const communications = await fetchFromInsForge('communications?limit=5000');
      const customers = await fetchFromInsForge('customers?limit=1000');

      const whatsappHigh = communications.filter((c: any) => c.channel === 'whatsapp' && c.status === 'converted').length;
      const emailLow = communications.filter((c: any) => c.channel === 'email' && c.status === 'opened').length;
      const vipLtv = customers.filter((c: any) => c.total_spent > 20000).length;
      const chennaiBangalore = customers.filter((c: any) => ['chennai', 'bangalore'].includes(c.city.toLowerCase())).length;

      const whatsappTotal = communications.filter((c: any) => c.channel === 'whatsapp').length;
      const emailTotal = communications.filter((c: any) => c.channel === 'email').length;

      const whatsappConversion = whatsappTotal > 0 ? (whatsappHigh / whatsappTotal * 100).toFixed(1) : '15';
      const emailOpenRate = emailTotal > 0 ? (emailLow / emailTotal * 100).toFixed(1) : '22';

      const insights = [
        { text: `WhatsApp conversion rate stands strong at ${whatsappConversion}% this month`, trend: 'up' },
        { text: `Email open rates are stabilizing at ${emailOpenRate}% vs last month`, trend: 'neutral' },
        { text: `VIP segment represents ${vipLtv} customers contributing to higher LTV`, trend: 'up' },
        { text: `${chennaiBangalore} customers from Chennai and Bangalore drive the majority of conversions`, trend: 'up' },
        { text: 'Ages 18-35 exhibit a 2.4x higher response rate on WhatsApp', trend: 'up' }
      ];

      return NextResponse.json(insights);
    }

    // 15. GET /api/insights/weekly
    if (path === 'insights/weekly') {
      let reports = await fetchFromInsForge('weekly_reports?order=week_start.desc');
      if (reports.length === 0) {
        const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
        const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
        const defaultReports = [
          {
            id: 'rep_' + Math.random().toString(36).substring(2, 15),
            week_start: lastWeek,
            summary: 'High re-engagement via Winter campaign drove a substantial conversion boost. Chennai customer segments outperformed.',
            revenue: 125000,
            created_at: new Date().toISOString()
          },
          {
            id: 'rep_' + Math.random().toString(36).substring(2, 15),
            week_start: twoWeeksAgo,
            summary: 'VIP loyalty campaign launched over WhatsApp. VIP response rate exceeded standard average by 35%.',
            revenue: 187000,
            created_at: new Date().toISOString()
          }
        ];

        await fetchFromInsForge('weekly_reports', {
          method: 'POST',
          body: JSON.stringify(defaultReports)
        });

        reports = await fetchFromInsForge('weekly_reports?order=week_start.desc');
      }

      return NextResponse.json(reports);
    }

    // 16. GET /api/recommendations
    if (path === 'recommendations') {
      const segments = await fetchFromInsForge('segments?limit=3');
      const recommendations = [
        {
          id: 'rec_1',
          title: 'Prioritize WhatsApp for Loyalty Boosts',
          description: 'Analysis shows WhatsApp CTR is 2.3x higher than Email for campaigns under 5,000 audience size.',
          metric: '+130% Click-Through',
          impact: 'High',
          category: 'Channel Optimization'
        },
        {
          id: 'rec_2',
          title: 'Launch a Win-Back Campaign on Dormant Customers',
          description: `Dormant customer cohort is growing. Target segment "${segments?.[1]?.name || 'Dormant Customers'}" with a customized comeback offer.`,
          metric: '₹2.8L Potential Recovery',
          impact: 'Medium',
          category: 'Retention'
        },
        {
          id: 'rec_3',
          title: 'A/B Test Email Subject Lines for Fashion Segment',
          description: 'Fashion brand campaigns are seeing higher open rates but lower click rates. Refine CTAs and subject lines.',
          metric: '+15% Conversion Boost',
          impact: 'Low',
          category: 'A/B Testing'
        }
      ];

      return NextResponse.json(recommendations);
    }

    // 17. GET /api/recommendations/customer/:customerId
    if (path.startsWith('recommendations/customer/')) {
      const customerId = path.split('/').pop() || '';
      const customers = await fetchFromInsForge(`customers?id=eq.${customerId}`);
      const customer = customers?.[0];
      if (!customer) {
        return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
      }

      let healthRecords = await fetchFromInsForge(`customer_health?customer_id=eq.${customerId}`);
      let health = healthRecords?.[0];

      if (!health) {
        const daysSinceLastPurchase = customer.last_purchase
          ? Math.floor((Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24))
          : 999;
        
        let score = Math.round(customer.engagement_score * 100);
        if (daysSinceLastPurchase > 90) score = Math.max(10, score - 30);
        else if (daysSinceLastPurchase > 60) score = Math.max(20, score - 15);
        else score = Math.min(100, score + 10);

        let status = 'Healthy';
        if (score < 30) status = 'Critical';
        else if (score < 50) status = 'At Risk';
        else if (score < 75) status = 'Moderate';

        const newHealth = {
          id: 'ch_' + Math.random().toString(36).substring(2, 15),
          customer_id: customerId,
          score,
          status,
          last_calculated: new Date().toISOString()
        };

        await fetchFromInsForge('customer_health', {
          method: 'POST',
          body: JSON.stringify([newHealth])
        });

        health = newHealth;
      }

      let predictionRecords = await fetchFromInsForge(`predictions?customer_id=eq.${customerId}&limit=1&order=created_at.desc`);
      let prediction = predictionRecords?.[0];

      if (!prediction) {
        const daysSinceLastPurchase = customer.last_purchase
          ? Math.floor((Date.now() - new Date(customer.last_purchase).getTime()) / (1000 * 60 * 60 * 24))
          : 999;
        
        const churnRisk = Math.min(
          0.95,
          (daysSinceLastPurchase / 180) * 0.6 + (1 - customer.engagement_score) * 0.4
        );

        const expectedRev = customer.total_spent > 0 
          ? parseFloat((customer.total_spent * (1 - churnRisk)).toFixed(2))
          : 1500;

        const newPrediction = {
          id: 'pred_' + Math.random().toString(36).substring(2, 15),
          customer_id: customerId,
          churn_risk: churnRisk,
          expected_rev: expectedRev,
          created_at: new Date().toISOString()
        };

        await fetchFromInsForge('predictions', {
          method: 'POST',
          body: JSON.stringify([newPrediction])
        });

        prediction = newPrediction;
      }

      let recommendedAction = 'Enroll in VIP Loyalty Program';
      if (prediction.churn_risk > 0.6) {
        recommendedAction = 'Send personalized win-back discount (20% off)';
      } else if (customer.total_spent < 5000) {
        recommendedAction = 'Send cross-sell bundle offer with free shipping';
      }

      return NextResponse.json({
        customer_id: customerId,
        customerName: customer.name,
        healthScore: health.score,
        healthStatus: health.status,
        churnRisk: prediction.churn_risk,
        expectedRevenue: prediction.expected_rev,
        recommendedAction,
        lastCalculated: health.last_calculated
      });
    }

    return NextResponse.json({ error: 'Endpoint not found' }, { status: 404 });
  } catch (error: any) {
    console.error('API GET route error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}

// POST Route handlers
export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const { path: pathSegments } = await params;
    const path = pathSegments?.join('/') || '';
    const body = await req.json().catch(() => ({}));

    // 1. POST /api/campaigns
    if (path === 'campaigns') {
      const { name, segment_id, channel, message, status = 'draft' } = body;
      const uuid = 'camp_' + Math.random().toString(36).substring(2, 15);
      const newCampaign = {
        id: uuid,
        name,
        segment_id,
        channel,
        message,
        status,
        created_at: new Date().toISOString()
      };

      await fetchFromInsForge('campaigns', {
        method: 'POST',
        body: JSON.stringify([newCampaign])
      });

      return NextResponse.json(newCampaign, { status: 201 });
    }

    // 2. POST /api/segments
    if (path === 'segments') {
      const { name, description, query } = body;
      const uuid = 'seg_' + Math.random().toString(36).substring(2, 15);
      const newSegment = {
        id: uuid,
        name,
        description,
        query,
        created_at: new Date().toISOString()
      };

      await fetchFromInsForge('segments', {
        method: 'POST',
        body: JSON.stringify([newSegment])
      });

      return NextResponse.json(newSegment, { status: 201 });
    }

    // 3. POST /api/customers
    if (path === 'customers') {
      const { name, email, phone, city, age, gender, industry, total_spent = 0, engagement_score = 0.5 } = body;
      const uuid = 'cust_' + Math.random().toString(36).substring(2, 15);
      const newCustomer = {
        id: uuid,
        name,
        email,
        phone,
        city: city || 'Unspecified',
        age: age ? parseInt(age) : 30,
        gender: gender || 'Unspecified',
        industry: industry || 'D2C Brand',
        total_spent: parseFloat(total_spent),
        engagement_score: parseFloat(engagement_score),
        created_at: new Date().toISOString()
      };

      await fetchFromInsForge('customers', {
        method: 'POST',
        body: JSON.stringify([newCustomer])
      });

      return NextResponse.json(newCustomer, { status: 201 });
    }

    // 4. POST /api/customers/bulk
    if (path === 'customers/bulk') {
      const { customers } = body;
      if (!customers || !Array.isArray(customers)) {
        return NextResponse.json({ error: 'Array of customers is required' }, { status: 400 });
      }

      const bulkCustomers = customers.map((c: any, i: number) => ({
        id: c.id || 'cust_' + Math.random().toString(36).substring(2, 15) + i,
        name: c.name,
        email: c.email,
        phone: c.phone,
        city: c.city || 'Unspecified',
        age: c.age ? parseInt(c.age) : 30,
        gender: c.gender || 'Unspecified',
        industry: c.industry || 'D2C Brand',
        total_spent: c.total_spent ? parseFloat(c.total_spent) : 0,
        engagement_score: c.engagement_score ? parseFloat(c.engagement_score) : 0.5,
        created_at: new Date().toISOString()
      }));

      await fetchFromInsForge('customers', {
        method: 'POST',
        headers: { 'Prefer': 'resolution=merge-duplicates' },
        body: JSON.stringify(bulkCustomers)
      });

      return NextResponse.json({ success: true, count: bulkCustomers.length, data: bulkCustomers });
    }

    // 5. POST /api/campaigns/:id/launch
    if (path.startsWith('campaigns/') && path.endsWith('/launch')) {
      const id = path.split('/')[1];
      const campaigns = await fetchFromInsForge(`campaigns?id=eq.${id}`);
      const campaign = campaigns?.[0];
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
      }

      // Update status on InsForge
      campaign.status = 'active';
      campaign.launched_at = new Date().toISOString();
      await fetchFromInsForge(`campaigns?id=eq.${id}`, {
        method: 'PATCH',
        body: JSON.stringify(formatRecord('Campaign', campaign))
      });

      // Get matching customers
      const targetCustomers = await getSegmentCustomers(campaign.segment_id);
      const slicedCustomers = targetCustomers.slice(0, 100);

      // Create communication records on InsForge in bulk
      const comms = slicedCustomers.map((c: any) => ({
        id: 'comm_' + Math.random().toString(36).substring(2, 15),
        campaign_id: campaign.id,
        customer_id: c.id,
        status: 'pending',
        channel: campaign.channel,
        updated_at: new Date().toISOString()
      }));

      if (comms.length > 0) {
        await fetchFromInsForge('communications', {
          method: 'POST',
          body: JSON.stringify(comms)
        });

        // Simulate sending and callbacks locally
        comms.forEach((comm: any, index: number) => {
          setTimeout(async () => {
            const customer = slicedCustomers[index];
            const isConverted = customer.name.charCodeAt(0) % 4 === 0;
            const isClicked = isConverted || customer.name.charCodeAt(0) % 2 === 0;
            let status = 'delivered';
            if (isConverted) status = 'converted';
            else if (isClicked) status = 'clicked';

            // Update status on InsForge
            comm.status = status;
            comm.updated_at = new Date().toISOString();
            comm.sent_at = new Date().toISOString();
            await fetchFromInsForge(`communications?id=eq.${comm.id}`, {
              method: 'PATCH',
              body: JSON.stringify(formatRecord('Communication', comm))
            });

            // Create event logs on InsForge
            const events = [
              { id: 'ev_' + Math.random().toString(36).substring(2, 15) + '1', communication_id: comm.id, event_type: 'sent', timestamp: new Date().toISOString() },
              { id: 'ev_' + Math.random().toString(36).substring(2, 15) + '2', communication_id: comm.id, event_type: 'delivered', timestamp: new Date().toISOString() },
              ...(isClicked ? [{ id: 'ev_' + Math.random().toString(36).substring(2, 15) + '3', communication_id: comm.id, event_type: 'opened', timestamp: new Date().toISOString() }, { id: 'ev_' + Math.random().toString(36).substring(2, 15) + '4', communication_id: comm.id, event_type: 'clicked', timestamp: new Date().toISOString() }] : []),
              ...(isConverted ? [{ id: 'ev_' + Math.random().toString(36).substring(2, 15) + '5', communication_id: comm.id, event_type: 'converted', timestamp: new Date().toISOString() }] : [])
            ];

            await fetchFromInsForge('events', {
              method: 'POST',
              body: JSON.stringify(events)
            });
          }, Math.random() * 2000);
        });
      }

      // Auto-complete status
      setTimeout(async () => {
        campaign.status = 'completed';
        await fetchFromInsForge(`campaigns?id=eq.${campaign.id}`, {
          method: 'PATCH',
          body: JSON.stringify(formatRecord('Campaign', campaign))
        });
      }, campaign.channel === 'email' ? 5500 : 1500); // Speed up cloud simulations

      return NextResponse.json({ success: true, communicationsCreated: comms.length });
    }

    // 6. POST /api/ai/strategist
    if (path === 'ai/strategist') {
      const { message } = body;
      const msg = (message || '').toLowerCase();

      const customers = await fetchFromInsForge('customers?limit=1000');
      const totalCustomers = customers.length;
      const avgSpendVal = Math.round(customers.reduce((sum: number, c: any) => sum + c.total_spent, 0) / (totalCustomers || 1));

      const client = getGeminiClient();
      if (client) {
        try {
          const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });
          const systemPrompt = `You are ReachIQ AI Strategist, a marketing strategist copilot for consumer brands.
          Current CRM database context:
          - Total Registered Customers: ${totalCustomers}
          - Average Lifetime Value (LTV / Total Spent): ₹${avgSpendVal}
          
          Respond to the user's message with a helpful strategy formatted in Markdown. Keep it professional, premium, and actionable.
          You MUST return your response as a JSON object with the following schema:
          {
            "message": "Your strategist recommendation text in markdown",
            "intelligence": {
              "audienceSize": estimated number of customers in target cohort,
              "avgSpend": estimated average spend in INR (number),
              "customerValue": "Low" | "Medium" | "High" | "Very High",
              "predictedRevenue": estimated campaign revenue in INR (number),
              "recommendedChannel": "WhatsApp" | "Email" | "SMS",
              "predictedOpenRate": predicted open percentage (number),
              "predictedConversion": predicted conversion percentage (number),
              "segment": "name of target cohort segment"
            },
            "suggestions": [
              "up to 3 suggested user prompt choices"
            ]
          }
          IMPORTANT: Return ONLY a valid JSON block. Do not wrap it in markdown code blocks like \`\`\`json.`;

          const result = await model.generateContent([
            { text: systemPrompt },
            { text: `User request: ${message}` }
          ]);
          const responseText = result.response.text().trim();
          const cleaned = responseText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          const parsed = JSON.parse(cleaned);
          return NextResponse.json(parsed);
        } catch (err) {
          console.error("Gemini serverless strategist error, falling back:", err);
        }
      }

      // Fallback
      if (msg.includes('coffee') || msg.includes('repeat purchase')) {
        const coffeeCount = customers.filter((c: any) => c.industry === 'Coffee Chain').length;
        return NextResponse.json({
          message: `I analyzed your customer database and found **${coffeeCount} coffee customers** who purchased in the last 90 days.\n\nHere's my recommended strategy:\n\n**Launch a Loyalty Campaign** targeting frequent coffee buyers with a personalized WhatsApp message offering a free upgrade or loyalty points.\n\n**Why WhatsApp?** Your coffee segment has a 34% higher open rate on WhatsApp vs. email, and 2.3x better conversion on mobile.`,
          intelligence: {
            audienceSize: coffeeCount,
            avgSpend: 3200,
            customerValue: 'Medium-High',
            predictedRevenue: coffeeCount * 320,
            recommendedChannel: 'WhatsApp',
            predictedOpenRate: 68,
            predictedConversion: 9.2,
            segment: 'Coffee Loyalists',
          },
          suggestions: [
            'Create loyalty points campaign',
            'Bundle offer: Buy 3 get 1 free',
            'Early access to seasonal menu',
          ],
        });
      }

      return NextResponse.json({
        message: `I've analyzed your customer database of **${totalCustomers} customers** with an average lifetime value of **₹${avgSpendVal.toLocaleString('en-IN')}**.\n\nBased on current engagement patterns, I see **3 key opportunities**:\n\n1. **Win-back campaign** for inactive high-value customers (highest ROI)\n2. **VIP loyalty program** for top spenders (38% of your revenue)\n3. **WhatsApp first strategy** — your audience is 2.3x more responsive on WhatsApp\n\nTell me more about your specific goal and I'll create a detailed campaign strategy.`,
        intelligence: {
          audienceSize: totalCustomers,
          avgSpend: avgSpendVal,
          customerValue: 'Mixed',
          predictedRevenue: totalCustomers * 800,
          recommendedChannel: 'WhatsApp',
          predictedOpenRate: 62,
          predictedConversion: 7.4,
          segment: 'All Customers',
        },
        suggestions: [
          'Bring back customers inactive for 60+ days',
          'Boost repeat purchases from top customers',
          'Launch a seasonal campaign for fashion segment',
        ],
      });
    }

    // 7. POST /api/ai/segment
    if (path === 'ai/segment') {
      const { query } = body;
      const q = (query || '').toLowerCase();

      const allCustomers = await fetchFromInsForge('customers?limit=1000');
      const allOrders = await fetchFromInsForge('orders?limit=5000');
      allCustomers.forEach((c: any) => {
        c.orders = allOrders.filter((o: any) => o.customer_id === c.id);
      });

      const matching = filterCustomersByQuery(allCustomers, q);
      const previewCustomers = matching.slice(0, 5).map((c: any) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        city: c.city,
        total_spent: c.total_spent
      }));

      const client = getGeminiClient();
      if (client) {
        try {
          const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });
          const systemPrompt = `You are a database segmentation assistant. Translate natural language queries into segment details.
          Return a JSON object with this exact structure:
          {
            "segmentName": "A concise title describing the segment",
            "audienceSize": estimated matching count (number),
            "filters": { any filter properties },
            "avgSpend": estimated average spend in INR (number),
            "revenueOpportunity": estimated revenue opportunity in INR (number),
            "engagementScore": "engagement score between 0.0 and 1.0, e.g. 0.82",
            "recommendedChannel": "whatsapp" | "email" | "sms"
          }
          Ensure you return ONLY a valid JSON object. Do not wrap it in markdown code blocks like \`\`\`json.`;

          const result = await model.generateContent([
            { text: systemPrompt },
            { text: `Query: ${query}` }
          ]);
          const responseText = result.response.text().trim();
          const cleaned = responseText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          const parsed = JSON.parse(cleaned);
          
          return NextResponse.json({
            ...parsed,
            audienceSize: matching.length,
            previewCustomers
          });
        } catch (err) {
          console.error("Gemini segment error, falling back:", err);
        }
      }

      // Fallback
      let segmentName = 'Custom Segment';
      let filters: any = {};
      if (q.includes('spent') || q.includes('spend')) {
        const match = q.match(/₹?(\d+)/);
        const amount = match ? parseInt(match[1]) : 5000;
        filters.minSpend = amount;
        segmentName = `High Spenders (₹${amount.toLocaleString('en-IN')}+)`;
      } else {
        segmentName = 'All Customers';
      }

      return NextResponse.json({
        segmentName,
        audienceSize: matching.length,
        filters,
        previewCustomers,
        avgSpend: Math.round(matching.reduce((a, b) => a + b.total_spent, 0) / (matching.length || 1)),
        revenueOpportunity: matching.length * 3200,
        engagementScore: matching.length > 0 ? (matching.reduce((a, b) => a + b.engagement_score, 0) / matching.length).toFixed(2) : '0.00',
        recommendedChannel: matching.length < 100 ? 'whatsapp' : 'email',
      });
    }

    // 8. POST /api/ai/campaign
    if (path === 'ai/campaign') {
      const { goal, audience, tone = 'friendly' } = body;

      const client = getGeminiClient();
      if (client) {
        try {
          const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });
          const systemPrompt = `You are an expert copywriter. Generate high-converting campaign copy.
          You MUST return a JSON object with this exact structure:
          {
            "name": "Campaign Name",
            "subject": "Email subject line (only used if channel is email)",
            "message": "The message body copy. You MUST include the '{name}' placeholder where you want the customer name to be substituted (e.g., 'Hey {name} 👋'). You can also use '{city}' or '{total_spent}' if appropriate.",
            "cta": "Call to action text",
            "channel": "whatsapp" | "email" | "sms",
            "predictedOpenRate": predicted open percentage (number),
            "predictedCTR": predicted click-through percentage (number),
            "predictedConversion": predicted conversion percentage (number)
          }
          Ensure you return ONLY a valid JSON object. Do not wrap it in markdown code blocks like \`\`\`json.`;

          const result = await model.generateContent([
            { text: systemPrompt },
            { text: `Goal: ${goal}, Audience Segment: ${audience}, Tone: ${tone}` }
          ]);
          const responseText = result.response.text().trim();
          const cleaned = responseText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          const parsed = JSON.parse(cleaned);
          return NextResponse.json(parsed);
        } catch (err) {
          console.error("Gemini campaign copywriter error, falling back:", err);
        }
      }

      // Fallback
      return NextResponse.json({
        name: 'Win-Back Special',
        subject: 'We miss you — here\'s something special 💜',
        message: `Hi {name} 👋\n\nWe've noticed you haven't visited us in a while, and we miss you!\n\nAs a valued customer, we'd love to welcome you back with an exclusive offer:\n\n✨ 20% OFF your next purchase\n🎁 Free gift with orders above ₹1,500\n\nUse code: COMEBACK20\n⏰ Offer expires in 48 hours\n\nShop now →`,
        cta: 'Claim My Offer',
        channel: 'whatsapp',
        predictedOpenRate: 64,
        predictedCTR: 18,
        predictedConversion: 8.2,
      });
    }

    // 9. POST /api/ai/insights
    if (path === 'ai/insights') {
      const { campaignId } = body;
      const campaigns = await fetchFromInsForge(`campaigns?id=eq.${campaignId}`);
      const campaign = campaigns?.[0];
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
      }

      const communications = await fetchFromInsForge(`communications?campaign_id=eq.${campaignId}&limit=5000`);
      const stats = { sent: communications.length, delivered: 0, opened: 0, clicked: 0, converted: 0, failed: 0 };
      communications.forEach((c: any) => {
        if (['delivered', 'opened', 'clicked', 'converted'].includes(c.status)) stats.delivered++;
        if (['opened', 'clicked', 'converted'].includes(c.status)) stats.opened++;
        if (['clicked', 'converted'].includes(c.status)) stats.clicked++;
        if (c.status === 'converted') stats.converted++;
        if (c.status === 'failed') stats.failed++;
      });

      const client = getGeminiClient();
      if (client) {
        try {
          const model = client.getGenerativeModel({ model: 'gemini-1.5-flash' });
          const systemPrompt = `You are a CRM campaign performance analyst. Read this campaign execution dataset and write a brief analytical post-mortem summary.
          Campaign name: "${campaign.name}"
          Channel: "${campaign.channel}"
          Execution Stats:
          - Messages Sent: ${stats.sent}
          - Messages Delivered: ${stats.delivered}
          - Messages Opened: ${stats.opened}
          - Messages Clicked: ${stats.clicked}
          - Conversions: ${stats.converted}
          - Failures: ${stats.failed}
          
          You MUST return a JSON object with this exact structure:
          {
            "summary": "${campaign.name}",
            "whatWorked": ["list of 3 key successes based on the metrics"],
            "whatDidntWork": ["list of 2 dropoffs or channels issues"],
            "audienceLearnings": ["2 insights about user engagement response"],
            "channelLearnings": ["2 insights on the channel performance"],
            "recommendations": ["3 strategic next steps for future campaigns"],
            "revenueOpportunity": {
              "amount": estimated potential follow-up revenue in INR (number),
              "description": "Short proposal for a high-ROI follow-up campaign"
            }
          }
          Ensure you return ONLY a valid JSON object. Do not wrap it in markdown code blocks like \`\`\`json.`;

          const result = await model.generateContent([
            { text: systemPrompt }
          ]);
          const responseText = result.response.text().trim();
          const cleaned = responseText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
          const parsed = JSON.parse(cleaned);
          return NextResponse.json(parsed);
        } catch (err) {
          console.error("Gemini insights generation error, falling back:", err);
        }
      }

      // Fallback
      return NextResponse.json({
        summary: campaign.name,
        whatWorked: [
          'WhatsApp outperformed Email by 42% in open rates',
          'Customers in Chennai generated the highest engagement (2.1x avg)',
          'Morning delivery (9–11am) drove 34% higher CTR',
        ],
        whatDidntWork: [
          'SMS channel had 40% lower engagement vs projected',
          'Weekend sends performed 18% below weekday average',
        ],
        audienceLearnings: [
          'Segment "High Value At Risk" converts 3x better with urgency messaging',
          '18–28 age group: WhatsApp is 2.4x more effective',
        ],
        channelLearnings: [
          'WhatsApp: Best for urgency and personal offers',
          'Email: Best for visual-rich content and long-form',
        ],
        recommendations: [
          'Follow-up campaign within 7 days for non-converters',
          'Create a WhatsApp-first strategy for ages 18–35',
        ],
        revenueOpportunity: {
          amount: 22000,
          description: 'Estimated additional revenue from recommended follow-up campaign',
        },
      });
    }

    // 10. POST /api/opportunities
    if (path === 'opportunities') {
      const { type, audience, potentialRevenue, priority, channel, suggestedCampaign } = body;
      if (!type || !audience || potentialRevenue === undefined || !priority || !channel || !suggestedCampaign) {
        return NextResponse.json({ error: 'Missing required opportunity fields' }, { status: 400 });
      }

      const uuid = 'opp_' + Math.random().toString(36).substring(2, 15);
      const newOpp = {
        id: uuid,
        type,
        audience,
        potentialrevenue: parseFloat(potentialRevenue),
        priority,
        channel,
        suggestedcampaign: suggestedCampaign,
        created_at: new Date().toISOString()
      };

      await fetchFromInsForge('opportunities', {
        method: 'POST',
        body: JSON.stringify([newOpp])
      });

      return NextResponse.json({
        id: newOpp.id,
        type: newOpp.type,
        audience: newOpp.audience,
        potentialRevenue: newOpp.potentialrevenue,
        priority: newOpp.priority,
        channel: newOpp.channel,
        suggestedCampaign: newOpp.suggestedcampaign,
        created_at: newOpp.created_at
      }, { status: 201 });
    }

    // 11. POST /api/insights/weekly
    if (path === 'insights/weekly') {
      const { week_start, summary, revenue } = body;
      if (!week_start || !summary || revenue === undefined) {
        return NextResponse.json({ error: 'Missing required weekly report fields' }, { status: 400 });
      }

      const uuid = 'rep_' + Math.random().toString(36).substring(2, 15);
      const newReport = {
        id: uuid,
        week_start: new Date(week_start).toISOString(),
        summary,
        revenue: parseFloat(revenue),
        created_at: new Date().toISOString()
      };

      await fetchFromInsForge('weekly_reports', {
        method: 'POST',
        body: JSON.stringify([newReport])
      });

      return NextResponse.json(newReport, { status: 201 });
    }

    return NextResponse.json({ error: 'Endpoint not found' }, { status: 404 });
  } catch (error: any) {
    console.error('API POST route error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}

// DELETE Route handlers
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  try {
    const { path: pathSegments } = await params;
    const path = pathSegments?.join('/') || '';

    // 1. DELETE /api/campaigns/:id
    if (path.startsWith('campaigns/')) {
      const id = path.split('/')[1];
      const campaigns = await fetchFromInsForge(`campaigns?id=eq.${id}`);
      const campaign = campaigns?.[0];
      if (!campaign) {
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
      }

      if (campaign.status === 'active') {
        campaign.status = 'cancelled';
        await fetchFromInsForge(`campaigns?id=eq.${id}`, {
          method: 'PATCH',
          body: JSON.stringify(formatRecord('Campaign', campaign))
        });
        return NextResponse.json({ success: true, message: 'Campaign cancelled', campaign });
      } else {
        // PostgREST cascade deletes communications and events automatically due to foreign key constraints!
        await fetchFromInsForge(`campaigns?id=eq.${id}`, {
          method: 'DELETE'
        });
        return NextResponse.json({ success: true, message: 'Campaign deleted' });
      }
    }

    // 2. DELETE /api/segments/:id
    if (path.startsWith('segments/')) {
      const id = path.split('/')[1];
      const segments = await fetchFromInsForge(`segments?id=eq.${id}`);
      if (!segments || segments.length === 0) {
        return NextResponse.json({ error: 'Segment not found' }, { status: 404 });
      }

      await fetchFromInsForge(`segments?id=eq.${id}`, {
        method: 'DELETE'
      });
      return NextResponse.json({ success: true, message: 'Segment deleted' });
    }

    // 3. DELETE /api/opportunities/:id
    if (path.startsWith('opportunities/')) {
      const id = path.split('/')[1];
      const opportunities = await fetchFromInsForge(`opportunities?id=eq.${id}`);
      if (!opportunities || opportunities.length === 0) {
        return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
      }

      await fetchFromInsForge(`opportunities?id=eq.${id}`, {
        method: 'DELETE'
      });
      return NextResponse.json({ success: true, message: 'Opportunity deleted' });
    }

    // 4. DELETE /api/insights/weekly/:id
    if (path.startsWith('insights/weekly/')) {
      const id = path.split('/').pop() || '';
      const reports = await fetchFromInsForge(`weekly_reports?id=eq.${id}`);
      if (!reports || reports.length === 0) {
        return NextResponse.json({ error: 'Weekly report not found' }, { status: 404 });
      }

      await fetchFromInsForge(`weekly_reports?id=eq.${id}`, {
        method: 'DELETE'
      });
      return NextResponse.json({ success: true, message: 'Weekly report deleted' });
    }

    return NextResponse.json({ error: 'Endpoint not found' }, { status: 404 });
  } catch (error: any) {
    console.error('API DELETE route error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}

// OPTIONS for CORS (Preflight checks)
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
