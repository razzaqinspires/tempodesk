import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../db.js';
import { asyncHandler, HttpError } from '../lib/http.js';
import { requireAuth, signAccessToken } from '../middleware/auth.js';
const router = Router();
const registerSchema = z.object({ organizationName: z.string().trim().min(2).max(140), fullName: z.string().trim().min(2).max(120), email: z.string().trim().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(10).max(128) });
const loginSchema = z.object({ email: z.string().trim().email().max(254).transform(v => v.toLowerCase()), password: z.string().min(1).max(128) });
router.post('/register', asyncHandler(async (req,res) => {
 const input=registerSchema.parse(req.body);
 const existing=await pool.query('SELECT id FROM users WHERE email=$1',[input.email]);
 if(existing.rowCount) throw new HttpError(409,'Email sudah terdaftar.','EMAIL_EXISTS');
 const passwordHash=await bcrypt.hash(input.password,12); const client=await pool.connect();
 try {
  await client.query('BEGIN');
  const org=await client.query('INSERT INTO organizations(name) VALUES($1) RETURNING id,name',[input.organizationName]);
  const user=await client.query(`INSERT INTO users(organization_id,full_name,email,password_hash,role) VALUES($1,$2,$3,$4,'owner') RETURNING id,organization_id,full_name,email,role`,[org.rows[0].id,input.fullName,input.email,passwordHash]);
  await client.query('COMMIT'); const row=user.rows[0];
  const token=signAccessToken({userId:row.id,organizationId:row.organization_id,email:row.email,role:row.role});
  res.status(201).json({token,user:{id:row.id,name:row.full_name,email:row.email,role:row.role},organization:org.rows[0]});
 } catch(error) { await client.query('ROLLBACK'); if((error as {code?:string}).code==='23505') throw new HttpError(409,'Email sudah terdaftar.','EMAIL_EXISTS'); throw error; } finally { client.release(); }
}));
router.post('/login',asyncHandler(async(req,res)=>{
 const input=loginSchema.parse(req.body);
 const result=await pool.query(`SELECT u.id,u.organization_id,u.full_name,u.email,u.password_hash,u.role,o.name AS organization_name FROM users u JOIN organizations o ON o.id=u.organization_id WHERE u.email=$1`,[input.email]);
 const row=result.rows[0]; if(!row || !(await bcrypt.compare(input.password,row.password_hash))) throw new HttpError(401,'Email atau kata sandi tidak sesuai.','INVALID_CREDENTIALS');
 const token=signAccessToken({userId:row.id,organizationId:row.organization_id,email:row.email,role:row.role});
 res.json({token,user:{id:row.id,name:row.full_name,email:row.email,role:row.role},organization:{id:row.organization_id,name:row.organization_name}});
}));
router.get('/me',requireAuth,asyncHandler(async(req,res)=>{
 const result=await pool.query(`SELECT u.id,u.full_name,u.email,u.role,o.id AS organization_id,o.name AS organization_name FROM users u JOIN organizations o ON o.id=u.organization_id WHERE u.id=$1 AND u.organization_id=$2`,[req.auth!.userId,req.auth!.organizationId]);
 if(!result.rowCount) throw new HttpError(401,'Akun tidak ditemukan.','USER_NOT_FOUND');
 const row=result.rows[0]; res.json({user:{id:row.id,name:row.full_name,email:row.email,role:row.role},organization:{id:row.organization_id,name:row.organization_name}});
}));
export default router;
