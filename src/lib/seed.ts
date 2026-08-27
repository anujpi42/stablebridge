import type {
  ApiKey, ApiRequestLog, AuditEntry, Balance, BatchRow, Beneficiary, BulkBatch,
  BatchTemplate, ConsoleAlert, Corridor, DocumentRequest, FeeReconLine, FxRate,
  Hold, NotificationPreference, Organisation, Payout, PayoutStatus, PayoutType,
  ReconItem, Report, ReportSchedule, SavedView, ScreeningHit, Sender,
  SettlementBatch, StatementEntry, StoredDocument, TeamMember, TimelineEvent,
  VirtualAccount, WebhookDelivery, WebhookEndpoint,
} from '../types';
import { CORRIDORS } from '../types';
import type { ChainLeg, CustodyWallet, OtcFill } from '../types/internal';
import { buildRateArchive, rateOn } from './fx';
import { buildBreakdown } from './money';
import { generateUtr, lookupIfsc, purposeCodeFor, selectRail } from './banking';
import { apiKeySecret, ipAddress, signingSecret, supportRef } from './ids';
import { toIsoDate } from './time';

const now = Date.now();
const ago = (ms: number) => new Date(now - ms).toISOString();
const HOUR = 3600_000;
const DAY = 86_400_000;

const OWNER = 'anuj@pi42.com';

// ─── Organisation ────────────────────────────────────────────────────────────
export function seedOrganisation(): Organisation {
  return {
    id: 'org_northbeam',
    legalName: 'Northbeam Financial Services Inc.',
    displayName: 'Northbeam',
    email: 'ops@northbeam.io',
    phone: '+1 415 555 0142',
    country: 'US',
    website: 'https://northbeam.io',
    entityType: 'Licensed Money Services Business',
    corridorsEnabled: ['US_IN', 'AE_IN'],
    tier: 'growth',
    kybStatus: 'approved',
    kybSections: [
      {
        id: 'kyb_entity', label: 'Entity details',
        description: 'Legal name, registration, addresses and structure.',
        status: 'approved',
        requiredDocuments: ['Certificate of incorporation', 'Proof of registered address'],
        uploadedDocuments: [doc('incorporation', 'northbeam-coi.pdf', 412_000)],
        updatedAt: ago(28 * DAY), updatedBy: OWNER,
      },
      {
        id: 'kyb_licences', label: 'Licences and registrations',
        description: 'MSB registration and state money transmitter licences.',
        status: 'approved',
        requiredDocuments: ['FinCEN MSB registration', 'State MTL schedule'],
        uploadedDocuments: [doc('licence', 'fincen-msb-registration.pdf', 268_000)],
        updatedAt: ago(27 * DAY), updatedBy: 'sara@northbeam.io',
      },
      {
        id: 'kyb_ubo', label: 'Ownership and control',
        description: 'Beneficial owners above 25% and control persons.',
        status: 'approved',
        requiredDocuments: ['UBO declaration', 'Director identity documents'],
        uploadedDocuments: [doc('ubo_declaration', 'ubo-declaration-signed.pdf', 190_000)],
        updatedAt: ago(26 * DAY), updatedBy: 'sara@northbeam.io',
      },
      {
        id: 'kyb_financials', label: 'Financials',
        description: 'Audited statements and expected volumes.',
        status: 'needs_attention',
        attentionReason:
          'The uploaded bank statement covers October–December. We need the three most recent consecutive months, so January is missing. Upload January and this section clears automatically.',
        requiredDocuments: ['Three months of bank statements', 'Latest audited accounts'],
        uploadedDocuments: [doc('bank_statement', 'northbeam-statements-oct-dec.pdf', 1_240_000)],
        updatedAt: ago(3 * DAY), updatedBy: 'rahul@northbeam.io',
      },
    ],
    sandboxPayoutsCompleted: ['first_party', 'third_party'],
    productionEnabled: true,
    brandColor: '#1E3A5F',
    createdAt: ago(30 * DAY),
    limits: {
      perTransaction: 50_000,
      daily: 500_000,
      makerCheckerThreshold: 25_000,
      currency: 'USD',
    },
    feeSchedule: {
      percentage: 0.0045,
      fixedFee: 0.30,
      currency: 'USD',
      tierLabel: 'Growth — 0.45% + $0.30 per payout',
    },
  };
}

function doc(kind: StoredDocument['kind'], fileName: string, sizeBytes: number): StoredDocument {
  return {
    id: `doc_${fileName.replace(/\W/g, '')}`,
    kind, fileName, sizeBytes,
    mimeType: fileName.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
    uploadedAt: ago(20 * DAY),
    uploadedBy: OWNER,
  };
}

// ─── Senders ─────────────────────────────────────────────────────────────────
export function seedSenders(): Sender[] {
  const mk = (
    i: number, name: string, email: string, corridor: Corridor,
    kycStatus: Sender['kycStatus'], kycPath: Sender['kycPath'],
    entityType: Sender['entityType'], extra: Partial<Sender> = {},
  ): Sender => {
    const cur = CORRIDORS[corridor].sendCurrency;
    return {
      id: `snd_${String(i).padStart(3, '0')}`,
      partnerRef: `NB-USR-${1000 + i}`,
      name, email,
      phone: corridor === 'US_IN' ? `+1 415 555 01${String(i).padStart(2, '0')}` : `+971 50 555 0${String(i).padStart(3, '0')}`,
      country: CORRIDORS[corridor].originCountry,
      corridor, entityType,
      kycStatus, kycPath,
      kycSubmittedAt: kycStatus === 'not_started' ? undefined : ago((10 - i) * DAY),
      kycDecidedAt: ['approved', 'rejected'].includes(kycStatus) ? ago((10 - i) * DAY + 2 * HOUR) : undefined,
      kycExpiresAt: kycStatus === 'approved' ? new Date(now + 300 * DAY).toISOString() : undefined,
      identity: {
        documentType: corridor === 'US_IN' ? 'US Passport' : 'Emirates ID',
        documentNumber: corridor === 'US_IN' ? `5${Math.floor(Math.random() * 9e7 + 1e7)}` : `784-1988-${Math.floor(Math.random() * 9e6 + 1e6)}-1`,
        dateOfBirth: `19${75 + i}-0${(i % 9) + 1}-1${i % 9}`,
        addressLine: corridor === 'US_IN' ? `${100 + i * 7} Valencia Street, Apt ${i}B` : `Villa ${i * 3}, Jumeirah 2`,
        city: corridor === 'US_IN' ? 'San Francisco' : 'Dubai',
        postalCode: corridor === 'US_IN' ? '94103' : '00000',
      },
      documents: [],
      screeningStatus: 'clear',
      limits: {
        perTransaction: entityType === 'business' ? 50_000 : 10_000,
        daily: entityType === 'business' ? 200_000 : 25_000,
        monthly: entityType === 'business' ? 1_000_000 : 100_000,
        utilisedDaily: 0,
        utilisedMonthly: 0,
        currency: cur,
      },
      totalSent: 0,
      payoutCount: 0,
      createdAt: ago((12 - i) * DAY),
      ...extra,
    };
  };

  const senders: Sender[] = [
    mk(1, 'Arjun Mehta', 'arjun.mehta@gmail.com', 'US_IN', 'approved', 'embed', 'individual'),
    mk(2, 'Priya Raghunathan', 'priya.r@outlook.com', 'US_IN', 'approved', 'embed', 'individual'),
    mk(3, 'Halcyon Robotics LLC', 'ap@halcyonrobotics.com', 'US_IN', 'approved', 'shared', 'business', {
      sharedKycPayload: {
        submittedFields: ['legal_name', 'ein', 'registered_address', 'control_person', 'ubo_list'],
        submittedAt: ago(9 * DAY),
        onRampDecision: 'approved',
        onRampDecidedAt: ago(9 * DAY + 4 * HOUR),
        onRampReference: 'ONR-KYB-88213',
      },
    }),
    mk(4, 'Fatima Al Suwaidi', 'fatima.as@icloud.com', 'AE_IN', 'approved', 'embed', 'individual'),
    mk(5, 'Deepak Nair', 'deepak.nair@proton.me', 'AE_IN', 'under_review', 'embed', 'individual'),
    mk(6, 'Sana Kapoor', 'sana.kapoor@gmail.com', 'US_IN', 'submitted', 'embed', 'individual'),
    mk(7, 'Vikram Bose', 'vikram.bose@gmail.com', 'US_IN', 'rejected', 'embed', 'individual'),
    mk(8, 'Meridian Payroll Inc.', 'finance@meridianpayroll.com', 'US_IN', 'approved', 'shared', 'business', {
      sharedKycPayload: {
        submittedFields: ['legal_name', 'ein', 'registered_address', 'control_person'],
        submittedAt: ago(14 * DAY),
        onRampDecision: 'approved',
        onRampDecidedAt: ago(14 * DAY + 6 * HOUR),
        onRampReference: 'ONR-KYB-87755',
      },
    }),
    mk(9, 'Rohan Desai', 'rohan.desai@gmail.com', 'AE_IN', 'not_started', 'embed', 'individual'),
    mk(10, 'Ayesha Rahman', 'ayesha.r@gmail.com', 'US_IN', 'expired', 'embed', 'individual'),
  ];

  return senders;
}

