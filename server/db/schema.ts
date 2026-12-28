import { sql } from 'drizzle-orm'
import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core'

export const wallets = sqliteTable('wallets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['cash', 'bank', 'ewallet', 'other'] }).notNull().default('cash'),
  initialBalance: real('initial_balance').notNull().default(0),
  color: text('color').notNull().default('#4d96ff'),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type', { enum: ['income', 'expense'] }).notNull(),
  color: text('color').notNull().default('#ffd93d'),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  walletId: integer('wallet_id').notNull().references(() => wallets.id, { onDelete: 'cascade' }),
  categoryId: integer('category_id').references(() => categories.id, { onDelete: 'restrict' }),
  type: text('type', { enum: ['income', 'expense', 'correction'] }).notNull(),
  amount: real('amount').notNull(),
  note: text('note').notNull().default(''),
  date: text('date').notNull(),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const transfers = sqliteTable('transfers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  fromWalletId: integer('from_wallet_id').notNull().references(() => wallets.id, { onDelete: 'cascade' }),
  toWalletId: integer('to_wallet_id').notNull().references(() => wallets.id, { onDelete: 'cascade' }),
  amount: real('amount').notNull(),
  note: text('note').notNull().default(''),
  date: text('date').notNull(),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const idolExpenses = sqliteTable('idol_expenses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  category: text('category', { enum: ['2S', 'MnG', 'VC', 'Rulet', 'Theater'] }).notNull(),
  amount: real('amount').notNull(),
  note: text('note').notNull().default(''),
  date: text('date').notNull(),
  paymentMethod: text('payment_method', { enum: ['point', 'wallet'] }).notNull(),
  walletId: integer('wallet_id').references(() => wallets.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const idolTopups = sqliteTable('idol_topups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  amount: real('amount').notNull(),
  note: text('note').notNull().default(''),
  date: text('date').notNull(),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const SETLIST_KIND_VALUES = ['theater', 'event'] as const

export const setlists = sqliteTable('setlists', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  kind: text('kind', { enum: SETLIST_KIND_VALUES }).notNull().default('theater'),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const teams = sqliteTable('teams', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  status: text('status', { enum: ['active', 'inactive'] }).notNull().default('active'),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})

export const SHOW_TYPE_VALUES = ['regular', 'birthday', 'premiere', 'final', 'graduation', 'special'] as const

export const theaterVisits = sqliteTable('theater_visits', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  setlistId: integer('setlist_id').notNull().references(() => setlists.id, { onDelete: 'restrict' }),
  teamId: integer('team_id').references(() => teams.id, { onDelete: 'restrict' }),
  showType: text('show_type', { enum: SHOW_TYPE_VALUES }).notNull().default('regular'),
  showTime: text('show_time'),
  date: text('date').notNull(),
  seatNumber: text('seat_number').notNull(),
  createdAt: text('created_at').notNull().default(sql`(current_timestamp)`)
})
