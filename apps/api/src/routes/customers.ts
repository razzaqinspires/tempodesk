import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { asyncHandler, HttpError, toSafeInteger } from '../lib/http.js';
const router=Router();
const customerSchema=z.object({name:z.string().trim().min(2).max(160),phone:z.string().trim().max(40).optional().nullable(),email:z.string().trim().email().max(254).optional().nullable().or(z.literal('')),address:z.string().trim().max(500).optional().nullable(),notes:z.string().trim().max(1200).optional().nullable()});
router.get('/',asyncHandler(async(req,res)=>{
 const search=typeof req.query.search==='string'?'%'+req.query.search.trim()+'%':null;
 const result=await pool.query(`SELECT c.id,c.name,c.phone,c.email,c.address,c.notes,c.created_at,COUNT(DISTINCT i.id)::int AS invoice_count,COALESCE(SUM(i.total_amount-COALESCE(p.paid_amount,0)),0)::text AS outstanding_amount FROM customers c LEFT JOIN invoices i ON i.organization_id=c.organization_id AND i.customer_id=c.id AND i.status='issued' LEFT JOIN LATERAL(SELECT SUM(amount) AS paid_amount FROM payments WHERE organization_id=i.organization_id AND invoice_id=i.id)p ON true WHERE c.organization_id=$1 AND ($2::text IS NULL OR c.name ILIKE $2 OR COALESCE(c.phone,'') ILIKE $2) GROUP BY c.id ORDER BY lower(c.name) ASC LIMIT 250`,[req.auth!.organizationId,search]);
 res.json({customers:result.rows.map(row=>({...row,outstanding_amount:toSafeInteger(row.outstanding_amount)}))});
}));
router.post('/',asyncHandler(async(req,res)=>{
 const input=customerSchema.parse(req.body);
 const result=await pool.query(`INSERT INTO customers(organization_id,name,phone,email,address,notes) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,name,phone,email,address,notes,created_at`,[req.auth!.organizationId,input.name,input.phone||null,input.email||null,input.address||null,input.notes||null]);
 res.status(201).json({customer:result.rows[0]});
}));
router.patch('/:id',asyncHandler(async(req,res)=>{
 const input=customerSchema.partial().parse(req.body); if(!Object.keys(input).length) throw new HttpError(400,'Tidak ada perubahan yang dikirim.');
 const fields:string[]=[]; const values:unknown[]=[req.params.id,req.auth!.organizationId]; const mapping:Record<string,string>={name:'name',phone:'phone',email:'email',address:'address',notes:'notes'};
 for(const [key,value] of Object.entries(input)){fields.push(`${mapping[key]}=$${values.length+1}`);values.push(value||null);}
 const result=await pool.query(`UPDATE customers SET ${fields.join(',')},updated_at=now() WHERE id=$1 AND organization_id=$2 RETURNING id,name,phone,email,address,notes,updated_at`,values);
 if(!result.rowCount) throw new HttpError(404,'Pelanggan tidak ditemukan.','CUSTOMER_NOT_FOUND');
 res.json({customer:result.rows[0]});
}));
export default router;