// ─── Beneficiaries ───────────────────────────────────────────────────────────
export function seedBeneficiaries(): Beneficiary[] {
  const rows: [string, string, string, string?][] = [
    ['Lakshmi Mehta', '50100234567890', 'HDFC0001234', 'Mother'],
    ['Arjun Mehta', '50100987654321', 'HDFC0001234', 'Self'],
    ['Raghunathan Family Trust', '00021560089123', 'ICIC0000215', 'Family'],
    ['Sundaram Precision Pvt Ltd', '91120045567788', 'SBIN0009112', undefined],
    ['Kavya Reddy', '38900123445566', 'UTIB0003890', 'Sister'],
    ['Meena Iyer', '77650098123456', 'KKBK0007765', 'Employee'],
    ['Suresh Babu', '11230456789012', 'PUNB0001123', 'Contractor'],
    ['Ananya Krishnan', '66540012398745', 'IDFB0006654', 'Vendor'],
    ['Rakesh Sharma', '20340567891234', 'BARB0002034', 'Employee'],
    ['Nithya Balan', '45670012345678', 'CNRB0004567', 'Employee'],
  ];

  return rows.map(([name, accountNumber, ifsc, relationship], i) => {
    const branch = lookupIfsc(ifsc);
    // One deliberate name mismatch and one unverified, so those states are visible.
    const state: Beneficiary['verification']['state'] =
      i === 4 ? 'name_mismatch' : i === 8 ? 'unverified' : 'verified';
    return {
      id: `ben_${String(i + 1).padStart(3, '0')}`,
      partnerRef: `NB-BEN-${2000 + i}`,
      name,
      accountNumber,
      ifsc,
      bankName: branch?.bankName ?? 'Unknown Bank',
      branch: branch ? `${branch.branch}, ${branch.city}` : '—',
      relationship,
      verification:
        state === 'verified'
          ? {
              state, nameOnAccount: name, nameMatchScore: 96 + (i % 4),
              verifiedAt: ago((20 - i) * DAY), reference: `PD${9000000000 + i}`,
            }
          : state === 'name_mismatch'
          ? {
              state, nameOnAccount: 'K REDDY KAVYA', nameMatchScore: 67,
              verifiedAt: ago(6 * DAY), reference: `PD${9000000004}`,
            }
          : { state: 'unverified' },
      totalSent: state === 'unverified' ? 0 : [412000, 1860000, 725000, 3240000, 156000, 980000, 445000, 1120000, 0, 268000][i],
      payoutCount: state === 'unverified' ? 0 : [7, 22, 9, 14, 3, 12, 6, 15, 0, 4][i],
      lastUsedAt: state === 'unverified' ? undefined : ago((i + 1) * 2 * DAY),
      changeHistory:
        i === 3
          ? [
              {
                id: 'bch_001',
                at: ago(5 * DAY),
                by: 'priya@northbeam.io',
                field: 'Account number',
                from: '91120045567700',
                to: '91120045567788',
              },
            ]
          : [],
      tags: i === 3 ? ['supplier'] : i >= 5 && i <= 9 ? ['payroll'] : [],
      createdAt: ago((25 - i) * DAY),
      createdBy: OWNER,
    };
  });
}

// ─── Payouts ─────────────────────────────────────────────────────────────────
interface PayoutSpec {
  senderIdx: number;
  beneficiaryIdx: number;
  type: PayoutType;
  amount: number;
  status: PayoutStatus;
  hoursAgo: number;
  corridor: Corridor;
  invoiceRef?: string;
  failureReason?: string;
  batchId?: string;
  tags?: string[];
}

const PAYOUT_SPECS: PayoutSpec[] = [
  { senderIdx: 0, beneficiaryIdx: 0, type: 'third_party', amount: 2400, status: 'paid', hoursAgo: 6, corridor: 'US_IN' },
  { senderIdx: 0, beneficiaryIdx: 1, type: 'first_party', amount: 8500, status: 'paid', hoursAgo: 26, corridor: 'US_IN' },
  { senderIdx: 1, beneficiaryIdx: 2, type: 'third_party', amount: 1200, status: 'processing', hoursAgo: 1, corridor: 'US_IN' },
  { senderIdx: 2, beneficiaryIdx: 3, type: 'business', amount: 42000, status: 'disbursing', hoursAgo: 2, corridor: 'US_IN', invoiceRef: 'HR-INV-2026-0451' },
  { senderIdx: 3, beneficiaryIdx: 4, type: 'third_party', amount: 3200, status: 'on_hold', hoursAgo: 52, corridor: 'AE_IN' },
  { senderIdx: 1, beneficiaryIdx: 2, type: 'third_party', amount: 900, status: 'awaiting_funds', hoursAgo: 0.5, corridor: 'US_IN' },
  { senderIdx: 7, beneficiaryIdx: 5, type: 'business', amount: 5400, status: 'paid', hoursAgo: 50, corridor: 'US_IN', batchId: 'bat_MARCH01', tags: ['payroll'] },
  { senderIdx: 7, beneficiaryIdx: 6, type: 'business', amount: 3100, status: 'paid', hoursAgo: 50, corridor: 'US_IN', batchId: 'bat_MARCH01', tags: ['payroll'] },
  { senderIdx: 7, beneficiaryIdx: 7, type: 'business', amount: 4700, status: 'returned', hoursAgo: 50, corridor: 'US_IN', batchId: 'bat_MARCH01', tags: ['payroll'], failureReason: 'Beneficiary bank rejected the credit: account frozen by the branch.' },
  { senderIdx: 7, beneficiaryIdx: 9, type: 'business', amount: 2900, status: 'paid', hoursAgo: 50, corridor: 'US_IN', batchId: 'bat_MARCH01', tags: ['payroll'] },
  { senderIdx: 2, beneficiaryIdx: 3, type: 'business', amount: 18600, status: 'paid', hoursAgo: 74, corridor: 'US_IN', invoiceRef: 'HR-INV-2026-0448' },
  { senderIdx: 3, beneficiaryIdx: 4, type: 'third_party', amount: 1500, status: 'paid', hoursAgo: 98, corridor: 'AE_IN' },
  { senderIdx: 0, beneficiaryIdx: 0, type: 'third_party', amount: 1800, status: 'failed', hoursAgo: 120, corridor: 'US_IN', failureReason: 'Sender funding window expired before the virtual account was credited.' },
  { senderIdx: 1, beneficiaryIdx: 2, type: 'third_party', amount: 2200, status: 'paid', hoursAgo: 144, corridor: 'US_IN' },
  { senderIdx: 3, beneficiaryIdx: 5, type: 'third_party', amount: 4100, status: 'paid', hoursAgo: 168, corridor: 'AE_IN' },
  { senderIdx: 0, beneficiaryIdx: 1, type: 'first_party', amount: 6200, status: 'paid', hoursAgo: 192, corridor: 'US_IN' },
  { senderIdx: 2, beneficiaryIdx: 3, type: 'business', amount: 27400, status: 'paid', hoursAgo: 216, corridor: 'US_IN', invoiceRef: 'HR-INV-2026-0442' },
  { senderIdx: 1, beneficiaryIdx: 4, type: 'third_party', amount: 700, status: 'cancelled', hoursAgo: 240, corridor: 'US_IN' },
  { senderIdx: 3, beneficiaryIdx: 6, type: 'third_party', amount: 2600, status: 'paid', hoursAgo: 264, corridor: 'AE_IN' },
  { senderIdx: 0, beneficiaryIdx: 0, type: 'third_party', amount: 3300, status: 'refunded', hoursAgo: 288, corridor: 'US_IN', failureReason: 'Returned by the beneficiary bank; funds sent back to the sender.' },
];

