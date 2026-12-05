import { Router } from 'express';
import { pool } from '../db.js';
import { asyncHandler, toSafeInteger } from '../lib/http.js';
const router=Router();
router.get('/',asyncHandler(async(req,res)=>{
 const result=await pool.query(`SELECT i.id AS invoice_id,i.invoice_number,i.issue_date,i.due_date,c.id AS customer_id,c.name AS customer_name,c.phone AS customer_phone,i.total_amount::text,COALESCE(p.paid_amount,0)::text AS paid_amount,GREATEST(i.total_amount-COALESCE(p.paid_amount,0),0)::text AS outstanding_amount,GREATEST(CURRENT_DATE-i.due_date,0)::int AS days_overdue,n.note AS last_note,n.outcome AS last_outcome,n.next_follow_up_date FROM invoices i JOIN customers c ON c.id=i.customer_id AND c.organization_id=i.organization_id LEFT JOIN LATERAL(SELECT SUM(amount) AS paid_amount FROM payments WHERE invoice_id=i.id AND organization_id=i.organization_id)p ON true LEFT JOIN LATERAL(SELECT note,outcome,next_follow_up_date FROM collection_notes WHERE invoice_id=i.id AND organization_id=i.organization_id ORDER BY created_at DESC LIMIT 1)n ON true WHERE i.organization_id=$1 AND i.status='issued' AND i.total_amount>COALESCE(p.paid_amount,0) ORDER BY CASE WHEN n.next_follow_up_date IS NOT NULL AND n.next_follow_up_date<=CURRENT_DATE THEN 0 WHEN i.due_date<CURRENT_DATE THEN 1 ELSE 2 END,i.due_date ASC LIMIT 250`,[req.auth!.organizationId]);
 res.json({receivables:result.rows.map(r=>({...r,total_amount:toSafeInteger(r.total_amount),paid_amount:toSafeInteger(r.paid_amount),outstanding_amount:toSafeInteger(r.outstanding_amount)}))});
}));
export default router;
