import { integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('viewer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const madrasahState = pgTable('madrasah_state', {
  id: text('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  incomeData: jsonb('income_data').notNull().default([]),
  expenseData: jsonb('expense_data').notNull().default([]),
  monthlyData: jsonb('monthly_data').notNull().default([]),
  constructionData: jsonb('construction_data').notNull().default([]),
  incomeSectors: jsonb('income_sectors').notNull().default([]),
  expenseSectors: jsonb('expense_sectors').notNull().default([]),
  constructionSectors: jsonb('construction_sectors').notNull().default([]),
  settings: jsonb('settings').notNull().default({}),
  printOptions: jsonb('print_options').notNull().default({}),
  portalState: jsonb('portal_state').notNull().default({}),
  revision: integer('revision').notNull().default(1),
  updatedByUid: text('updated_by_uid').notNull(),
  updatedByEmail: text('updated_by_email').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const publicAdmissions = pgTable('public_admissions', {
  id: text('id').primaryKey(),
  payload: jsonb('payload').notNull(),
  status: text('status').notNull().default('অপেক্ষমান'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cloudAuditLogs = pgTable('cloud_audit_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull().default(''),
  action: text('action').notNull(),
  summary: text('summary').notNull().default(''),
  revision: integer('revision'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