function timelineFor(
  status: PayoutStatus, createdAt: number, utr: string | undefined,
  inboundRef: string, failureReason?: string,
): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const push = (s: PayoutStatus, offsetMs: number, extra: Partial<TimelineEvent> = {}) => {
    events.push({
      id: `tl_${s}_${createdAt}_${offsetMs}`,
      status: s,
      at: new Date(createdAt + offsetMs).toISOString(),
      actor: 'system',
      ...extra,
    });
  };

  push('created', 0, { actor: 'user', actorName: OWNER, note: 'Payout created via Console.' });

  if (status === 'cancelled') {
    push('cancelled', 4 * 60_000, { actor: 'user', actorName: OWNER, note: 'Cancelled before funding.' });
    return events;
  }

  push('awaiting_funds', 30_000, { note: 'Funding instructions issued to the sender.' });
  if (status === 'awaiting_funds') return events;

  if (status === 'failed') {
    push('failed', 36 * HOUR, { note: failureReason });
    return events;
  }

  push('funds_received', 42 * 60_000, {
    externalRef: inboundRef,
    externalRefLabel: 'Inbound credit reference',
    note: 'Funds confirmed in the virtual account.',
  });
  if (status === 'funds_received') return events;

  if (status === 'on_hold') {
    push('on_hold', 50 * 60_000, {
      actor: 'system',
      note: 'Screening hit raised against the beneficiary. Awaiting compliance review.',
    });
    return events;
  }

  push('processing', 45 * 60_000, { note: 'Settlement underway.' });
  if (status === 'processing') return events;

  push('disbursing', 52 * 60_000, { note: 'INR payment instruction issued to the beneficiary bank.' });
  if (status === 'disbursing') return events;

  if (status === 'returned' || status === 'refunded') {
    push('returned', 70 * 60_000, { note: failureReason });
    if (status === 'refunded') {
      push('refunded', 26 * HOUR, { note: 'Funds returned to the sender.' });
    }
    return events;
  }

  push('paid', 56 * 60_000, {
    externalRef: utr,
    externalRefLabel: 'UTR',
    note: 'INR credited to the beneficiary account.',
  });
  return events;
}

export function seedPayouts(
  senders: Sender[], beneficiaries: Beneficiary[], archive: FxRate[], org: Organisation,
): Payout[] {
  return PAYOUT_SPECS.map((spec, i) => {
    const sender = senders[spec.senderIdx];
    const ben = beneficiaries[spec.beneficiaryIdx];
    const createdAt = now - spec.hoursAgo * HOUR;
    const rateDate = toIsoDate(new Date(createdAt));
    const fx = rateOn(archive, spec.corridor, rateDate)
      ?? rateOn(archive, spec.corridor, toIsoDate(new Date(createdAt - DAY)))!;

    const money = buildBreakdown({
      sendAmount: spec.amount,
      sendCurrency: CORRIDORS[spec.corridor].sendCurrency,
      rate: fx.rate,
      rateDate: fx.businessDate,
      pi42FeePct: org.feeSchedule.percentage,
      pi42FixedFee: org.feeSchedule.fixedFee,
      partnerFee: Number((spec.amount * 0.002).toFixed(2)),
      tdsPct: 0.001,
    });

    const rail = selectRail(money.netInr, new Date(createdAt)).rail;
    const settled = spec.status === 'paid';
    const utr = settled ? generateUtr() : undefined;
    const inboundRef = `FEDWIRE${String(20260000 + i)}`;

    return {
      id: `po_${['7F3K2QD9','8B2M4XR1','9C5N7YT3','2D8P1ZW5','3E4Q6AV7','4F1R9BU2','5G7S3CX4','6H2T5DY6','7J9U8EZ8','8K3V2FA1','9L6W4GB3','1M8X7HC5','2N4Y1JD7','3P7Z9KE2','4Q2A5LF4','5R8B3MG6','6S1C6NH8','7T5D2PJ1','8U9E4QK3','9V3F8RL5'][i]}`,
      partnerRef: spec.batchId ? `NB-PAY-MAR-${1000 + i}` : `NB-REF-${5000 + i}`,
      corridor: spec.corridor,
      type: spec.type,
      senderId: sender.id,
      senderName: sender.name,
      beneficiaryId: ben.id,
      beneficiaryName: ben.name,
      beneficiaryAccountLast4: ben.accountNumber.slice(-4),
      beneficiaryIfsc: ben.ifsc,
      beneficiaryBank: ben.bankName,
      declaredRelationship: spec.type === 'third_party' ? ben.relationship : undefined,
      money,
      status: spec.status,
      rail,
      railOverridden: false,
      utr,
      inboundRef: ['created', 'awaiting_funds', 'cancelled', 'failed'].includes(spec.status) ? undefined : inboundRef,
      expectedCompletionAt:
        ['processing', 'disbursing', 'funds_received'].includes(spec.status)
          ? new Date(now + 25 * 60_000).toISOString()
          : undefined,
      timeline: timelineFor(spec.status, createdAt, utr, inboundRef, spec.failureReason),
      documents: spec.invoiceRef
        ? [doc('invoice', `${spec.invoiceRef}.pdf`, 88_000 + i * 1000)]
        : [],
      notes: spec.status === 'on_hold'
        ? [{ id: `note_${i}`, body: 'Sender contacted; awaiting proof of relationship before we clear the hit.', by: 'sara@northbeam.io', at: ago(40 * HOUR) }]
        : [],
      screeningStatus: spec.status === 'on_hold' ? 'hit' : 'clear',
      holdIds: spec.status === 'on_hold' ? ['hold_001'] : [],
      invoiceRef: spec.invoiceRef,
      purposeCode: purposeCodeFor(spec.type),
      tags: spec.tags ?? [],
      batchId: spec.batchId,
      failureReason: spec.failureReason,
      createdAt: new Date(createdAt).toISOString(),
      updatedAt: new Date(createdAt + 56 * 60_000).toISOString(),
      createdBy: spec.batchId ? 'system' : OWNER,
    };
  });
}

// ─── Compliance ──────────────────────────────────────────────────────────────
export function seedScreeningHits(): ScreeningHit[] {
  return [
    {
      id: 'shit_001',
      subjectType: 'beneficiary',
      subjectId: 'ben_005',
      subjectName: 'Kavya Reddy',
      list: 'PEP',
      matchStrength: 74,
      matchedFields: ['name', 'country'],
      matchedRecord: {
        name: 'Kavitha Reddy',
        aliases: ['K. Reddy', 'Kavitha R.'],
        dateOfBirth: '1981-03-22',
        country: 'IN',
        listedOn: '2023-11-04',
        reference: 'PEP-IN-44821',
      },
      status: 'open',
      raisedAt: ago(52 * HOUR),
      payoutId: 'po_3E4Q6AV7',
    },
    {
      id: 'shit_002',
      subjectType: 'sender',
      subjectId: 'snd_007',
      subjectName: 'Vikram Bose',
      list: 'ADVERSE_MEDIA',
      matchStrength: 61,
      matchedFields: ['name'],
      matchedRecord: {
        name: 'Vikram Bose',
        aliases: [],
        country: 'IN',
        listedOn: '2024-06-18',
        reference: 'AM-2024-11902',
      },
      status: 'rejected',
      raisedAt: ago(9 * DAY),
      resolvedAt: ago(9 * DAY + 5 * HOUR),
      resolvedBy: 'sara@northbeam.io',
      resolutionReason:
        'Confirmed same individual via date of birth and address. Article describes an active fraud investigation. Onboarding declined.',
    },
    {
      id: 'shit_003',
      subjectType: 'beneficiary',
      subjectId: 'ben_004',
      subjectName: 'Sundaram Precision Pvt Ltd',
      list: 'OFAC_SDN',
      matchStrength: 38,
      matchedFields: ['name'],
      matchedRecord: {
        name: 'Sundaram Trading FZE',
        aliases: ['Sundaram Trading'],
        country: 'AE',
        listedOn: '2022-02-11',
        reference: 'SDN-18844',
      },
      status: 'cleared',
      raisedAt: ago(12 * DAY),
      resolvedAt: ago(12 * DAY + 90 * 60_000),
      resolvedBy: 'sara@northbeam.io',
      resolutionReason:
        'Different entity — ours is an Indian private limited with a distinct CIN and no UAE nexus. Name similarity only.',
    },
    {
      id: 'shit_004',
      subjectType: 'sender',
      subjectId: 'snd_005',
      subjectName: 'Deepak Nair',
      list: 'UN_CONSOLIDATED',
      matchStrength: 55,
      matchedFields: ['name', 'dob'],
      matchedRecord: {
        name: 'Dipak Nair',
        aliases: ['D. Nair'],
        dateOfBirth: '1980-05-15',
        country: 'IN',
        listedOn: '2021-09-30',
        reference: 'UN-KPI-2291',
      },
      status: 'escalated',
      raisedAt: ago(18 * HOUR),
      resolvedAt: ago(16 * HOUR),
      resolvedBy: 'sara@northbeam.io',
      resolutionReason: 'Date of birth is within a year and transliteration is plausible. Escalated to Pi42 compliance for a source-document check.',
    },
  ];
}

