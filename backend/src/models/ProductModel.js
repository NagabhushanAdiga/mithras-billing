import { Product } from './schemas/Product.js'
import { GroupModel } from './GroupModel.js'
import { createId } from '../utils/helpers.js'

function normalizeFssai(value) {
  return String(value || '').trim().replace(/\s/g, '')
}

function normalizeBatches(batches = []) {
  return (batches || []).map((batch) => {
    const { fssai: _legacyFssai, ...rest } = batch || {}
    return rest
  })
}

function deriveFssai(docLike) {
  const current = normalizeFssai(docLike?.fssai)
  if (current) return current
  const firstBatchFssai = normalizeFssai(
    docLike?.batches?.find((b) => b?.fssai)?.fssai
  )
  return firstBatchFssai || ''
}

function mapProduct(doc, groups) {
  const group = doc.groupId ? groups.find((g) => g.id === doc.groupId) : null
  const sub = group?.subcategories?.find((s) => s.id === doc.subcategoryId)
  return {
    id: doc.id,
    barcode: doc.barcode,
    name: doc.name,
    hsn: doc.hsn || '',
    fssai: deriveFssai(doc),
    gst: doc.gst ?? 0,
    groupId: doc.groupId || '',
    subcategoryId: doc.subcategoryId || '',
    category: doc.category || group?.name || '',
    subcategory: sub?.name || '',
    discount: doc.discount ?? 0,
    price: doc.price ?? 0,
    stock: doc.stock ?? 0,
    mrp: doc.mrp,
    costPrice: doc.costPrice,
    batch: doc.batch || '',
    image: doc.image || '',
    batches: normalizeBatches(doc.batches || []),
  }
}

function resolveGroupId(value, existingGroupId, groups) {
  if (value === undefined) {
    const current = existingGroupId || null
    return current && groups.some((g) => g.id === current) ? current : null
  }
  if (!value) return null
  return groups.some((g) => g.id === value) ? value : null
}

function resolveSubcategoryId(value, existingSubcategoryId, groupId, groups) {
  if (!groupId) return null
  const group = groups.find((g) => g.id === groupId)
  if (!group) return null
  if (value === undefined) {
    const current = existingSubcategoryId || null
    return current && group.subcategories?.some((s) => s.id === current) ? current : null
  }
  if (!value) return null
  return group.subcategories?.some((s) => s.id === value) ? value : null
}

