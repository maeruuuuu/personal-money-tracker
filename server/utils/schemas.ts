import { z } from 'zod'
import { isValidSeat, normalizeSeat } from '../../shared/utils/seats'
import { SHOW_TIME_PATTERN } from '../../shared/utils/shows'
import { SETLIST_KIND_VALUES, SHOW_TYPE_VALUES } from '../db/schema'

export const transactionBodySchema = z
  .object({
    walletId: z.number().int(),
    categoryId: z.number().int().nullable().optional(),
    type: z.enum(['income', 'expense', 'correction']),
    amount: z.number(),
    note: z.string().max(200).default(''),
    date: z.string().min(1)
  })
  .refine((data) => data.type === 'correction' || data.amount > 0, {
    message: 'Jumlah harus lebih dari 0'
  })
  .refine((data) => data.type !== 'correction' || data.amount !== 0, {
    message: 'Selisih koreksi tidak boleh 0'
  })
  .refine((data) => (data.type === 'correction') === (data.categoryId == null), {
    message: 'Kategori wajib diisi untuk income/expense, dan tidak boleh diisi untuk koreksi'
  })

export const transferBodySchema = z
  .object({
    fromWalletId: z.number().int(),
    toWalletId: z.number().int(),
    amount: z.number().positive(),
    note: z.string().max(200).default(''),
    date: z.string().min(1)
  })
  .refine((data) => data.fromWalletId !== data.toWalletId, {
    message: 'Wallet asal dan tujuan tidak boleh sama'
  })

export const idolExpenseBodySchema = z
  .object({
    category: z.enum(['2S', 'MnG', 'VC', 'Rulet', 'Theater']),
    amount: z.number().positive(),
    note: z.string().max(200).default(''),
    date: z.string().min(1),
    paymentMethod: z.enum(['point', 'wallet']),
    walletId: z.number().int().nullable().optional()
  })
  .refine((data) => (data.paymentMethod === 'wallet') === (data.walletId != null), {
    message: 'Wallet wajib diisi untuk metode wallet, dan tidak boleh diisi untuk metode point'
  })

export const setlistBodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  kind: z.enum(SETLIST_KIND_VALUES).default('theater'),
  status: z.enum(['active', 'inactive']).default('active')
})

export const setlistPatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  kind: z.enum(SETLIST_KIND_VALUES).optional(),
  status: z.enum(['active', 'inactive']).optional()
})

export const teamBodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  status: z.enum(['active', 'inactive']).default('active')
})

export const teamPatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  status: z.enum(['active', 'inactive']).optional()
})

const seatNumberSchema = z.string().transform(normalizeSeat).refine(isValidSeat, 'Kursi tidak ada di denah theater')
const showTimeSchema = z
  .string()
  .regex(SHOW_TIME_PATTERN, 'Jam show harus berformat HH:MM')
  .nullable()
  .or(z.literal('').transform(() => null))

export const theaterVisitBodySchema = z.object({
  setlistId: z.number().int(),
  teamId: z.number().int().nullable().default(null),
  showType: z.enum(SHOW_TYPE_VALUES).default('regular'),
  showTime: showTimeSchema.default(null),
  date: z.string().min(1),
  seatNumber: seatNumberSchema,
  // Lewati peringatan duplikat setelah pengguna mengonfirmasi
  confirmDuplicate: z.boolean().default(false)
})

// Tanpa default, supaya field yang tidak dikirim tidak tertimpa nilai bawaan
export const theaterVisitPatchSchema = z.object({
  setlistId: z.number().int().optional(),
  teamId: z.number().int().nullable().optional(),
  showType: z.enum(SHOW_TYPE_VALUES).optional(),
  showTime: showTimeSchema.optional(),
  date: z.string().min(1).optional(),
  seatNumber: seatNumberSchema.optional(),
  confirmDuplicate: z.boolean().default(false)
})

export const theaterVisitBulkSchema = z.object({
  items: z.array(theaterVisitBodySchema.omit({ confirmDuplicate: true })).min(1).max(200),
  confirmDuplicate: z.boolean().default(false)
})