export function seedDocumentRequests(): DocumentRequest[] {
  return [
    {
      id: 'dr_001',
      subjectType: 'payout',
      subjectId: 'po_2D8P1ZW5',
      subjectName: 'Halcyon Robotics LLC → Sundaram Precision',
      requestedItems: ['Commercial invoice', 'Purchase order or contract'],
      reason:
        'Payout exceeds $25,000 and is the third to this beneficiary this month. We need the underlying commercial documents for the file.',
      status: 'open',
      raisedAt: ago(20 * HOUR),
      raisedBy: 'compliance@pi42.com',
      dueAt: new Date(now + 4 * DAY).toISOString(),
      uploads: [],
    },
    {
      id: 'dr_002',
      subjectType: 'sender',
      subjectId: 'snd_004',
      subjectName: 'Fatima Al Suwaidi',
      requestedItems: ['Proof of source of funds'],
      reason: 'Cumulative monthly volume crossed the AED 50,000 review threshold.',
      status: 'submitted',
      raisedAt: ago(4 * DAY),
      raisedBy: 'compliance@pi42.com',
      dueAt: new Date(now + 1 * DAY).toISOString(),
      submittedAt: ago(2 * DAY),
      uploads: [doc('bank_statement', 'fatima-salary-certificate.pdf', 320_000)],
    },
    {
      id: 'dr_003',
      subjectType: 'sender',
      subjectId: 'snd_010',
      subjectName: 'Ayesha Rahman',
      requestedItems: ['Refreshed identity document', 'Current proof of address'],
      reason: 'KYC expired on the anniversary of approval. Re-verification required before the next payout.',
      status: 'accepted',
      raisedAt: ago(15 * DAY),
      raisedBy: 'compliance@pi42.com',
      dueAt: ago(8 * DAY),
      submittedAt: ago(12 * DAY),
      resolvedAt: ago(11 * DAY),
      uploads: [doc('id_proof', 'ayesha-passport.jpg', 1_100_000)],
      reviewerNote: 'Documents accepted. Sender re-verification scheduled.',
    },
  ];
}

export function seedHolds(): Hold[] {
  return [
    {
      id: 'hold_001',
      payoutId: 'po_3E4Q6AV7',
      payoutRef: 'po_3E4Q6AV7',
      type: 'compliance',
      reason: 'PEP screening hit on the beneficiary awaiting review.',
      placedAt: ago(52 * HOUR),
      placedBy: 'system',
    },
  ];
}

// ─── Balances & treasury ─────────────────────────────────────────────────────
export function seedBalances(): Balance[] {
  return [
    { currency: 'USD', corridor: 'US_IN', available: 184_250.00, pending: 12_400.00, reserved: 8_000.00, inFlight: 43_200.00 },
    { currency: 'AED', corridor: 'AE_IN', available: 96_300.00, pending: 4_100.00, reserved: 0, inFlight: 3_200.00 },
  ];
}

export function seedVirtualAccounts(): VirtualAccount[] {
  return [
    {
      id: 'va_us',
      corridor: 'US_IN',
      currency: 'USD',
      accountName: 'Pi42 Payments Inc. FBO Northbeam Financial Services',
      accountNumber: '8330214475',
      routingNumber: '021000021',
      swift: 'CHASUS33',
      bankName: 'JPMorgan Chase Bank, N.A.',
      bankAddress: '383 Madison Avenue, New York, NY 10179, United States',
      reference: 'NB-USD-8330',
    },
    {
      id: 'va_ae',
      corridor: 'AE_IN',
      currency: 'AED',
      accountName: 'Pi42 Payments FZE FBO Northbeam Financial Services',
      accountNumber: '019100447821',
      iban: 'AE070331234567890123456',
      swift: 'EBILAEAD',
      bankName: 'Emirates NBD Bank PJSC',
      bankAddress: 'Baniyas Road, Deira, Dubai, United Arab Emirates',
      reference: 'NB-AED-4478',
    },
  ];
}

