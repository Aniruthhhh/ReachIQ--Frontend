import { Router } from 'express';
import { prisma } from '../index';

const router = Router();

const CITIES = ['Chennai', 'Bangalore', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune'];
const INDUSTRIES = ['Coffee Chain', 'Fashion Brand', 'Beauty Brand', 'D2C Brand'];
const GENDERS = ['Male', 'Female'];
const CHANNELS = ['whatsapp', 'email', 'sms'];
const CATEGORIES = ['Coffee', 'Fashion', 'Beauty', 'Accessories', 'Skincare', 'Lifestyle'];

const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Aisha', 'Akash', 'Ananya', 'Arjun', 'Divya', 'Ishaan',
  'Kavya', 'Kiran', 'Meera', 'Nisha', 'Priya', 'Rahul', 'Riya', 'Rohan',
  'Sakshi', 'Sanjay', 'Sara', 'Shiva', 'Sneha', 'Suresh', 'Tanvi', 'Vikram',
  'Vishal', 'Yasmin', 'Zara', 'Arun', 'Deepa', 'Harish', 'Jaya', 'Layla',
  'Mohan', 'Neha', 'Om', 'Pooja', 'Raj', 'Seema', 'Tara', 'Uma',
];
const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Singh', 'Kumar', 'Gupta', 'Mehta', 'Joshi',
  'Nair', 'Rao', 'Reddy', 'Iyer', 'Pillai', 'Menon', 'Krishnan', 'Bhat',
  'Hegde', 'Desai', 'Shah', 'Agarwal', 'Malhotra', 'Kapoor', 'Chopra', 'Bajaj',
];