export const ProductModel = {
  async findAll() {
    const groups = await GroupModel.findAll()
    const rows = await Product.find().sort({ name: 1 }).lean()
    return rows.map((r) => mapProduct(r, groups))
  },

  async findById(id) {
    const row = await Product.findOne({ id }).lean()
    if (!row) return null
    return mapProduct(row, await GroupModel.findAll())
  },

  async findByBarcode(barcode) {
    const row = await Product.findOne({ barcode: String(barcode).trim() }).lean()
    if (!row) return null
    return mapProduct(row, await GroupModel.findAll())
  },

  async barcodeTaken(barcode, excludeId = null) {
    const query = { barcode: String(barcode).trim() }
    if (excludeId) query.id = { $ne: excludeId }
    const row = await Product.findOne(query).select('id').lean()
    return Boolean(row)
  },

  async create(product) {
    const id = product.id || createId(String(Date.now()))
    const groups = await GroupModel.findAll()
    const groupId = resolveGroupId(product.groupId, null, groups) || ''
    const group = groupId ? groups.find((g) => g.id === groupId) : null
    const subcategoryId = resolveSubcategoryId(product.subcategoryId, null, groupId, groups) || ''
    const batches = normalizeBatches(product.batches || [])
    const totalStock = batches.length
      ? batches.reduce((s, b) => s + (Number(b.stock) || 0), 0)
      : Number(product.stock) || 0

    await Product.create({
      id,
      barcode: product.barcode,
      name: product.name,
      hsn: product.hsn || '',
      fssai: deriveFssai({ ...product, batches }),
      gst: Number(product.gst) || 0,
      groupId,
      subcategoryId,
      category: product.category || group?.name || '',
      discount: Number(product.discount) || 0,
      price: Number(product.price) || 0,
      stock: totalStock,
      mrp: product.mrp ?? null,
      costPrice: product.costPrice ?? null,
      batch: product.batch || '',
      image: product.image || '',
      batches,
    })

    return this.findById(id)
  },

  async update(id, updates) {
    const existing = await Product.findOne({ id }).lean()
    if (!existing) return false

    const groups = await GroupModel.findAll()
    const groupId = resolveGroupId(updates.groupId, existing.groupId, groups) || ''
    const group = groupId ? groups.find((g) => g.id === groupId) : null
    const subcategoryId =
      resolveSubcategoryId(updates.subcategoryId, existing.subcategoryId, groupId, groups) || ''
    const batches = normalizeBatches(
      updates.batches !== undefined ? updates.batches : existing.batches || []
    )
    const totalStock = batches.length
      ? batches.reduce((s, b) => s + (Number(b.stock) || 0), 0)
      : updates.stock !== undefined
        ? Number(updates.stock)
        : existing.stock

    await Product.updateOne(
      { id },
      {
        barcode: updates.barcode !== undefined ? updates.barcode : existing.barcode,
        name: updates.name !== undefined ? updates.name : existing.name,
        hsn: updates.hsn !== undefined ? updates.hsn : existing.hsn,
        fssai:
          updates.fssai !== undefined
            ? normalizeFssai(updates.fssai)
            : deriveFssai({ ...existing, batches }),
        gst: updates.gst !== undefined ? Number(updates.gst) : existing.gst,
        groupId,
        subcategoryId,
        category: updates.category !== undefined ? updates.category : group?.name || existing.category,
        discount: updates.discount !== undefined ? Number(updates.discount) : existing.discount,
        price: updates.price !== undefined ? Number(updates.price) : existing.price,
        stock: totalStock,
        mrp: updates.mrp !== undefined ? updates.mrp : existing.mrp,
        costPrice: updates.costPrice !== undefined ? updates.costPrice : existing.costPrice,
        batch: updates.batch !== undefined ? updates.batch : existing.batch,
        image: updates.image !== undefined ? updates.image : existing.image,
        batches,
      }
    )
    return true
  },

  async delete(id) {
    const result = await Product.deleteOne({ id })
    return result.deletedCount > 0
  },

  async importMany(items) {
    const groups = await GroupModel.findAll()
    const existing = await Product.find().select('barcode').lean()
    const taken = new Set(existing.map((row) => String(row.barcode || '').trim()).filter(Boolean))
    const created = []
    const skipped = []
    const errors = []
    const docs = []

    const findGroup = (name) =>
      groups.find((group) => group.name.trim().toLowerCase() === name.trim().toLowerCase())

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index] || {}
      const row = Number(item.row) || index + 1
      const name = String(item.name || '').trim()
      const categoryName = String(item.group || item.category || '').trim()
      const subcategoryName = String(item.subcategory || '').trim()
      const barcode = String(item.barcode || '').trim()
      const price = Number(item.price)
      const discount = item.discount === '' || item.discount == null ? 0 : Number(item.discount)
      const stock = item.stock === '' || item.stock == null ? 0 : Number(item.stock)
      const hsn = String(item.hsn || '').trim().replace(/\s/g, '')
      const fssai = normalizeFssai(item.fssai)
      const gst = item.gst === '' || item.gst == null ? 0 : Number(item.gst)

      if (!name && !barcode && (item.price === '' || item.price == null)) continue

      if (!name) {
        errors.push({ row, message: 'Product name is required' })
        continue
      }
      if (!Number.isFinite(price) || price < 0) {
        errors.push({ row, name, message: 'Price must be 0 or more' })
        continue
      }
      if (!Number.isFinite(discount) || discount < 0) {
        errors.push({ row, name, message: 'Discount must be 0 or more' })
        continue
      }
      if (!Number.isFinite(stock) || stock < 0) {
        errors.push({ row, name, message: 'Stock must be 0 or more' })
        continue
      }
      if (hsn && !/^\d{4,8}$/.test(hsn)) {
        errors.push({ row, name, message: 'HSN must be 4–8 digits' })
        continue
      }
      if (fssai && !/^\d{14}$/.test(fssai)) {
        errors.push({ row, name, message: 'FSSAI must be 14 digits' })
        continue
      }
      if (!Number.isFinite(gst) || gst < 0 || gst > 100) {
        errors.push({ row, name, message: 'GST must be between 0 and 100' })
        continue
      }
      if (subcategoryName && !categoryName) {
        errors.push({ row, name, message: 'Subcategory needs a category' })
        continue
      }
      if (barcode && taken.has(barcode)) {
        skipped.push({ row, name, barcode, reason: 'Barcode already exists' })
        continue
      }

      let code = barcode
      if (!code) {
        do {
          code = `890${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 1000)
            .toString()
            .padStart(3, '0')}`
        } while (taken.has(code))
      }
      taken.add(code)

      let group = null
      if (categoryName) {
        group = findGroup(categoryName)
        if (!group) {
          group = await GroupModel.create(categoryName)
          groups.push(group)
        }
      }

      let subcategoryId = ''
      if (subcategoryName && group) {
        const existingSub = (group.subcategories || []).find(
          (sub) => sub.name.trim().toLowerCase() === subcategoryName.toLowerCase()
        )
        if (existingSub) {
          subcategoryId = existingSub.id
        } else {
          const createdSub = await GroupModel.addSubcategory(group.id, subcategoryName)
          group.subcategories = [...(group.subcategories || []), createdSub]
          subcategoryId = createdSub.id
        }
      }

      const id = createId('prd')
      docs.push({
        id,
        barcode: code,
        name,
        hsn,
        fssai,
        gst,
        groupId: group?.id || '',
        subcategoryId,
        category: categoryName,
        discount,
        price,
        stock,
        mrp: null,
        costPrice: null,
        batch: '',
        image: '',
        batches: [],
      })
      created.push({ row, id, barcode: code, name })
    }

    if (docs.length) {
      await Product.insertMany(docs)
    }

    return {
      created: created.length,
      createdItems: created,
      skipped,
      errors,
    }
  },

  async deleteAll() {
    await Product.deleteMany({})
  },

  async deductStockForOrder(items) {
    for (const line of items) {
      const product = await Product.findOne({ barcode: line.barcode }).lean()
      if (!product) continue

      const batches = product.batches || []
      const qty = Number(line.qty) || 0

      if (batches.length > 0) {
        let nextBatches = [...batches]
        if (line.productBatchId) {
          nextBatches = nextBatches.map((b) =>
            b.id === line.productBatchId
              ? { ...b, stock: Math.max(0, Number(b.stock) - qty) }
              : b
          )
        } else {
          const target = nextBatches.find((b) => Number(b.stock) > 0) || nextBatches[0]
          if (target) {
            nextBatches = nextBatches.map((b) =>
              b.id === target.id ? { ...b, stock: Math.max(0, Number(b.stock) - qty) } : b
            )
          }
        }
        const totalStock = nextBatches.reduce((s, b) => s + (Number(b.stock) || 0), 0)
        await Product.updateOne({ id: product.id }, { batches: nextBatches, stock: totalStock })
      } else {
        const stock = Number(product.stock)
        if (Number.isFinite(stock)) {
          await Product.updateOne(
            { id: product.id },
            { stock: Math.max(0, stock - qty) }
          )
        }
      }
    }
  },
}
