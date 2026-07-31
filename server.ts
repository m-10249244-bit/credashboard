import express from 'express';
import { Pool } from 'pg';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = 3001;

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

const photoDir = path.join(__dirname, 'photo');
if (!fs.existsSync(photoDir)) fs.mkdirSync(photoDir, { recursive: true });
app.use('/photo', express.static(photoDir));

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

function saveImageToFile(base64Data: string, prefix: string): string {
  if (!base64Data || !base64Data.startsWith('data:')) return base64Data;
  const matches = base64Data.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
  if (!matches) return base64Data;
  const ext = matches[1].includes('png') ? 'png' : matches[1].includes('svg') ? 'svg' : 'jpg';
  const filename = `${prefix}_${Date.now()}.${ext}`;
  const filepath = path.join(photoDir, filename);
  fs.writeFileSync(filepath, Buffer.from(matches[2], 'base64'));
  return `/photo/${filename}`;
}

function saveSvgToFile(dataUrl: string, prefix: string): string {
  if (!dataUrl || !dataUrl.startsWith('data:image/svg+xml')) return dataUrl;
  const svgContent = decodeURIComponent(dataUrl.replace('data:image/svg+xml;utf8,', ''));
  const filename = `${prefix}_${Date.now()}.svg`;
  const filepath = path.join(photoDir, filename);
  fs.writeFileSync(filepath, svgContent, 'utf8');
  return `/photo/${filename}`;
}

function processImageField(imageData: string, prefix: string): string {
  if (!imageData) return imageData;
  if (imageData.startsWith('data:image/svg+xml;utf8,')) return saveSvgToFile(imageData, prefix);
  if (imageData.startsWith('data:') && imageData.includes('base64,')) return saveImageToFile(imageData, prefix);
  return imageData;
}