router.post('/reset-db', async (req, res) => {
  try {
    // 1. Delete all existing data
    await prisma.event.deleteMany();
    await prisma.communication.deleteMany();
    await prisma.campaign.deleteMany();
    await prisma.order.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.segment.deleteMany();

    // 2. Create 100 new customers
    const customerData = [];
    for (let i = 0; i < 100; i++) {
      const first = FIRST_NAMES[i % FIRST_NAMES.length];
      const last = LAST_NAMES[i % LAST_NAMES.length];
      const city = CITIES[i % CITIES.length];
      const industry = INDUSTRIES[i % INDUSTRIES.length];
      const gender = GENDERS[i % GENDERS.length];
      
      customerData.push({
        name: `${first} ${last}`,
        email: `${first.toLowerCase()}.${last.toLowerCase()}${i}@gmail.com`,
        phone: `+9198765${i.toString().padStart(5, '0')}`,
        city,
        age: 20 + (i % 35),
        gender,
        industry,
        total_spent: 1000 + (i * 450),
        engagement_score: parseFloat((0.1 + (i * 0.009)).toFixed(2)),
        last_purchase: new Date(Date.now() - (i % 10) * 10 * 24 * 60 * 60 * 1000)
      });
    }
    await prisma.customer.createMany({ data: customerData });
    const customers = await prisma.customer.findMany();

    // 3. Create orders
    const orderData = [];
    for (const c of customers) {
      const orderCount = 1 + (c.name.charCodeAt(0) % 4);
      for (let j = 0; j < orderCount; j++) {
        orderData.push({
          customer_id: c.id,
          amount: parseFloat((500 + (j * 350)).toFixed(2)),
          category: CATEGORIES[j % CATEGORIES.length],
          created_at: new Date(Date.now() - j * 5 * 24 * 60 * 60 * 1000),
        });
      }
    }
    await prisma.order.createMany({ data: orderData });

    // 4. Create default segments
    const segments = await prisma.segment.createManyAndReturn({
      data: [
        { name: 'High Value At Risk', description: "Customers with high spend who haven't purchased in 60+ days", query: 'total_spent > 10000 AND days_since_purchase > 60' },
        { name: 'Dormant Customers', description: 'Customers inactive for 90+ days', query: 'days_since_purchase > 90' },
        { name: 'VIP Customers', description: 'Top 10% spenders with high engagement', query: 'total_spent > 25000 AND engagement_score > 0.7' },
        { name: 'Frequent Buyers', description: 'Customers with 5+ orders in last 90 days', query: 'order_count_90d >= 5' },
        { name: 'Recent Buyers', description: 'Customers who purchased in last 30 days', query: 'days_since_purchase < 30' },
        { name: 'Coupon Users', description: 'Customers who respond to discount offers', query: 'coupon_usage_count > 0' },
      ],
    });

    // 5. Create completed campaigns
    await prisma.campaign.createMany({
      data: [
        { name: 'Win-Back Winter Campaign', segment_id: segments[0].id, channel: 'whatsapp', message: 'Hi {name}! We miss you. Get 20% off with code COMEBACK20.', status: 'completed', launched_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) },
        { name: 'VIP Exclusive Offer', segment_id: segments[2].id, channel: 'email', message: 'Dear {name}, enjoy early access to our seasonal collection.', status: 'completed', launched_at: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
        { name: 'Loyalty Boost Q4', segment_id: segments[1].id, channel: 'sms', message: 'Hi {name}, you have loyalty points waiting. Redeem now!', status: 'completed', launched_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) },
      ]
    });

    // 6. Create communications and event logs for completed campaigns
    const completedCampaigns = await prisma.campaign.findMany({ where: { status: 'completed' } });
    for (const camp of completedCampaigns) {
      const slice = customers.slice(0, 25);
      for (const c of slice) {
        const isConverted = c.name.charCodeAt(0) % 4 === 0;
        const isClicked = isConverted || c.name.charCodeAt(0) % 2 === 0;
        let status = 'delivered';
        if (isConverted) status = 'converted';
        else if (isClicked) status = 'clicked';
        
        await prisma.communication.create({
          data: {
            campaign_id: camp.id,
            customer_id: c.id,
            status,
            channel: camp.channel,
            sent_at: camp.launched_at,
            events: {
              create: [
                { event_type: 'sent', timestamp: camp.launched_at || new Date() },
                { event_type: 'delivered', timestamp: camp.launched_at || new Date() },
                ...(isClicked ? [{ event_type: 'opened', timestamp: camp.launched_at || new Date() }, { event_type: 'clicked', timestamp: camp.launched_at || new Date() }] : []),
                ...(isConverted ? [{ event_type: 'converted', timestamp: camp.launched_at || new Date() }] : []),
              ]
            }
          }
        });
      }
    }

    res.json({ success: true, message: 'Database reset and re-seeded successfully' });
  } catch (error: any) {
    console.error('Reset db error:', error);
    res.status(500).json({ error: error.message || 'Failed to reset database' });
  }
});

