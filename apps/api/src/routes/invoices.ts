import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { pool } from '../db.js';
import { asyncHandler, HttpError, toSafeInteger } from '../lib/http.js';
import { calculateInvoiceTotal, calculateLineTotal } from '../lib/money.js';

const router = Router();
const invoiceSchema = z.object({
  customerId: z.string().uuid(),
  invoiceNumber: z.string().trim().min(2).max(60).optional(),
  issueDate: z.string().date().optional(),
  dueDate: z.string().date(),
  notes: z.string().trim().max(1200).optional().nullable(),
  items: z.array(z.object({
    description: z.string().trim().min(1).max(240),
    quantity: z.number().positive().multipleOf(0.01).max(100000),
    unitPrice: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
  })).min(1).max(50)
});
const paymentSchema = z.object({
  amount: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  paymentDate: z.string().date().optional(),
  method: z.enum(['cash', 'bank_transfer', 'qr_payment', 'other']).default('cash'),
  reference: z.string().trim().max(160).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable()
});
router.get('/', asyncHandler(async (req,res) => {
 const result=await pool.query(`SELECT i.id,i.invoice_number,i.issue_date,i.due_date,i.status,i.total_amount::text,c.id AS customer_id,c.name AS customer_name,c.phone AS customer_phone,COALESCE(p.paid_amount,0)::text AS paid_amount,GREATEST(i.total_amount-COALESCE(p.paid_amount,0),0)::text AS outstanding_amount,CASE WHEN i.status='void' THEN 'void' WHEN i.total_amount<=COALESCE(p.paid_amount,0) THEN 'paid' WHEN COALESCE(p.paid_amount,0)>0 THEN 'partial' WHEN i.due_date<CURRENT_DATE THEN 'overdue' ELSE 'unpaid' END AS payment_status FROM invoices i JOIN customers c ON c.id=i.customer_id AND c.organization_id=i.organization_id LEFT JOIN LATERAL(SELECT SUM(amount) AS paid_amount FROM payments WHERE organization_id=i.organization_id AND invoice_id=i.id)p ON true WHERE i.organization_id=$1 ORDER BY CASE WHEN i.status='issued' AND i.due_date<CURRENT_DATE AND i.total_amount>COALESCE(p.paid_amount,0) THEN 0 ELSE 1 END,i.due_date ASC,i.created_at DESC LIMIT 300`,[req.auth!.organizationId]);
 res.json({invoices:result.rows.map(row=>({...row,total_amount:toSafeInteger(row.total_amount),paid_amount:toSafeInteger(row.paid_amount),outstanding_amount:toSafeInteger(row.outstanding_amount)}))});
}));
router.post('/',asyncHandler(async(req,res)=>{
 const input=invoiceSchema.parse(req.body);
 if(input.dueDate<(input.issueDate??new Date().toISOString().slice(0,10))) throw new HttpError(400,'Tanggal jatuh tempo tidak boleh lebih awal dari tanggal faktur.','INVALID_DUE_DATE');
 const lineTotals=input.items.map(item=>calculateLineTotal(item.quantity,item.unitPrice));
 const total=calculateInvoiceTotal(input.items.map(item=>({quantity:item.quantity,unitPrice:item.unitPrice})));
 const client=await pool.connect();
 try {
  await client.query('BEGIN');
  const customer=await client.query('SELECT id FROM customers WHERE id=$1 AND organization_id=$2 FOR SHARE',[input.customerId,req.auth!.organizationId]);
  if(!customer.rowCount) throw new HttpError(404,'Pelanggan tidak ditemukan pada organisasi ini.','CUSTOMER_NOT_FOUND');
  const invoiceNumber=input.invoiceNumber??`TD-${new Date().getFullYear()}-${randomUUID().slice(0,8).toUpperCase()}`;
  const invoice=await client.query(`INSERT INTO invoices(organization_id,customer_id,invoice_number,issue_date,due_date,notes,total_amount) VALUES($1,$2,$3,COALESCE($4::date,CURRENT_DATE),$5::date,$6,$7) RETURNING id,invoice_number,customer_id,issue_date,due_date,total_amount::text`,[req.auth!.organizationId,input.customerId,invoiceNumber,input.issueDate??null,input.dueDate,input.notes??null,total]);
  for(let index=0;index<input.items.length;index++){
   const item=input.items[index]!;
   await client.query(`INSERT INTO invoice_items(organization_id,invoice_id,description,quantity,unit_price,line_total) VALUES($1,$2,$3,$4,$5,$6)`,[req.auth!.organizationId,invoice.rows[0].id,item.description,item.quantity,item.unitPrice,lineTotals[index]]);
  }
  await client.query('COMMIT');
  res.status(201).json({invoice:{...invoice.rows[0],total_amount:Number(invoice.rows[0].total_amount)}});
 } catch(error){await client.query('ROLLBACK');if((error as {code?:string}).code==='23505') throw new HttpError(409,'Nomor faktur sudah digunakan.','INVOICE_NUMBER_EXISTS');throw error;} finally{client.release();}
}));
router.get('/:id',asyncHandler(async(req,res)=>{
 const invoiceResult=await pool.query(`SELECT i.*,i.total_amount::text,c.name AS customer_name,c.phone AS customer_phone,COALESCE(p.paid_amount,0)::text AS paid_amount FROM invoices i JOIN customers c ON c.id=i.customer_id AND c.organization_id=i.organization_id LEFT JOIN LATERAL(SELECT SUM(amount) AS paid_amount FROM payments WHERE organization_id=i.organization_id AND invoice_id=i.id)p ON true WHERE i.id=$1 AND i.organization_id=$2`,[req.params.id,req.auth!.organizationId]);
 if(!invoiceResult.rowCount) throw new HttpError(404,'Faktur tidak ditemukan.','INVOICE_NOT_FOUND');
 const [items,payments,notes]=await Promise.all([
  pool.query('SELECT id,description,quantity::float8,unit_price::text,line_total::text FROM invoice_items WHERE invoice_id=$1 AND organization_id=$2 ORDER BY created_at',[req.params.id,req.auth!.organizationId]),
  pool.query('SELECT id,amount::text,payment_date,method,reference,notes,created_at FROM payments WHERE invoice_id=$1 AND organization_id=$2 ORDER BY payment_date DESC,created_at DESC',[req.params.id,req.auth!.organizationId]),
  pool.query('SELECT id,note,outcome,next_follow_up_date,created_at FROM collection_notes WHERE invoice_id=$1 AND organization_id=$2 ORDER BY created_at DESC',[req.params.id,req.auth!.organizationId])
 ]);
 const row=invoiceResult.rows[0],total=toSafeInteger(row.total_amount),paid=toSafeInteger(row.paid_amount);
 res.json({invoice:{...row,total_amount:total,paid_amount:paid,outstanding_amount:Math.max(total-paid,0)},items:items.rows.map(r=>({...r,unit_price:toSafeInteger(r.unit_price),line_total:toSafeInteger(r.line_total)})),payments:payments.rows.map(r=>({...r,amount:toSafeInteger(r.amount)})),collectionNotes:notes.rows});
}));
router.post('/:id/payments',asyncHandler(async(req,res)=>{
 const input=paymentSchema.parse(req.body),client=await pool.connect();
 try{
  await client.query('BEGIN');
  const invoice=await client.query(`SELECT id,total_amount::text FROM invoices WHERE id=$1 AND organization_id=$2 AND status='issued' FOR UPDATE`,[req.params.id,req.auth!.organizationId]);
  if(!invoice.rowCount) throw new HttpError(404,'Faktur aktif tidak ditemukan.','INVOICE_NOT_FOUND');
  const paidResult=await client.query('SELECT COALESCE(SUM(amount),0)::text AS paid FROM payments WHERE invoice_id=$1 AND organization_id=$2',[req.params.id,req.auth!.organizationId]);
  const total=toSafeInteger(invoice.rows[0].total_amount),paid=toSafeInteger(paidResult.rows[0].paid),balance=total-paid;
  if(input.amount>balance) throw new HttpError(400,`Pembayaran melebihi sisa piutang Rp${balance.toLocaleString('id-ID')}.`,'OVERPAYMENT');
  const payment=await client.query(`INSERT INTO payments(organization_id,invoice_id,amount,payment_date,method,reference,notes,created_by) VALUES($1,$2,$3,COALESCE($4::date,CURRENT_DATE),$5,$6,$7,$8) RETURNING id,amount::text,payment_date,method,reference,notes,created_at`,[req.auth!.organizationId,req.params.id,input.amount,input.paymentDate??null,input.method,input.reference??null,input.notes??null,req.auth!.userId]);
  await client.query('COMMIT');
  res.status(201).json({payment:{...payment.rows[0],amount:toSafeInteger(payment.rows[0].amount)},outstandingAmount:balance-input.amount,paymentStatus:balance-input.amount===0?'paid':'partial'});
 }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}));
router.post('/:id/collection-notes',asyncHandler(async(req,res)=>{
 const input=z.object({note:z.string().trim().min(2).max(1200),outcome:z.enum(['no_answer','promised_to_pay','paid_part','disputed','other']).optional().nullable(),nextFollowUpDate:z.string().date().optional().nullable()}).parse(req.body);
 const result=await pool.query(`INSERT INTO collection_notes(organization_id,invoice_id,note,outcome,next_follow_up_date,created_by) SELECT $2,i.id,$3,$4,$5::date,$6 FROM invoices i WHERE i.id=$1 AND i.organization_id=$2 AND i.status='issued' RETURNING id,invoice_id,note,outcome,next_follow_up_date,created_at`,[req.params.id,req.auth!.organizationId,input.note,input.outcome??null,input.nextFollowUpDate??null,req.auth!.userId]);
 if(!result.rowCount) throw new HttpError(404,'Faktur aktif tidak ditemukan.','INVOICE_NOT_FOUND');
 res.status(201).json({collectionNote:result.rows[0]});
}));
export default router;