// ── Company Config ────────────────────────────────────────────────────────────
app.get('/api/company-config', async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM company_config WHERE id = $1', ['main']);
    res.json(result.rows[0] || null);
  } catch (err) {
    console.error('GET company-config error:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.put('/api/company-config', async (req, res) => {
  try {
    const {
      name, logo_url, phone_number, terms,
      bank_name, bank_account_name, bank_account_number,
      qr_type, qr_merchant_name, qr_image_url,
      show_watermark, stamp_color, show_bank_details, show_qr_code
    } = req.body;
    const processedLogo = logo_url !== undefined ? processImageField(logo_url || '', 'logo') : undefined;
    const processedQr   = qr_image_url !== undefined ? processImageField(qr_image_url || '', 'qr') : undefined;

    const existing = await pool.query('SELECT * FROM company_config WHERE id = $1', ['main']);
    const prev = existing.rows[0] || {};

    const merged = {
      name: name !== undefined ? name : prev.name,
      logo_url: processedLogo !== undefined ? (processedLogo || logo_url) : prev.logo_url,
      phone_number: phone_number !== undefined ? phone_number : prev.phone_number,
      terms: terms !== undefined ? terms : prev.terms,
      bank_name: bank_name !== undefined ? bank_name : prev.bank_name,
      bank_account_name: bank_account_name !== undefined ? bank_account_name : prev.bank_account_name,
      bank_account_number: bank_account_number !== undefined ? bank_account_number : prev.bank_account_number,
      qr_type: qr_type !== undefined ? qr_type : prev.qr_type,
      qr_merchant_name: qr_merchant_name !== undefined ? qr_merchant_name : prev.qr_merchant_name,
      qr_image_url: processedQr !== undefined ? (processedQr || qr_image_url) : prev.qr_image_url,
      show_watermark: show_watermark !== undefined ? show_watermark : (prev.show_watermark ?? true),
      stamp_color: stamp_color !== undefined ? stamp_color : (prev.stamp_color ?? 'red'),
      show_bank_details: show_bank_details !== undefined ? show_bank_details : (prev.show_bank_details ?? false),
      show_qr_code: show_qr_code !== undefined ? show_qr_code : (prev.show_qr_code ?? true),
    };

    await pool.query(
      `INSERT INTO company_config
         (id, name, logo_url, phone_number, terms,
          bank_name, bank_account_name, bank_account_number,
          qr_type, qr_merchant_name, qr_image_url,
          show_watermark, stamp_color, show_bank_details, show_qr_code, updated_at)
       VALUES ('main',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOW())
       ON CONFLICT (id) DO UPDATE SET
         name=$1, logo_url=$2, phone_number=$3, terms=$4,
         bank_name=$5, bank_account_name=$6, bank_account_number=$7,
         qr_type=$8, qr_merchant_name=$9, qr_image_url=$10,
         show_watermark=$11, stamp_color=$12, show_bank_details=$13, show_qr_code=$14,
         updated_at=NOW()`,
      [
        merged.name, merged.logo_url, merged.phone_number, merged.terms,
        merged.bank_name, merged.bank_account_name, merged.bank_account_number,
        merged.qr_type, merged.qr_merchant_name, merged.qr_image_url,
        merged.show_watermark, merged.stamp_color,
        merged.show_bank_details, merged.show_qr_code
      ]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('PUT company-config error:', err);
    res.status(500).json({ error: String(err) });
  }
});

// ── Customers ────────────────────────────────────────────────────────────────
app.get('/api/customers', async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM customers ORDER BY created_at ASC');
    const customers = result.rows.map(r => ({
      id: r.id,
      name: r.name,
      icNumber: r.ic_number,
      phoneNumber: r.phone_number,
      code: r.code,
      icImage: r.ic_image,
      proofImage: r.proof_image,
      icImages: Array.isArray(r.ic_images) ? r.ic_images : (r.ic_images ? JSON.parse(r.ic_images) : []),
      proofImages: Array.isArray(r.proof_images) ? r.proof_images : (r.proof_images ? JSON.parse(r.proof_images) : []),
      startDate: r.start_date,
      endDate: r.end_date,
      active: r.active,
      guarantorName: r.guarantor_name,
      guarantorIcNumber: r.guarantor_ic_number,
      guarantorPhoneNumber: r.guarantor_phone_number,
      guarantorRelation: r.guarantor_relation,
    }));
    res.json(customers);
  } catch (err) {
    console.error('GET customers error:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/customers', async (req, res) => {
  try {
    const c = req.body;
    // Process primary images
    const icImage = processImageField(c.icImage || '', `ic_${c.id}`);
    const proofImage = processImageField(c.proofImage || '', `proof_${c.id}`);
    // Process image arrays — save each base64 to disk, keep /photo/ paths as-is
    const icImagesRaw: string[] = Array.isArray(c.icImages) ? c.icImages : [];
    const proofImagesRaw: string[] = Array.isArray(c.proofImages) ? c.proofImages : [];
    const icImages = icImagesRaw.map((img, i) => processImageField(img, `ic_${c.id}_${i}`));
    const proofImages = proofImagesRaw.map((img, i) => processImageField(img, `proof_${c.id}_${i}`));
    await pool.query(
      `INSERT INTO customers
         (id, name, ic_number, phone_number, code, ic_image, proof_image,
          ic_images, proof_images,
          start_date, end_date, active, guarantor_name, guarantor_ic_number,
          guarantor_phone_number, guarantor_relation, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW(),NOW())
       ON CONFLICT (id) DO UPDATE SET
         name=$2, ic_number=$3, phone_number=$4, code=$5,
         ic_image=$6, proof_image=$7, ic_images=$8, proof_images=$9,
         start_date=$10, end_date=$11, active=$12,
         guarantor_name=$13, guarantor_ic_number=$14,
         guarantor_phone_number=$15, guarantor_relation=$16, updated_at=NOW()`,
      [c.id, c.name, c.icNumber, c.phoneNumber, c.code,
       icImage, proofImage,
       JSON.stringify(icImages), JSON.stringify(proofImages),
       c.startDate, c.endDate, c.active,
       c.guarantorName, c.guarantorIcNumber, c.guarantorPhoneNumber, c.guarantorRelation]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('POST customers error:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.delete('/api/customers/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM customers WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE customers error:', err);
    res.status(500).json({ error: String(err) });
  }
});

// ── Installment Plans ────────────────────────────────────────────────────────
app.get('/api/plans', async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM installment_plans ORDER BY created_at ASC');
    const plans = result.rows.map(r => ({
      id: r.id,
      customerId: r.customer_id,
      input: {
        principalAmount: parseFloat(r.principal_amount),
        months: r.months,
        interestType: r.interest_type,
        interestRatePercent: parseFloat(r.interest_rate_percent),
        serviceFeeType: r.service_fee_type,
        serviceFeeValue: parseFloat(r.service_fee_value),
        discountType: r.discount_type,
        discountValue: parseFloat(r.discount_value),
        penaltyFeeAmount: parseFloat(r.penalty_fee_amount),
        latePaymentFeeType: r.late_payment_fee_type,
        latePaymentFeeValue: parseFloat(r.late_payment_fee_value),
        adjustmentMode: r.adjustment_mode,
        downpaymentPercent: r.downpayment_percent != null ? parseFloat(r.downpayment_percent) : undefined,
        monthlyServiceFeeEnabled: r.monthly_service_fee_enabled ?? false,
        monthlyServiceFeeAmount: r.monthly_service_fee_amount != null ? parseFloat(r.monthly_service_fee_amount) : undefined,
        subsidiaryGuarantorEnabled: r.subsidiary_guarantor_enabled ?? false,
        subsidiaryGuarantorName: r.subsidiary_guarantor_name ?? undefined,
        subsidiaryGuarantorFeeAmount: r.subsidiary_guarantor_fee_amount != null ? parseFloat(r.subsidiary_guarantor_fee_amount) : undefined,
      },
      finalPayable: parseFloat(r.final_payable),
      totalInterest: parseFloat(r.total_interest),
      totalServiceFee: parseFloat(r.total_service_fee),
      totalDiscount: parseFloat(r.total_discount),
      schedule: r.schedule,
      extraFees: r.extra_fees,
      evidenceTimeline: r.evidence_timeline || [],
      earlyTermination: r.early_termination ?? null,
      monthlyServiceFeePaidTotal: r.monthly_service_fee_paid_total != null ? parseFloat(r.monthly_service_fee_paid_total) : 0,
      subsidiaryGuarantorPaidTotal: r.subsidiary_guarantor_paid_total != null ? parseFloat(r.subsidiary_guarantor_paid_total) : 0,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
    }));
    res.json(plans);
  } catch (err) {
    console.error('GET plans error:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/plans', async (req, res) => {
  try {
    const p = req.body;
    const inp = p.input;

    // Persist any evidence images attached to extra fees/surcharges to disk
    const processedExtraFees = (p.extraFees || []).map((f: any) => ({
      ...f,
      evidenceImages: Array.isArray(f.evidenceImages)
        ? f.evidenceImages.map((img: string, i: number) => processImageField(img, `evidence_${f.id}_${i}`))
        : [],
    }));

    // Persist any images attached to manually-written evidence timeline entries
    const processedEvidenceTimeline = (p.evidenceTimeline || []).map((t: any) => ({
      ...t,
      images: Array.isArray(t.images)
        ? t.images.map((img: string, i: number) => processImageField(img, `timeline_${t.id}_${i}`))
        : [],
    }));

    await pool.query(
      `INSERT INTO installment_plans
         (id, customer_id, principal_amount, months, interest_type, interest_rate_percent,
          service_fee_type, service_fee_value, discount_type, discount_value,
          penalty_fee_amount, late_payment_fee_type, late_payment_fee_value,
          adjustment_mode, downpayment_percent, final_payable, total_interest,
          total_service_fee, total_discount, schedule, extra_fees, evidence_timeline,
          early_termination,
          monthly_service_fee_enabled, monthly_service_fee_amount,
          subsidiary_guarantor_enabled, subsidiary_guarantor_name, subsidiary_guarantor_fee_amount,
          monthly_service_fee_paid_total, subsidiary_guarantor_paid_total,
          created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,NOW())
       ON CONFLICT (id) DO UPDATE SET
         customer_id=$2, principal_amount=$3, months=$4, interest_type=$5,
         interest_rate_percent=$6, service_fee_type=$7, service_fee_value=$8,
         discount_type=$9, discount_value=$10, penalty_fee_amount=$11,
         late_payment_fee_type=$12, late_payment_fee_value=$13, adjustment_mode=$14,
         downpayment_percent=$15, final_payable=$16, total_interest=$17,
         total_service_fee=$18, total_discount=$19, schedule=$20, extra_fees=$21,
         evidence_timeline=$22,
         early_termination=$23,
         monthly_service_fee_enabled=$24, monthly_service_fee_amount=$25,
         subsidiary_guarantor_enabled=$26, subsidiary_guarantor_name=$27, subsidiary_guarantor_fee_amount=$28,
         monthly_service_fee_paid_total=$29, subsidiary_guarantor_paid_total=$30,
         updated_at=NOW()`,
      [
        p.id, p.customerId,
        inp.principalAmount, inp.months, inp.interestType, inp.interestRatePercent,
        inp.serviceFeeType, inp.serviceFeeValue, inp.discountType, inp.discountValue,
        inp.penaltyFeeAmount, inp.latePaymentFeeType, inp.latePaymentFeeValue,
        inp.adjustmentMode, inp.downpaymentPercent ?? null,
        p.finalPayable, p.totalInterest, p.totalServiceFee, p.totalDiscount,
        JSON.stringify(p.schedule || []),
        JSON.stringify(processedExtraFees),
        JSON.stringify(processedEvidenceTimeline),
        p.earlyTermination ? JSON.stringify(p.earlyTermination) : null,
        inp.monthlyServiceFeeEnabled ?? false,
        inp.monthlyServiceFeeAmount ?? null,
        inp.subsidiaryGuarantorEnabled ?? false,
        inp.subsidiaryGuarantorName ?? null,
        inp.subsidiaryGuarantorFeeAmount ?? null,
        p.monthlyServiceFeePaidTotal ?? 0,
        p.subsidiaryGuarantorPaidTotal ?? 0,
        p.createdAt || new Date().toISOString()
      ]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('POST plans error:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.delete('/api/plans/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM installment_plans WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('DELETE plans error:', err);
    res.status(500).json({ error: String(err) });
  }
});

// ── Audit Logs ───────────────────────────────────────────────────────────────
app.get('/api/logs', async (_req, res) => {
  try {
    const result = await pool.query('SELECT * FROM audit_logs ORDER BY timestamp DESC');
    const logs = result.rows.map(r => ({
      id: r.id,
      timestamp: r.timestamp instanceof Date ? r.timestamp.toISOString() : r.timestamp,
      userRole: r.user_role,
      userEmail: r.user_email,
      action: r.action,
      details: r.details,
    }));
    res.json(logs);
  } catch (err) {
    console.error('GET logs error:', err);
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/logs', async (req, res) => {
  try {
    const l = req.body;
    await pool.query(
      `INSERT INTO audit_logs (id, timestamp, user_role, user_email, action, details)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET
         timestamp=$2, user_role=$3, user_email=$4, action=$5, details=$6`,
      [l.id, l.timestamp, l.userRole, l.userEmail, l.action, l.details]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('POST logs error:', err);
    res.status(500).json({ error: String(err) });
  }
});

// Health check
app.get('/api/health', (_req, res) => res.json({ ok: true, timestamp: new Date().toISOString() }));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`CRE API Server running on port ${PORT}`);
});