export function seedStatement(payouts: Payout[]): StatementEntry[] {
  const entries: StatementEntry[] = [];
  let balance = 210_000;

  const credits = [
    { at: ago(11 * DAY), amount: 60_000, ref: 'FEDWIRE20260011', desc: 'Inbound wire — Northbeam treasury' },
    { at: ago(6 * DAY), amount: 45_000, ref: 'FEDWIRE20260019', desc: 'Inbound wire — Northbeam treasury' },
    { at: ago(2 * DAY), amount: 80_000, ref: 'FEDWIRE20260026', desc: 'Inbound wire — Northbeam treasury' },
  ];

  const usdPayouts = payouts
    .filter((p) => p.corridor === 'US_IN' && ['paid', 'disbursing', 'processing'].includes(p.status))
    .slice(0, 12);

  const rows: { at: string; amount: number; ref: string; desc: string; dir: 'credit' | 'debit'; payoutId?: string }[] = [
    ...credits.map((c) => ({ ...c, dir: 'credit' as const })),
    ...usdPayouts.map((p) => ({
      at: p.createdAt,
      amount: p.money.sendAmount,
      ref: p.id,
      desc: `Payout to ${p.beneficiaryName}`,
      dir: 'debit' as const,
      payoutId: p.id,
    })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  rows.forEach((r, i) => {
    balance += r.dir === 'credit' ? r.amount : -r.amount;
    entries.push({
      id: `stmt_${i}`,
      at: r.at,
      direction: r.dir,
      description: r.desc,
      reference: r.ref,
      amount: r.amount,
      currency: 'USD',
      runningBalance: Number(balance.toFixed(2)),
      payoutId: r.payoutId,
    });
  });

  return entries.reverse();
}

// ─── Bulk ────────────────────────────────────────────────────────────────────
export function seedBatches(beneficiaries: Beneficiary[], archive: FxRate[]): BulkBatch[] {
  const fx = rateOn(archive, 'US_IN', toIsoDate(new Date(now - 50 * HOUR)))
    ?? rateOn(archive, 'US_IN', toIsoDate(new Date(now - 3 * DAY)))!;

  const payrollBens = beneficiaries.slice(5, 10);
  const amounts = [5400, 3100, 4700, 2900, 3800];

  const rows: BatchRow[] = payrollBens.map((b, i) => ({
    rowId: `row_${i + 1}`,
    lineNo: i + 2,
    beneficiaryName: b.name,
    accountNumber: b.accountNumber,
    ifsc: b.ifsc,
    amount: amounts[i],
    reference: `MAR-2026-SAL-${100 + i}`,
    issues: [],
    status: i === 2 ? 'failed' : 'paid',
    payoutId: i === 2 ? 'po_7J9U8EZ8' : `po_bulk_${i}`,
    utr: i === 2 ? undefined : generateUtr(),
    error: i === 2 ? 'Beneficiary bank rejected the credit: account frozen by the branch.' : undefined,
  }));

  const totalSend = amounts.reduce((s, a) => s + a, 0);

  return [
    {
      id: 'bat_MARCH01',
      name: 'March 2026 — India payroll',
      corridor: 'US_IN',
      status: 'partial',
      rows,
      totalSendAmount: totalSend,
      sendCurrency: 'USD',
      totalNetInr: Number((totalSend * fx.rate * 0.9945).toFixed(2)),
      totalFees: Number((totalSend * 0.0065).toFixed(2)),
      fxRate: fx.rate,
      fxRateDate: fx.businessDate,
      validCount: 5,
      warningCount: 0,
      errorCount: 0,
      paidCount: 4,
      failedCount: 1,
      uploadedBy: 'priya@northbeam.io',
      uploadedAt: ago(51 * HOUR),
      approvalThreshold: 25_000,
      approvedBy: OWNER,
      approvedAt: ago(50.5 * HOUR),
      executedAt: ago(50 * HOUR),
      completedAt: ago(49.5 * HOUR),
      fileName: 'march-2026-payroll.csv',
      templateId: 'tpl_payroll',
    },
  ];
}

export function seedTemplates(beneficiaries: Beneficiary[]): BatchTemplate[] {
  return [
    {
      id: 'tpl_payroll',
      name: 'Monthly India payroll',
      corridor: 'US_IN',
      beneficiaryIds: beneficiaries.slice(5, 10).map((b) => b.id),
      schedule: 'monthly',
      dayOfMonth: 28,
      lastRunAt: ago(50 * HOUR),
      nextRunAt: new Date(now + 27 * DAY).toISOString(),
      createdBy: 'priya@northbeam.io',
      createdAt: ago(90 * DAY),
    },
  ];
}

// ─── Reconciliation ──────────────────────────────────────────────────────────
export function seedSettlements(): SettlementBatch[] {
  return [
    { id: 'set_2026_02', period: 'February 2026', corridor: 'US_IN', expectedAmount: 412_800, actualAmount: 412_800, currency: 'USD', matchedCount: 88, unmatchedCount: 0, status: 'closed', settledAt: ago(26 * DAY) },
    { id: 'set_2026_03a', period: '01–15 March 2026', corridor: 'US_IN', expectedAmount: 246_500, actualAmount: 244_100, currency: 'USD', matchedCount: 51, unmatchedCount: 3, status: 'discrepancy', settledAt: ago(11 * DAY) },
    { id: 'set_2026_03b', period: '16–31 March 2026', corridor: 'US_IN', expectedAmount: 189_200, actualAmount: 189_200, currency: 'USD', matchedCount: 42, unmatchedCount: 1, status: 'open', settledAt: ago(2 * DAY) },
    { id: 'set_2026_03_ae', period: 'March 2026', corridor: 'AE_IN', expectedAmount: 61_400, actualAmount: 61_400, currency: 'AED', matchedCount: 17, unmatchedCount: 0, status: 'balanced', settledAt: ago(2 * DAY) },
  ];
}

export function seedReconItems(): ReconItem[] {
  return [
    { id: 'ri_001', settlementBatchId: 'set_2026_03a', kind: 'credit', reference: 'FEDWIRE20260019', description: 'Inbound wire not matched to a created payout', expected: 0, actual: 2_400, currency: 'USD', status: 'unmatched', suggestedMatchId: 'po_9C5N7YT3', suggestedMatchLabel: 'po_9C5N7YT3 · Priya Raghunathan · $1,200 — partial match on amount and date' },
    { id: 'ri_002', settlementBatchId: 'set_2026_03a', kind: 'payout', reference: 'po_1M8X7HC5', description: 'Payout created but no corresponding inbound credit', expected: 1_800, actual: 0, currency: 'USD', status: 'unmatched', suggestedMatchLabel: 'No candidate — sender funding window expired' },
    { id: 'ri_003', settlementBatchId: 'set_2026_03a', kind: 'fee', reference: 'FEE-2026-03A', description: 'Pi42 fees charged for the period', expected: 1_109.25, actual: 1_112.40, currency: 'USD', status: 'unmatched', suggestedMatchLabel: 'Variance of $3.15 — three payouts billed at Starter rather than Growth rate' },
    { id: 'ri_004', settlementBatchId: 'set_2026_03b', kind: 'credit', reference: 'FEDWIRE20260026', description: 'Inbound wire over-funded against the created payout', expected: 42_000, actual: 42_500, currency: 'USD', status: 'unmatched', suggestedMatchId: 'po_2D8P1ZW5', suggestedMatchLabel: 'po_2D8P1ZW5 · Halcyon Robotics · $42,000 — $500 over-funded' },
    { id: 'ri_005', settlementBatchId: 'set_2026_03b', kind: 'payout', reference: 'po_7F3K2QD9', description: 'Payout matched to inbound credit', expected: 2_400, actual: 2_400, currency: 'USD', status: 'matched', payoutId: 'po_7F3K2QD9', matchedBy: 'system', matchedAt: ago(6 * HOUR) },
  ];
}

export function seedFeeRecon(): FeeReconLine[] {
  return [
    { id: 'fr_001', period: '01–15 March 2026', description: 'Per-payout fee — Growth tier', contractedRate: '0.45% + $0.30', contractedAmount: 1_109.25, chargedAmount: 1_112.40, currency: 'USD', variance: 3.15 },
    { id: 'fr_002', period: '01–15 March 2026', description: 'Bulk batch surcharge', contractedRate: 'Waived above 50 rows', contractedAmount: 0, chargedAmount: 0, currency: 'USD', variance: 0 },
    { id: 'fr_003', period: 'February 2026', description: 'Per-payout fee — Growth tier', contractedRate: '0.45% + $0.30', contractedAmount: 1_884.60, chargedAmount: 1_884.60, currency: 'USD', variance: 0 },
  ];
}

// ─── Developers ──────────────────────────────────────────────────────────────
export function seedApiKeys(): ApiKey[] {
  return [
    { id: 'key_sbx_1', name: 'Sandbox — default', environment: 'sandbox', prefix: 'pi42_test_sk', lastFour: 'a7f2', createdAt: ago(30 * DAY), createdBy: OWNER, lastUsedAt: ago(2 * HOUR), ipAllowlist: [] },
    { id: 'key_prd_1', name: 'Production — backend', environment: 'production', prefix: 'pi42_live_sk', lastFour: '9c41', createdAt: ago(21 * DAY), createdBy: OWNER, lastUsedAt: ago(18 * 60_000), ipAllowlist: ['34.201.12.0/24', '52.14.88.190'] },
    { id: 'key_prd_2', name: 'Production — reporting job', environment: 'production', prefix: 'pi42_live_sk', lastFour: '3d70', createdAt: ago(14 * DAY), createdBy: 'dev@northbeam.io', lastUsedAt: ago(9 * HOUR), ipAllowlist: [] },
    { id: 'key_prd_0', name: 'Production — rotated out', environment: 'production', prefix: 'pi42_live_sk', lastFour: '11bb', createdAt: ago(28 * DAY), createdBy: OWNER, revokedAt: ago(21 * DAY), ipAllowlist: [] },
  ];
}

export const WEBHOOK_EVENTS = [
  'payout.created', 'payout.awaiting_funds', 'payout.funds_received',
  'payout.processing', 'payout.disbursing', 'payout.paid', 'payout.on_hold',
  'payout.returned', 'payout.refunded', 'payout.failed', 'payout.cancelled',
  'sender.kyc_approved', 'sender.kyc_rejected', 'sender.kyc_expired',
  'beneficiary.verified', 'beneficiary.verification_failed', 'beneficiary.updated',
  'batch.validated', 'batch.approved', 'batch.completed', 'batch.partial',
  'compliance.screening_hit', 'compliance.document_requested',
  'fx.rate_published', 'balance.low',
];

export function seedWebhookEndpoints(): WebhookEndpoint[] {
  return [
    { id: 'whe_prod', url: 'https://api.northbeam.io/webhooks/pi42', environment: 'production', events: WEBHOOK_EVENTS.filter((e) => e.startsWith('payout.') || e.startsWith('batch.')), signingSecret: signingSecret(), active: true, createdAt: ago(21 * DAY) },
    { id: 'whe_sbx', url: 'https://staging.northbeam.io/webhooks/pi42', environment: 'sandbox', events: WEBHOOK_EVENTS, signingSecret: signingSecret(), active: true, createdAt: ago(30 * DAY) },
  ];
}

export function seedWebhookDeliveries(payouts: Payout[]): WebhookDelivery[] {
  const samples: { event: string; code: number; attempts: number; status: WebhookDelivery['status']; hoursAgo: number }[] = [
    { event: 'payout.paid', code: 200, attempts: 1, status: 'succeeded', hoursAgo: 6 },
    { event: 'payout.disbursing', code: 200, attempts: 1, status: 'succeeded', hoursAgo: 2 },
    { event: 'payout.on_hold', code: 500, attempts: 4, status: 'failed', hoursAgo: 52 },
    { event: 'compliance.screening_hit', code: 500, attempts: 4, status: 'failed', hoursAgo: 52 },
    { event: 'payout.processing', code: 200, attempts: 1, status: 'succeeded', hoursAgo: 1 },
    { event: 'batch.completed', code: 200, attempts: 2, status: 'succeeded', hoursAgo: 49 },
    { event: 'payout.returned', code: 408, attempts: 3, status: 'retrying', hoursAgo: 50 },
    { event: 'sender.kyc_approved', code: 200, attempts: 1, status: 'succeeded', hoursAgo: 72 },
    { event: 'fx.rate_published', code: 200, attempts: 1, status: 'succeeded', hoursAgo: 10 },
    { event: 'balance.low', code: 200, attempts: 1, status: 'succeeded', hoursAgo: 30 },
  ];

  return samples.map((s, i) => {
    const p = payouts[i % payouts.length];
    return {
      id: `whd_${String(i + 1).padStart(3, '0')}`,
      endpointId: 'whe_prod',
      event: s.event,
      url: 'https://api.northbeam.io/webhooks/pi42',
      payload: JSON.stringify(
        {
          id: `evt_${1000 + i}`,
          type: s.event,
          created: ago(s.hoursAgo * HOUR),
          data: {
            object: {
              id: p.id,
              status: p.status,
              corridor: p.corridor,
              send_amount: p.money.sendAmount,
              send_currency: p.money.sendCurrency,
              net_inr: p.money.netInr,
              fx_rate: p.money.fxRate,
              fx_rate_date: p.money.fxRateDate,
              beneficiary_name: p.beneficiaryName,
              utr: p.utr ?? null,
            },
          },
        },
        null,
        2,
      ),
      responseCode: s.code,
      responseBody: s.code === 200 ? '{"received":true}' : '{"error":"upstream timeout"}',
      attempts: s.attempts,
      status: s.status,
      durationMs: 90 + i * 37,
      at: ago(s.hoursAgo * HOUR),
    };
  });
}

export function seedApiLogs(): ApiRequestLog[] {
  const samples: [ApiRequestLog['method'], string, number, number][] = [
    ['POST', '/v1/payouts', 201, 342],
    ['GET', '/v1/payouts?status=processing&limit=50', 200, 88],
    ['POST', '/v1/beneficiaries', 201, 410],
    ['POST', '/v1/beneficiaries/ben_005/verify', 200, 1_820],
    ['GET', '/v1/fx/rates?corridor=US_IN', 200, 41],
    ['POST', '/v1/payouts', 422, 112],
    ['GET', '/v1/payouts/po_7F3K2QD9', 200, 64],
    ['POST', '/v1/batches', 201, 902],
    ['GET', '/v1/senders?kyc_status=approved', 200, 121],
    ['POST', '/v1/payouts', 402, 96],
    ['GET', '/v1/balances', 200, 55],
    ['PATCH', '/v1/beneficiaries/ben_004', 200, 178],
  ];

  return samples.map(([method, path, statusCode, durationMs], i) => ({
    id: `req_${String(i + 1).padStart(3, '0')}`,
    method,
    path,
    statusCode,
    durationMs,
    at: ago((i * 37 + 5) * 60_000),
    environment: 'production' as const,
    apiKeyId: 'key_prd_1',
    requestBody:
      method === 'POST' && path === '/v1/payouts'
        ? JSON.stringify({ corridor: 'US_IN', type: 'third_party', sender_id: 'snd_001', beneficiary_id: 'ben_001', send_amount: 2400, send_currency: 'USD', reference: 'NB-REF-5000' }, null, 2)
        : undefined,
    responseBody:
      statusCode === 422
        ? JSON.stringify({ error: { code: 'beneficiary_unverified', message: 'Beneficiary ben_009 has not completed penny-drop verification.', support_ref: supportRef() } }, null, 2)
        : statusCode === 402
        ? JSON.stringify({ error: { code: 'insufficient_balance', message: 'Available USD balance is below the payout amount plus fees.', support_ref: supportRef() } }, null, 2)
        : undefined,
    supportRef: supportRef(),
  }));
}

// ─── Team & audit ────────────────────────────────────────────────────────────
export function seedTeam(): TeamMember[] {
  return [
    { id: 'tm_001', name: 'Anuj Khanna', email: OWNER, role: 'admin', status: 'active', mfaEnabled: true, lastActiveAt: ago(3 * 60_000), invitedAt: ago(30 * DAY), invitedBy: 'system' },
    { id: 'tm_002', name: 'Priya Menon', email: 'priya@northbeam.io', role: 'operator', status: 'active', mfaEnabled: true, lastActiveAt: ago(25 * 60_000), invitedAt: ago(28 * DAY), invitedBy: OWNER },
    { id: 'tm_003', name: 'Rahul Iyer', email: 'rahul@northbeam.io', role: 'finance', status: 'active', mfaEnabled: false, lastActiveAt: ago(2 * DAY), invitedAt: ago(26 * DAY), invitedBy: OWNER },
    { id: 'tm_004', name: 'Sara Osman', email: 'sara@northbeam.io', role: 'compliance', status: 'active', mfaEnabled: true, lastActiveAt: ago(5 * HOUR), invitedAt: ago(24 * DAY), invitedBy: OWNER },
    { id: 'tm_005', name: 'Dev Kapoor', email: 'dev@northbeam.io', role: 'developer', status: 'active', mfaEnabled: false, lastActiveAt: ago(40 * 60_000), invitedAt: ago(22 * DAY), invitedBy: OWNER },
    { id: 'tm_006', name: 'Marcus Hale', email: 'marcus@northbeam.io', role: 'approver', status: 'active', mfaEnabled: true, lastActiveAt: ago(28 * HOUR), invitedAt: ago(20 * DAY), invitedBy: OWNER },
    { id: 'tm_007', name: 'Lena Fischer', email: 'lena@northbeam.io', role: 'readonly', status: 'invited', mfaEnabled: false, lastActiveAt: ago(3 * DAY), invitedAt: ago(3 * DAY), invitedBy: OWNER },
  ];
}

export function seedAudit(): AuditEntry[] {
  const e = (
    i: number, action: string, category: AuditEntry['category'], actor: string,
    entityType: string, entityId: string, description: string, hoursAgo: number,
    before?: AuditEntry['before'], after?: AuditEntry['after'],
  ): AuditEntry => ({
    id: `aud_${String(i).padStart(3, '0')}`,
    action, category, actor,
    actorRole: actor === 'system' ? undefined : actor === OWNER ? 'admin' : 'operator',
    entityType, entityId, description, before, after,
    ipAddress: actor === 'system' ? '10.0.0.1' : ipAddress(),
    environment: 'production',
    at: ago(hoursAgo * HOUR),
  });

  return [
    e(1, 'payout.created', 'payout', OWNER, 'payout', 'po_7F3K2QD9', 'Created a third-party payout of $2,400.00 USD to Lakshmi Mehta', 6, undefined, { status: 'created', send_amount: 2400, corridor: 'US_IN' }),
    e(2, 'payout.paid', 'payout', 'system', 'payout', 'po_7F3K2QD9', 'Payout credited to the beneficiary', 5, { status: 'disbursing' }, { status: 'paid', utr: 'PI42260327845120391' }),
    e(3, 'beneficiary.updated', 'beneficiary', 'priya@northbeam.io', 'beneficiary', 'ben_004', 'Changed the account number on Sundaram Precision Pvt Ltd', 120, { account_number: '91120045567700' }, { account_number: '91120045567788' }),
    e(4, 'compliance.hit_raised', 'compliance', 'system', 'screening_hit', 'shit_001', 'PEP screening hit raised against Kavya Reddy (match strength 74)', 52, undefined, { status: 'open', list: 'PEP', match_strength: 74 }),
    e(5, 'payout.held', 'payout', 'system', 'payout', 'po_3E4Q6AV7', 'Payout placed on hold pending compliance review', 52, { status: 'funds_received' }, { status: 'on_hold' }),
    e(6, 'batch.approved', 'batch', OWNER, 'batch', 'bat_MARCH01', 'Approved March 2026 India payroll — 5 rows, $19,900.00 USD', 50.5, { status: 'pending_approval' }, { status: 'approved', approved_by: OWNER }),
    e(7, 'batch.completed', 'batch', 'system', 'batch', 'bat_MARCH01', 'Batch finished — 4 paid, 1 failed', 49.5, { status: 'executing' }, { status: 'partial', paid: 4, failed: 1 }),
    e(8, 'apikey.created', 'developer', OWNER, 'api_key', 'key_prd_2', 'Created production API key "Production — reporting job"', 336, undefined, { environment: 'production', name: 'Production — reporting job' }),
    e(9, 'apikey.revoked', 'developer', OWNER, 'api_key', 'key_prd_0', 'Revoked production API key ending 11bb', 504, { revoked: false }, { revoked: true }),
    e(10, 'team.invited', 'team', OWNER, 'team_member', 'tm_007', 'Invited lena@northbeam.io as Read-only', 72, undefined, { email: 'lena@northbeam.io', role: 'readonly' }),
    e(11, 'compliance.hit_cleared', 'compliance', 'sara@northbeam.io', 'screening_hit', 'shit_003', 'Cleared an OFAC hit on Sundaram Precision Pvt Ltd', 286, { status: 'open' }, { status: 'cleared', reason: 'Different entity — distinct CIN, no UAE nexus.' }),
    e(12, 'sender.identity_revealed', 'sender', 'sara@northbeam.io', 'sender', 'snd_004', 'Revealed masked identity data for Fatima Al Suwaidi', 96, undefined, { fields: 'document_number, date_of_birth' }),
    e(13, 'settings.limit_changed', 'org', OWNER, 'organisation', 'org_northbeam', 'Raised the maker-checker threshold', 240, { maker_checker_threshold: 10000 }, { maker_checker_threshold: 25000 }),
    e(14, 'webhook.replayed', 'developer', 'dev@northbeam.io', 'webhook_delivery', 'whd_003', 'Replayed a failed payout.on_hold delivery', 20, undefined, { original: 'whd_003', result: 'failed' }),
    e(15, 'fx.rate_published', 'fx', 'system', 'fx_rate', 'fx_US_IN_today', 'Published the daily USD→INR rate', 10, undefined, { corridor: 'US_IN', published_by: 'treasury@pi42.com' }),
  ];
}

// ─── Reports ─────────────────────────────────────────────────────────────────
export function seedReports(): Report[] {
  return [
    { id: 'rep_001', type: 'statement', name: 'USD statement — March 2026', periodFrom: '2026-03-01', periodTo: '2026-03-31', corridor: 'US_IN', format: 'pdf', status: 'ready', rowCount: 118, fileSize: '212 KB', createdAt: ago(2 * DAY), generatedAt: ago(2 * DAY), requestedBy: 'rahul@northbeam.io' },
    { id: 'rep_002', type: 'reconciliation_pack', name: 'Reconciliation pack — 01–15 March 2026', periodFrom: '2026-03-01', periodTo: '2026-03-15', corridor: 'US_IN', format: 'xlsx', status: 'ready', rowCount: 54, fileSize: '96 KB', createdAt: ago(11 * DAY), generatedAt: ago(11 * DAY), requestedBy: 'rahul@northbeam.io' },
    { id: 'rep_003', type: 'fx_archive', name: 'FX rate archive — Q1 2026', periodFrom: '2026-01-01', periodTo: '2026-03-31', format: 'csv', status: 'ready', rowCount: 180, fileSize: '18 KB', createdAt: ago(5 * DAY), generatedAt: ago(5 * DAY), requestedBy: 'rahul@northbeam.io' },
    { id: 'rep_004', type: 'compliance_extract', name: 'Compliance extract — March 2026', periodFrom: '2026-03-01', periodTo: '2026-03-31', format: 'pdf', status: 'generating', createdAt: ago(4 * 60_000), requestedBy: 'sara@northbeam.io' },
    { id: 'rep_005', type: 'payout_export', name: 'Payout export — failed, last 30 days', periodFrom: '2026-02-26', periodTo: '2026-03-27', format: 'csv', status: 'failed', createdAt: ago(26 * HOUR), requestedBy: 'priya@northbeam.io', failureReason: 'The selected range exceeded 100,000 rows. Narrow the range or split the export.' },
    { id: 'rep_006', type: 'sender_kyc_export', name: 'Sender KYC status export', periodFrom: '2026-01-01', periodTo: '2026-03-27', format: 'xlsx', status: 'ready', rowCount: 10, fileSize: '11 KB', createdAt: ago(3 * DAY), generatedAt: ago(3 * DAY), requestedBy: 'sara@northbeam.io' },
  ];
}

export function seedSchedules(): ReportSchedule[] {
  return [
    { id: 'sch_001', reportType: 'statement', format: 'pdf', cadence: 'monthly', dayOfMonth: 1, recipients: ['rahul@northbeam.io', 'finance@northbeam.io'], active: true, lastRunAt: ago(26 * DAY), nextRunAt: new Date(now + 4 * DAY).toISOString(), createdBy: 'rahul@northbeam.io' },
    { id: 'sch_002', reportType: 'payout_export', format: 'csv', cadence: 'weekly', dayOfWeek: 1, recipients: ['priya@northbeam.io'], active: true, lastRunAt: ago(3 * DAY), nextRunAt: new Date(now + 4 * DAY).toISOString(), createdBy: 'priya@northbeam.io' },
    { id: 'sch_003', reportType: 'compliance_extract', format: 'pdf', cadence: 'monthly', dayOfMonth: 5, recipients: ['sara@northbeam.io'], active: false, nextRunAt: new Date(now + 8 * DAY).toISOString(), createdBy: 'sara@northbeam.io' },
  ];
}

// ─── Saved views ─────────────────────────────────────────────────────────────
export function seedSavedViews(): SavedView[] {
  return [
    { id: 'sv_001', name: 'Failed today', filters: { status: ['failed', 'returned'], dateFrom: toIsoDate(new Date()) }, createdBy: 'priya@northbeam.io', createdAt: ago(20 * DAY), shared: true },
    { id: 'sv_002', name: 'Awaiting compliance', filters: { status: ['on_hold'] }, createdBy: 'sara@northbeam.io', createdAt: ago(18 * DAY), shared: true },
    { id: 'sv_003', name: 'Payroll — March', filters: { tags: ['payroll'] }, createdBy: 'priya@northbeam.io', createdAt: ago(50 * HOUR), shared: false },
    { id: 'sv_004', name: 'High value B2B', filters: { type: ['business'], amountMin: 10000 }, createdBy: OWNER, createdAt: ago(12 * DAY), shared: true },
  ];
}

// ─── Notifications ───────────────────────────────────────────────────────────
export function seedNotificationPrefs(): NotificationPreference[] {
  return [
    { event: 'payout.paid', label: 'Payout paid', category: 'Payouts', description: 'A payout has been credited to the beneficiary.', email: false, webhook: true },
    { event: 'payout.failed', label: 'Payout failed', category: 'Payouts', description: 'A payout reached a terminal failure.', email: true, webhook: true },
    { event: 'payout.returned', label: 'Payout returned', category: 'Payouts', description: 'The beneficiary bank rejected the credit.', email: true, webhook: true },
    { event: 'payout.on_hold', label: 'Payout held', category: 'Compliance', description: 'A payout was held for compliance or operational review.', email: true, webhook: true },
    { event: 'compliance.screening_hit', label: 'Screening hit raised', category: 'Compliance', description: 'A sender or beneficiary matched a watchlist.', email: true, webhook: true },
    { event: 'compliance.document_requested', label: 'Document requested', category: 'Compliance', description: 'Pi42 raised an RFI against a sender or payout.', email: true, webhook: true },
    { event: 'sender.kyc_approved', label: 'Sender KYC approved', category: 'Senders', description: 'A sender completed verification.', email: false, webhook: true },
    { event: 'sender.kyc_expired', label: 'Sender KYC expired', category: 'Senders', description: 'A sender must re-verify before their next payout.', email: true, webhook: true },
    { event: 'batch.completed', label: 'Batch completed', category: 'Bulk', description: 'A bulk batch finished executing.', email: true, webhook: true },
    { event: 'batch.approval_required', label: 'Batch awaiting approval', category: 'Bulk', description: 'A batch above the maker-checker threshold needs sign-off.', email: true, webhook: false },
    { event: 'fx.rate_published', label: 'Daily rate published', category: 'FX', description: 'The published rate for a corridor is available.', email: false, webhook: true },
    { event: 'balance.low', label: 'Low balance', category: 'Treasury', description: 'Available balance fell below your configured threshold.', email: true, webhook: true },
  ];
}

// ─── Alerts ──────────────────────────────────────────────────────────────────
export function buildAlerts(
  payouts: Payout[], hits: ScreeningHit[], requests: DocumentRequest[],
  balances: Balance[], org: Organisation,
): ConsoleAlert[] {
  const alerts: ConsoleAlert[] = [];

  const failed = payouts.filter((p) => ['failed', 'returned'].includes(p.status));
  if (failed.length) {
    alerts.push({
      id: 'al_failed',
      severity: 'critical',
      title: `${failed.length} payout${failed.length === 1 ? '' : 's'} need attention`,
      detail: 'Returned or failed and not yet resolved. Each one is a customer waiting on money.',
      href: '/console/payouts?status=failed,returned',
      actionLabel: 'Review payouts',
      count: failed.length,
    });
  }

  const openHits = hits.filter((h) => h.status === 'open');
  if (openHits.length) {
    alerts.push({
      id: 'al_screening',
      severity: 'critical',
      title: `${openHits.length} screening hit${openHits.length === 1 ? '' : 's'} awaiting review`,
      detail: 'Payouts stay on hold until a reviewer clears, escalates or rejects.',
      href: '/console/compliance?tab=screening',
      actionLabel: 'Open screening queue',
      count: openHits.length,
    });
  }

  const openRfis = requests.filter((r) => r.status === 'open');
  if (openRfis.length) {
    alerts.push({
      id: 'al_rfi',
      severity: 'warning',
      title: `${openRfis.length} document request${openRfis.length === 1 ? '' : 's'} open`,
      detail: 'Upload the requested documents in the Console rather than replying by email.',
      href: '/console/compliance?tab=documents',
      actionLabel: 'Respond to requests',
      count: openRfis.length,
    });
  }

  const attention = org.kybSections.filter((s) => s.status === 'needs_attention');
  if (attention.length) {
    alerts.push({
      id: 'al_kyb',
      severity: 'warning',
      title: 'Your KYB file needs one more document',
      detail: attention[0].attentionReason ?? '',
      href: '/console/settings?tab=organisation',
      actionLabel: 'Fix KYB section',
    });
  }

  const low = balances.find((b) => b.available < b.inFlight * 2);
  if (low) {
    alerts.push({
      id: 'al_balance',
      severity: 'info',
      title: `${low.currency} balance is running low`,
      detail: 'Available balance is under twice your in-flight commitments. Fund the virtual account to avoid rejections.',
      href: '/console/balances',
      actionLabel: 'View funding instructions',
    });
  }

  return alerts;
}

// ─── Internal chain (ops only) ───────────────────────────────────────────────
export function seedChainLegs(payouts: Payout[]): ChainLeg[] {
  const hex = (n: number) => '0x' + Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const trx = () => 'T' + Array.from({ length: 33 }, () => '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'[Math.floor(Math.random() * 58)]).join('');

  return payouts
    .filter((p) => !['created', 'awaiting_funds', 'cancelled', 'failed'].includes(p.status))
    .map((p) => {
      const stable = Number((p.money.sendAmount * 0.9993).toFixed(2));
      return {
        payoutId: p.id,
        virtualAccountId: p.corridor === 'US_IN' ? 'va_us' : 'va_ae',
        fiatInReference: p.inboundRef ?? 'n/a',
        fiatInAt: p.timeline.find((t) => t.status === 'funds_received')?.at ?? p.createdAt,
        fiatAmount: p.money.sendAmount,
        token: 'USDT',
        network: 'TRX',
        stableAmount: stable,
        onRampConversionRate: 0.9993,
        usEntityWalletAddress: trx(),
        usEntityTxHash: hex(64),
        indiaEntityWalletAddress: trx(),
        indiaTransferTxHash: hex(64),
        transferConfirmations: 26,
        otcFillId: `OTC-${p.id.slice(3)}`,
        otcFillRate: Number((p.money.fxRate * 1.0018).toFixed(4)),
        otcFilledAt: p.timeline.find((t) => t.status === 'disbursing')?.at,
        otcCounterparty: 'Desk B — institutional',
        inrInstructedAt: p.timeline.find((t) => t.status === 'disbursing')?.at,
        stage: p.status === 'paid' ? 'inr_instructed' : p.status === 'disbursing' ? 'inr_instructed' : 'otc_liquidating',
        reconciliationRef: `REC-${p.money.fxRateDate.replace(/-/g, '')}-${p.id.slice(-4)}`,
      };
    });
}

export function seedCustodyWallets(): CustodyWallet[] {
  const trx = () => 'T' + Array.from({ length: 33 }, () => '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'[Math.floor(Math.random() * 58)]).join('');
  return [
    { id: 'cw_us', label: 'Pi42 US entity pool', entity: 'pi42_us', address: trx(), network: 'TRX', token: 'USDT', balance: 412_880.42, custodian: 'Liminal MPC', lastActivityAt: ago(40 * 60_000) },
    { id: 'cw_in', label: 'Pi42 India OTC settlement', entity: 'pi42_india', address: trx(), network: 'TRX', token: 'USDT', balance: 88_240.10, custodian: 'Liminal MPC', lastActivityAt: ago(12 * 60_000) },
  ];
}

export function seedOtcFills(payouts: Payout[]): OtcFill[] {
  const paid = payouts.filter((p) => p.status === 'paid').slice(0, 6);
  return paid.map((p, i) => ({
    id: `OTC-${p.id.slice(3)}`,
    filledAt: p.updatedAt,
    corridor: p.corridor,
    stableAmount: Number((p.money.sendAmount * 0.9993).toFixed(2)),
    token: 'USDT' as const,
    inrAmount: p.money.grossInr,
    fillRate: Number((p.money.fxRate * 1.0018).toFixed(4)),
    publishedRate: p.money.fxRate,
    counterparty: i % 2 === 0 ? 'Desk B — institutional' : 'Desk A — market maker',
    payoutIds: [p.id],
  }));
}

// ─── Root ────────────────────────────────────────────────────────────────────
export interface SeedBundle {
  organisation: Organisation;
  senders: Sender[];
  beneficiaries: Beneficiary[];
  payouts: Payout[];
  fxArchive: FxRate[];
  balances: Balance[];
  virtualAccounts: VirtualAccount[];
  statement: StatementEntry[];
  batches: BulkBatch[];
  templates: BatchTemplate[];
  screeningHits: ScreeningHit[];
  documentRequests: DocumentRequest[];
  holds: Hold[];
  settlements: SettlementBatch[];
  reconItems: ReconItem[];
  feeRecon: FeeReconLine[];
  apiKeys: ApiKey[];
  webhookEndpoints: WebhookEndpoint[];
  webhookDeliveries: WebhookDelivery[];
  apiLogs: ApiRequestLog[];
  team: TeamMember[];
  audit: AuditEntry[];
  reports: Report[];
  schedules: ReportSchedule[];
  savedViews: SavedView[];
  notificationPrefs: NotificationPreference[];
  chainLegs: ChainLeg[];
  custodyWallets: CustodyWallet[];
  otcFills: OtcFill[];
}

export function generateSeed(): SeedBundle {
  const organisation = seedOrganisation();
  const senders = seedSenders();
  const beneficiaries = seedBeneficiaries();
  const fxArchive = buildRateArchive(400);
  const payouts = seedPayouts(senders, beneficiaries, fxArchive, organisation);

  // Roll payout activity back onto the senders.
  senders.forEach((s) => {
    const theirs = payouts.filter((p) => p.senderId === s.id);
    s.payoutCount = theirs.length;
    s.totalSent = Number(theirs.reduce((sum, p) => sum + p.money.sendAmount, 0).toFixed(2));
    s.lastPayoutAt = theirs[0]?.createdAt;
    s.limits.utilisedMonthly = s.totalSent;
    s.limits.utilisedDaily = Number(
      theirs
        .filter((p) => Date.now() - new Date(p.createdAt).getTime() < DAY)
        .reduce((sum, p) => sum + p.money.sendAmount, 0)
        .toFixed(2),
    );
  });

  const balances = seedBalances();
  const screeningHits = seedScreeningHits();
  const documentRequests = seedDocumentRequests();

  return {
    organisation,
    senders,
    beneficiaries,
    payouts,
    fxArchive,
    balances,
    virtualAccounts: seedVirtualAccounts(),
    statement: seedStatement(payouts),
    batches: seedBatches(beneficiaries, fxArchive),
    templates: seedTemplates(beneficiaries),
    screeningHits,
    documentRequests,
    holds: seedHolds(),
    settlements: seedSettlements(),
    reconItems: seedReconItems(),
    feeRecon: seedFeeRecon(),
    apiKeys: seedApiKeys(),
    webhookEndpoints: seedWebhookEndpoints(),
    webhookDeliveries: seedWebhookDeliveries(payouts),
    apiLogs: seedApiLogs(),
    team: seedTeam(),
    audit: seedAudit(),
    reports: seedReports(),
    schedules: seedSchedules(),
    savedViews: seedSavedViews(),
    notificationPrefs: seedNotificationPrefs(),
    chainLegs: seedChainLegs(payouts),
    custodyWallets: seedCustodyWallets(),
    otcFills: seedOtcFills(payouts),
  };
}

export { apiKeySecret };