// GET /api/analytics/overview - KPI cards
router.get('/overview', async (req, res) => {
  const [totalCustomers, totalCampaigns, activeCampaigns, recentEvents] = await Promise.all([
    prisma.customer.count(),
    prisma.campaign.count(),
    prisma.campaign.count({ where: { status: 'active' } }),
    prisma.event.count({ where: { event_type: 'converted' } }),
  ]);

  // Revenue influenced = converted * avg order value
  const avgOrder = await prisma.order.aggregate({ _avg: { amount: true } });
  const revenueInfluenced = recentEvents * (avgOrder._avg.amount || 2500);

  // Conversion rate
  const totalComms = await prisma.communication.count();
  const converted = await prisma.communication.count({ where: { status: 'converted' } });
  const conversionRate = totalComms > 0 ? ((converted / totalComms) * 100).toFixed(1) : '0';

  // AI opportunities
  const highValueAtRisk = await prisma.customer.count({
    where: {
      total_spent: { gt: 10000 },
      last_purchase: { lt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000) },
    },
  });

  const dormant = await prisma.customer.count({
    where: {
      last_purchase: { lt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
    },
  });

  res.json({
    kpis: {
      totalCustomers,
      activeCampaigns,
      revenueInfluenced: Math.round(revenueInfluenced),
      conversionRate: parseFloat(conversionRate),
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
        description: 'Top 10% spenders haven\'t received a campaign in 30 days',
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
});

// GET /api/analytics/campaigns - all campaign analytics
router.get('/campaigns', async (req, res) => {
  const { days = '30' } = req.query;
  const since = new Date(Date.now() - parseInt(days as string) * 24 * 60 * 60 * 1000);

  const campaigns = await prisma.campaign.findMany({
    where: { created_at: { gte: since } },
    include: {
      _count: { select: { communications: true } },
    },
  });

  const enriched = await Promise.all(campaigns.map(async (campaign) => {
    const stats = await prisma.communication.groupBy({
      by: ['status'],
      where: { campaign_id: campaign.id },
      _count: { status: true },
    });
    const statMap: Record<string, number> = {};
    stats.forEach(s => { statMap[s.status] = s._count.status; });
    const total = campaign._count.communications || 1;

    const delivered = (statMap['delivered'] || 0) + (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0);
    const opened = (statMap['opened'] || 0) + (statMap['clicked'] || 0) + (statMap['converted'] || 0);
    const clicked = (statMap['clicked'] || 0) + (statMap['converted'] || 0);
    const converted = statMap['converted'] || 0;

    return {
      id: campaign.id,
      name: campaign.name,
      channel: campaign.channel,
      status: campaign.status,
      sent: total,
      delivered,
      opened,
      clicked,
      converted,
      openRate: parseFloat(((opened / total) * 100).toFixed(1)),
      clickRate: parseFloat(((clicked / total) * 100).toFixed(1)),
      conversionRate: parseFloat(((converted / total) * 100).toFixed(1)),
      revenueInfluenced: converted * 2800,
    };
  }));

  res.json(enriched);
});

// GET /api/analytics/channel-comparison
router.get('/channel-comparison', async (req, res) => {
  const channelStats = await prisma.communication.groupBy({
    by: ['channel', 'status'],
    _count: { status: true },
  });

  const channels: Record<string, any> = {};
  channelStats.forEach(({ channel, status, _count }) => {
    if (!channels[channel]) channels[channel] = { channel, sent: 0, delivered: 0, opened: 0, clicked: 0, converted: 0 };
    channels[channel].sent += _count.status;
    if (['delivered', 'opened', 'clicked', 'converted'].includes(status)) channels[channel].delivered += _count.status;
    if (['opened', 'clicked', 'converted'].includes(status)) channels[channel].opened += _count.status;
    if (['clicked', 'converted'].includes(status)) channels[channel].clicked += _count.status;
    if (status === 'converted') channels[channel].converted += _count.status;
  });

  res.json(Object.values(channels).map((c: any) => ({
    ...c,
    openRate: c.sent > 0 ? parseFloat(((c.opened / c.sent) * 100).toFixed(1)) : 0,
    clickRate: c.sent > 0 ? parseFloat(((c.clicked / c.sent) * 100).toFixed(1)) : 0,
    conversionRate: c.sent > 0 ? parseFloat(((c.converted / c.sent) * 100).toFixed(1)) : 0,
  })));
});

// GET /api/analytics/trends - engagement trends over time
router.get('/trends', async (req, res) => {
  const { days = '30' } = req.query;
  const numDays = parseInt(days as string);

  const trends = [];
  for (let i = numDays; i >= 0; i -= Math.max(1, Math.floor(numDays / 10))) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const dayStart = new Date(date.setHours(0, 0, 0, 0));
    const dayEnd = new Date(date.setHours(23, 59, 59, 999));

    const [sent, opened, converted] = await Promise.all([
      prisma.event.count({ where: { event_type: 'sent', timestamp: { gte: dayStart, lte: dayEnd } } }),
      prisma.event.count({ where: { event_type: 'opened', timestamp: { gte: dayStart, lte: dayEnd } } }),
      prisma.event.count({ where: { event_type: 'converted', timestamp: { gte: dayStart, lte: dayEnd } } }),
    ]);

    trends.push({
      date: dayStart.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
      sent,
      opened,
      converted,
      revenue: converted * 2800,
    });
  }

  res.json(trends);
});

export default router;
